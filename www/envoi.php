<?php
/* =====================================================================
   Base Arrière : envoi des formulaires du site par e-mail
   (demandes de devis et candidatures, avec CV joint)
   À déposer dans le dossier www, à côté de index.html et captcha.php.
   ===================================================================== */

/* ---------- RÉGLAGES ---------- */
// Adresse qui reçoit les demandes de devis
const DESTINATAIRE = 'contact@basearriere.com';
// Adresse qui reçoit les candidatures
const DESTINATAIRE_CANDIDATURES = 'recrutement@basearriere.com';
// Adresse d'expédition : elle doit appartenir à votre domaine
const EXPEDITEUR = 'contact@basearriere.com';
const NOM_EXPEDITEUR = 'Site Base Arrière';
// Taille maximale du CV joint (4 Mo)
const TAILLE_MAX_CV = 4 * 1024 * 1024;
// Nombre maximal d'envois par visiteur et par heure
const ENVOIS_MAX_HEURE = 5;
// Remerciement automatique au candidat : true pour l'envoyer, false pour l'arrêter
const REMERCIER_CANDIDAT = true;
// Tableau de suivi dans Google Drive : adresse et clé sont rangées hors du dossier www, dans
// donnees-base-arriere/drive.php, qui contient :  <?php return ['url' => '…', 'cle' => '…'];
// Sans ce fichier, les demandes partent seulement par e-mail.
define('REGLAGES_DRIVE', dirname(__DIR__) . '/donnees-base-arriere/drive.php');
/* ------------------------------ */

date_default_timezone_set('Indian/Reunion');
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function repondre(bool $ok, string $code = '', string $message = ''): void {
    echo json_encode(['ok' => $ok, 'code' => $code, 'message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
function une_ligne(string $s, int $max): string {
    $s = preg_replace('/[\r\n\t]+/', ' ', $s);
    return mb_substr(trim($s), 0, $max, 'UTF-8');
}
function entete_utf8(string $s): string {
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

// Ajoute la demande au tableau Google Drive. Renvoie true, false (échec) ou null (non réglé).
function enregistrer_drive(string $formulaire, array $donnees, string $detail, ?array $piece): ?bool {
    if (!is_file(REGLAGES_DRIVE) || !function_exists('curl_init')) return null;
    $r = include REGLAGES_DRIVE;
    if (empty($r['url']) || empty($r['cle'])) return null;
    $envoi = ['cle' => $r['cle'], 'formulaire' => $formulaire, 'donnees' => (object)$donnees, 'detail' => $detail];
    if ($piece) {
        $envoi['cv'] = ['nom' => $piece['nom'], 'type' => $piece['type'], 'contenu' => base64_encode($piece['data'])];
    }
    $c = curl_init($r['url']);
    curl_setopt_array($c, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($envoi, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true, // Google répond par une redirection
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 25,
    ]);
    $rep = json_decode((string)curl_exec($c), true);
    curl_close($c);
    return is_array($rep) && !empty($rep['ok']);
}

// Titre du mail de candidature : le secteur d'abord, puis la personne et sa commune
function titre_candidature(array $d): string {
    $secteurs = array_values(array_filter(array_map('trim', explode(',', $d['Prestations'] ?? ''))));
    $titre = 'Réception d’une candidature';
    if ($secteurs) {
        $titre .= ' : ' . implode(', ', array_slice($secteurs, 0, 3));
        if (count($secteurs) > 3) $titre .= ' + ' . (count($secteurs) - 3);
    }
    $personne = trim(($d['Prénom'] ?? '') . ' ' . ($d['Nom'] ?? ''));
    if ($personne !== '') $titre .= ' - ' . $personne;
    if (($d['Ville'] ?? '') !== '') $titre .= ' (' . $d['Ville'] . ')';
    return une_ligne($titre, 200);
}

// Version mise en page du mail de candidature, à partir du texte du formulaire.
// Styles en ligne et tableaux : les messageries ignorent les feuilles de style.
function html_candidature(string $corps, array $d, ?array $piece, ?bool $drive): string {
    $h = function (string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
    $police = "font-family:Helvetica,Arial,sans-serif;";

    // Le texte libre est mis à part, le reste est découpé en rubriques « --- TITRE --- »
    $morceaux = explode("\n\nUn mot sur moi :\n", $corps, 2);
    $mot = trim(preg_replace('/\n\nCV joint : (oui|non)\s*$/u', '', $morceaux[1] ?? ''));
    if ($mot === '(rien)') $mot = '';
    $dejaVu = ['Nom', 'Prénom', 'Prestations', 'Situation', 'Téléphone', 'E-mail'];
    $rubriques = ['Profil' => []];
    $titre = 'Profil';
    foreach (explode("\n", $morceaux[0]) as $ligne) {
        $ligne = trim($ligne);
        if (preg_match('/^--- (.+) ---$/u', $ligne, $m)) {
            $t = mb_strtolower($m[1], 'UTF-8');
            $titre = str_replace('(ht par', '(HT par', mb_strtoupper(mb_substr($t, 0, 1, 'UTF-8'), 'UTF-8') . mb_substr($t, 1, null, 'UTF-8'));
            $rubriques[$titre] = [];
        } elseif ($ligne !== '') {
            $x = explode(' : ', $ligne, 2);
            if ($titre === 'Profil' && in_array($x[0], $dejaVu, true)) continue;
            $rubriques[$titre][] = [$x[0], $x[1] ?? ''];
        }
    }

    $bloc = function (string $titre, string $contenu) use ($h, $police): string {
        return '<tr><td style="padding:26px 28px 0;' . $police . '">'
            . '<div style="font-size:13px;font-weight:bold;letter-spacing:.4px;color:#9A4A2E;border-bottom:2px solid #E7DCC4;padding-bottom:7px;">' . $h($titre) . '</div>'
            . $contenu . '</td></tr>';
    };
    $corpsHtml = '';
    foreach ($rubriques as $t => $lignes) {
        if (!$lignes) continue;
        $tab = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">';
        foreach ($lignes as [$nom, $valeur]) {
            $vide = $valeur === '' || preg_match('/^non (renseigné|précisé)/u', $valeur);
            $tab .= '<tr><td width="42%" valign="top" style="padding:9px 12px 9px 0;border-bottom:1px solid #EFE7D6;font-size:14px;line-height:20px;color:#5B6353;' . $police . '">' . $h($nom) . '</td>'
                . '<td valign="top" style="padding:9px 0;border-bottom:1px solid #EFE7D6;font-size:15px;line-height:20px;' . ($vide ? 'color:#8A8A7E;' : 'color:#1E241B;font-weight:bold;') . $police . '">' . $h($valeur === '' ? 'non renseigné' : $valeur) . '</td></tr>';
        }
        $corpsHtml .= $bloc($t, $tab . '</table>');
    }
    if ($mot !== '') {
        $corpsHtml .= $bloc('Un mot sur moi', '<div style="padding:12px 0;font-size:15px;line-height:23px;color:#1E241B;">' . nl2br($h($mot)) . '</div>');
    }

    $personne = trim(($d['Prénom'] ?? '') . ' ' . ($d['Nom'] ?? ''));
    $situation = str_replace(['Je recherche un emploi salarié'], ['Recherche un emploi salarié'], $d['Situation'] ?? '');
    $tel = $d['Téléphone'] ?? '';
    $email = $d['E-mail'] ?? '';
    $bouton = function (string $lien, string $texte, string $fond, string $couleur) use ($h, $police): string {
        return '<td style="padding:0 10px 10px 0;"><a href="' . $h($lien) . '" style="display:inline-block;background:' . $fond . ';color:' . $couleur . ';border:1px solid #3F4E3A;border-radius:6px;padding:11px 16px;font-size:15px;font-weight:bold;text-decoration:none;' . $police . '">' . $h($texte) . '</a></td>';
    };
    $boutons = '';
    if ($tel !== '') $boutons .= $bouton('tel:' . preg_replace('/[^0-9+]/', '', $tel), 'Appeler le ' . $tel, '#3F4E3A', '#FFFFFF');
    if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $boutons .= $bouton('mailto:' . $email . '?subject=' . rawurlencode('Votre candidature chez Base Arrière'), 'Répondre par e-mail', '#FFFFFF', '#3F4E3A');
    }

    $cv = $piece ? 'CV en pièce jointe : ' . $piece['nom'] : 'Pas de CV joint';
    $pied = 'Candidature envoyée depuis basearriere.com le ' . date('d/m/Y à H:i') . '.';
    if ($drive === true) $pied .= ' Ajoutée au tableau de suivi (Google Drive).';
    $alerte = $drive === false
        ? '<tr><td style="padding:20px 28px 0;"><div style="background:#FBE9E2;color:#8E2F16;border-radius:6px;padding:12px 14px;font-size:14px;line-height:20px;' . $police . '"><strong>Non ajoutée au tableau de suivi.</strong> À recopier à la main.</div></td></tr>' : '';

    return '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Candidature</title></head>'
        . '<body style="margin:0;padding:0;background:#F1E9D8;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1E9D8;"><tr><td align="center" style="padding:24px 12px;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;background:#FFFFFF;border-radius:10px;overflow:hidden;">'
        . '<tr><td style="background:#2E3A2B;padding:26px 28px;' . $police . '">'
        . '<div style="font-size:14px;line-height:20px;color:#E4CF9F;">Réception d’une candidature</div>'
        . '<div style="font-size:25px;line-height:31px;font-weight:bold;color:#FFFFFF;padding-top:6px;">' . $h($d['Prestations'] ?? '') . '</div>'
        . '<div style="font-size:17px;line-height:24px;color:#FFFFFF;padding-top:8px;">' . $h($personne) . (($d['Ville'] ?? '') !== '' ? ', ' . $h($d['Ville']) : '') . '</div>'
        . '</td></tr>'
        . '<tr><td style="background:#F7F1E4;padding:14px 28px;font-size:15px;line-height:22px;color:#1E241B;' . $police . '"><strong>' . $h($situation) . '</strong><br>' . $h($cv) . '</td></tr>'
        . '<tr><td style="padding:22px 28px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' . $boutons . '</tr></table>'
        . ($email !== '' ? '<div style="font-size:14px;line-height:20px;color:#5B6353;' . $police . '">' . $h($email) . '</div>' : '') . '</td></tr>'
        . $alerte . $corpsHtml
        . '<tr><td style="padding:26px 28px;font-size:12px;line-height:18px;color:#6B7163;' . $police . '">' . $h($pied) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

// Mail de remerciement au candidat. Aucun texte libre du formulaire n'y est repris : comme l'adresse
// est saisie par le visiteur, le mail ne doit pas pouvoir servir à faire passer un message.
function remerciement(array $d, bool $cv): array {
    $h = function (string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
    $connus = ['Ménage', 'Repassage', 'Grand ménage', 'Garde d’enfants', 'Soutien scolaire', 'Aide administrative',
        'Assistance informatique', 'Jardinage', 'Petit bricolage'];
    $metiers = implode(', ', array_intersect($connus, array_map('trim', explode(',', $d['Prestations'] ?? ''))));
    $prenom = trim($d['Prénom'] ?? '');
    if (!preg_match('/^\p{L}[\p{L}\p{M}’\' -]{0,29}$/u', $prenom)) $prenom = '';
    $bonjour = 'Bonjour' . ($prenom !== '' ? ' ' . $prenom : '') . ',';
    $recu = [];
    if ($metiers !== '') $recu[] = ['Métiers', $metiers];
    $recu[] = ['CV', $cv ? 'bien reçu' : 'non joint'];
    $recu[] = ['Reçue le', date('d/m/Y')];

    $paragraphes = [
        'Merci pour votre candidature et pour l’intérêt que vous portez à Base Arrière.',
        'Nous l’avons bien reçue. Nous étudions chaque candidature avec attention, et nous ne manquerons pas de revenir vers vous, par téléphone ou par e-mail.',
    ];
    $suite = $cv ? 'Une information à ajouter ou à corriger ? Répondez simplement à ce mail.'
        : 'Une information à ajouter, ou un CV à nous transmettre ? Répondez simplement à ce mail.';

    $texte = $bonjour . "\n\n" . implode("\n\n", $paragraphes) . "\n\nVotre candidature\n";
    foreach ($recu as [$n, $v]) $texte .= $n . ' : ' . $v . "\n";
    $texte .= "\n" . $suite . "\n\nÀ bientôt,\nL’équipe Base Arrière\n\nSur tous les fronts ? On tient la maison.\n06 93 00 60 73 - https://basearriere.com\n"
        . "\nVos données servent uniquement à étudier votre candidature : https://basearriere.com/confidentialite/\n"
        . "Vous n’avez pas déposé de candidature ? Ignorez ce mail ou répondez-nous.";

    $sans = 'font-family:\'DM Sans\',Helvetica,Arial,sans-serif;';
    $serif = 'font-family:\'DM Serif Display\',Georgia,\'Times New Roman\',serif;';
    $p = function (string $t) use ($h, $sans): string { return '<p style="margin:0 0 16px;font-size:16px;line-height:25px;color:#1E241B;' . $sans . '">' . $h($t) . '</p>'; };
    $lignes = '';
    foreach ($recu as [$n, $v]) {
        $lignes .= '<tr><td width="30%" valign="top" style="padding:5px 12px 5px 0;font-size:14px;line-height:21px;color:#4D5547;' . $sans . '">' . $h($n) . '</td>'
            . '<td valign="top" style="padding:5px 0;font-size:15px;line-height:21px;font-weight:bold;color:#1E241B;' . $sans . '">' . $h($v) . '</td></tr>';
    }
    $html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Votre candidature</title></head>'
        . '<body style="margin:0;padding:0;background:#F1E9D8;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1E9D8;"><tr><td align="center" style="padding:28px 12px;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#FAF6EE;border-radius:10px;overflow:hidden;">'
        . '<tr><td style="padding:22px 30px;background:#FAF6EE;"><a href="https://basearriere.com/" style="text-decoration:none;color:#2E3A2B;font-size:26px;' . $serif . '"><img src="https://basearriere.com/assets/images/logo-mail.png" width="242" height="60" alt="Base Arrière" style="display:block;border:0;"></a></td></tr>'
        . '<tr><td style="background:#2E3A2B;padding:36px 30px;color:#FFFFFF;font-size:32px;line-height:38px;' . $serif . '">Merci pour votre candidature</td></tr>'
        . '<tr><td style="background:#9A4A2E;height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>'
        . '<tr><td style="padding:32px 30px 8px;">' . $p($bonjour) . implode('', array_map($p, $paragraphes)) . '</td></tr>'
        . '<tr><td style="padding:0 30px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1E9D8;border-radius:8px;"><tr><td style="padding:16px 20px;">'
        . '<div style="font-size:19px;line-height:25px;color:#9A4A2E;padding-bottom:6px;' . $serif . '">Votre candidature</div>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' . $lignes . '</table></td></tr></table></td></tr>'
        . '<tr><td style="padding:0 30px 26px;">' . $p($suite)
        . '<p style="margin:0;font-size:16px;line-height:25px;color:#1E241B;' . $sans . '">À bientôt,<br><strong>L’équipe Base Arrière</strong></p></td></tr>'
        . '<tr><td style="background:#2E3A2B;padding:24px 30px;' . $sans . '"><div style="font-size:19px;line-height:26px;color:#E4CF9F;' . $serif . '">Sur tous les fronts&nbsp;? On tient la maison.</div>'
        . '<div style="font-size:14px;line-height:22px;padding-top:8px;color:#FFFFFF;"><a href="tel:+262693006073" style="color:#FFFFFF;text-decoration:none;">06 93 00 60 73</a> &nbsp;|&nbsp; <a href="https://basearriere.com/" style="color:#FFFFFF;">basearriere.com</a></div></td></tr>'
        . '</table>'
        . '<div style="max-width:560px;padding:16px 12px 0;font-size:12px;line-height:18px;color:#5B6353;' . $sans . '">Vos données servent uniquement à étudier votre candidature. <a href="https://basearriere.com/confidentialite/" style="color:#5B6353;">En savoir plus</a>.<br>Vous n’avez pas déposé de candidature&nbsp;? Ignorez ce mail ou répondez-nous.</div>'
        . '</td></tr></table></body></html>';
    return [$texte, $html];
}

// Un seul remerciement par adresse et par jour : empêche d'inonder la boîte d'un tiers.
// Seule une empreinte de l'adresse est gardée, 24 heures.
function peut_remercier(string $email): bool {
    $dossier = dirname(__DIR__) . '/donnees-base-arriere';
    if (!is_dir($dossier)) return false;
    $h = @fopen($dossier . '/remerciements.json', 'c+');
    if (!$h || !flock($h, LOCK_EX)) return false;
    $vus = json_decode((string)stream_get_contents($h), true);
    $vus = array_filter(is_array($vus) ? $vus : [], function ($t) { return time() - $t < 86400; });
    $cle = hash('sha256', mb_strtolower($email, 'UTF-8'));
    $ok = !isset($vus[$cle]) && count($vus) < 200;
    if ($ok) $vus[$cle] = time();
    ftruncate($h, 0); rewind($h); fwrite($h, json_encode($vus)); fflush($h);
    flock($h, LOCK_UN); fclose($h);
    return $ok;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    repondre(false, 'methode', 'Méthode non autorisée.');
}

// Champ piège : rempli uniquement par les robots. On fait semblant d'accepter.
if (trim($_POST['site_web'] ?? '') !== '') {
    repondre(true);
}

// Vérification anti-robot
$f = preg_replace('/[^a-z]/', '', strtolower($_POST['formulaire'] ?? ''));
$c = $_SESSION['captcha'][$f] ?? null;
if (!$c || time() - $c['t'] > 7200) {
    repondre(false, 'captcha', 'La vérification a expiré. Répondez à la nouvelle question.');
}
if (time() - $c['t'] < 3) {
    repondre(false, 'captcha', 'Envoi trop rapide. Répondez à la nouvelle question.');
}
$reponse = preg_replace('/\D/', '', $_POST['captcha'] ?? '');
unset($_SESSION['captcha'][$f]); // une question ne sert qu'une fois
if ($reponse === '' || (int)$reponse !== (int)$c['rep']) {
    repondre(false, 'captcha', 'La réponse est incorrecte. Répondez à la nouvelle question.');
}

// Limite d'envois par visiteur
$envois = array_filter($_SESSION['envois'] ?? [], function ($t) { return time() - $t < 3600; });
if (count($envois) >= ENVOIS_MAX_HEURE) {
    repondre(false, 'limite', 'Trop d’envois en peu de temps. Appelez-nous ou écrivez-nous un e-mail.');
}

// Contenu
$sujet = une_ligne($_POST['sujet'] ?? '', 180);
$corps = trim((string)($_POST['corps'] ?? ''));
$corps = mb_substr(str_replace("\r\n", "\n", $corps), 0, 20000, 'UTF-8');
$email = une_ligne($_POST['email'] ?? '', 254);
if ($sujet === '' || $corps === '') {
    repondre(false, 'contenu', 'Le message est vide. Vérifiez le formulaire.');
}
$sujet = 'Site Base Arrière : ' . $sujet;
$texteFormulaire = $corps;
$corps .= "\n\n--\nEnvoyé depuis le formulaire du site basearriere.com le " . date('d/m/Y à H:i') . '.';

// CV joint : facultatif
$sansCv = empty($_FILES['cv']) || ($_FILES['cv']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE;
$piece = null;
if (!$sansCv) {
    $cv = $_FILES['cv'];
    if ($cv['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($cv['tmp_name'])) {
        repondre(false, 'cv', 'Le CV n’a pas pu être reçu. Réessayez, ou envoyez-le par e-mail.');
    }
    if ($cv['size'] > TAILLE_MAX_CV) {
        repondre(false, 'cv', 'Le fichier dépasse 4 Mo.');
    }
    $types = [
        'pdf'  => 'application/pdf',
        'doc'  => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'jpg'  => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png'  => 'image/png',
    ];
    $ext = strtolower(pathinfo($cv['name'], PATHINFO_EXTENSION));
    if (!isset($types[$ext])) {
        repondre(false, 'cv', 'Envoyez un PDF, un document Word ou une photo (JPG, PNG).');
    }
    $nom = preg_replace('/[^A-Za-z0-9._-]+/', '_', pathinfo($cv['name'], PATHINFO_FILENAME));
    $nom = substr($nom !== '' ? $nom : 'cv', 0, 60) . '.' . $ext;
    $piece = ['nom' => $nom, 'type' => $types[$ext], 'data' => file_get_contents($cv['tmp_name'])];
}

// Tableau de suivi Google Drive
$donnees = [];
$recu = json_decode((string)($_POST['donnees'] ?? ''), true);
if (is_array($recu)) {
    foreach (array_slice($recu, 0, 60, true) as $cle => $valeur) {
        if (is_scalar($valeur)) $donnees[une_ligne((string)$cle, 60)] = mb_substr(trim((string)$valeur), 0, 3000, 'UTF-8');
    }
}
$drive = enregistrer_drive($f, $donnees, $corps, $piece);
if ($drive === true)  $corps .= "\nAjouté au tableau de suivi (Google Drive).";
if ($drive === false) $corps .= "\nATTENTION : non ajouté au tableau de suivi. À recopier à la main.";

// Candidature : titre avec le secteur, et version mise en page en plus du texte
$html = '';
if ($f === 'candidature' && $donnees) {
    $sujet = titre_candidature($donnees);
    $html = html_candidature($texteFormulaire, $donnees, $piece, $drive);
}

// En-têtes
$entetes = [
    'From: ' . entete_utf8(NOM_EXPEDITEUR) . ' <' . EXPEDITEUR . '>',
    'MIME-Version: 1.0',
    'X-Mailer: Base Arriere',
];
if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $entetes[] = 'Reply-To: ' . $email; // « Répondre » écrit directement à la personne
}

// Texte seul, ou texte + version mise en page (la messagerie choisit)
$typeContenu = 'Content-Type: text/plain; charset=UTF-8';
$codage = 'Content-Transfer-Encoding: base64';
$contenu = chunk_split(base64_encode($corps));
if ($html !== '') {
    $limiteTexte = 'ba_t_' . bin2hex(random_bytes(12));
    $contenu = "--$limiteTexte\r\n$typeContenu\r\n$codage\r\n\r\n$contenu\r\n"
        . "--$limiteTexte\r\nContent-Type: text/html; charset=UTF-8\r\n$codage\r\n\r\n" . chunk_split(base64_encode($html)) . "\r\n"
        . "--$limiteTexte--\r\n";
    $typeContenu = 'Content-Type: multipart/alternative; boundary="' . $limiteTexte . '"';
    $codage = '';
}
$enTeteContenu = $typeContenu . ($codage !== '' ? "\r\n" . $codage : '');

if ($piece) {
    $limite = 'ba_' . bin2hex(random_bytes(12));
    $entetes[] = 'Content-Type: multipart/mixed; boundary="' . $limite . '"';
    $message  = "--$limite\r\n$enTeteContenu\r\n\r\n$contenu\r\n";
    $message .= "--$limite\r\n";
    $message .= 'Content-Type: ' . $piece['type'] . '; name="' . $piece['nom'] . "\"\r\n";
    $message .= "Content-Transfer-Encoding: base64\r\n";
    $message .= 'Content-Disposition: attachment; filename="' . $piece['nom'] . "\"\r\n\r\n";
    $message .= chunk_split(base64_encode($piece['data'])) . "\r\n";
    $message .= "--$limite--\r\n";
} else {
    $entetes[] = $enTeteContenu;
    $message = $contenu;
}

$ok = mail($f === 'candidature' ? DESTINATAIRE_CANDIDATURES : DESTINATAIRE, entete_utf8($sujet), $message, implode("\r\n", $entetes), '-f' . EXPEDITEUR);
if (!$ok && $drive !== true) {
    repondre(false, 'envoi', 'L’envoi a échoué. Appelez-nous ou écrivez-nous un e-mail.');
}

// Remerciement au candidat. Un échec ici ne change rien pour lui : sa candidature est déjà partie.
if (REMERCIER_CANDIDAT && $f === 'candidature' && $donnees && filter_var($email, FILTER_VALIDATE_EMAIL) && peut_remercier($email)) {
    [$texteMerci, $htmlMerci] = remerciement($donnees, $piece !== null);
    $lim = 'ba_m_' . bin2hex(random_bytes(12));
    $corpsMerci = "--$lim\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($texteMerci)) . "\r\n"
        . "--$lim\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($htmlMerci)) . "\r\n--$lim--\r\n";
    @mail($email, entete_utf8('Nous avons bien reçu votre candidature'), $corpsMerci, implode("\r\n", [
        'From: ' . entete_utf8('Base Arrière') . ' <' . DESTINATAIRE_CANDIDATURES . '>',
        'MIME-Version: 1.0',
        'Auto-Submitted: auto-replied',
        'Content-Type: multipart/alternative; boundary="' . $lim . '"',
    ]), '-f' . DESTINATAIRE_CANDIDATURES);
}

$envois[] = time();
$_SESSION['envois'] = array_values($envois);
repondre(true);
