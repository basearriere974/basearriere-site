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

$envois[] = time();
$_SESSION['envois'] = array_values($envois);
repondre(true);
