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

// En-têtes
$entetes = [
    'From: ' . entete_utf8(NOM_EXPEDITEUR) . ' <' . EXPEDITEUR . '>',
    'MIME-Version: 1.0',
    'X-Mailer: Base Arriere',
];
if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $entetes[] = 'Reply-To: ' . $email; // « Répondre » écrit directement à la personne
}

if ($piece) {
    $limite = 'ba_' . bin2hex(random_bytes(12));
    $entetes[] = 'Content-Type: multipart/mixed; boundary="' . $limite . '"';
    $message  = "--$limite\r\n";
    $message .= "Content-Type: text/plain; charset=UTF-8\r\n";
    $message .= "Content-Transfer-Encoding: base64\r\n\r\n";
    $message .= chunk_split(base64_encode($corps)) . "\r\n";
    $message .= "--$limite\r\n";
    $message .= 'Content-Type: ' . $piece['type'] . '; name="' . $piece['nom'] . "\"\r\n";
    $message .= "Content-Transfer-Encoding: base64\r\n";
    $message .= 'Content-Disposition: attachment; filename="' . $piece['nom'] . "\"\r\n\r\n";
    $message .= chunk_split(base64_encode($piece['data'])) . "\r\n";
    $message .= "--$limite--\r\n";
} else {
    $entetes[] = 'Content-Type: text/plain; charset=UTF-8';
    $entetes[] = 'Content-Transfer-Encoding: base64';
    $message = chunk_split(base64_encode($corps));
}

$ok = mail($f === 'candidature' ? DESTINATAIRE_CANDIDATURES : DESTINATAIRE, entete_utf8($sujet), $message, implode("\r\n", $entetes), '-f' . EXPEDITEUR);
if (!$ok && $drive !== true) {
    repondre(false, 'envoi', 'L’envoi a échoué. Appelez-nous ou écrivez-nous un e-mail.');
}

$envois[] = time();
$_SESSION['envois'] = array_values($envois);
repondre(true);
