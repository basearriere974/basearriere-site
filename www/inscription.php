<?php
/*
 * Base Arrière — inscription à l'annonce de l'ouverture (fenêtre d'accueil du site).
 *
 * Ce que fait ce fichier :
 *  1. vérifie l'adresse e-mail et la case de consentement ;
 *  2. ajoute l'adresse au fichier inscrits.csv (une seule fois par adresse),
 *     avec la date et la preuve du consentement ;
 *  3. vous prévient par e-mail à chaque nouvelle inscription, avec la liste complète en pièce jointe.
 *
 * Où se trouve la liste : dans le dossier « donnees-base-arriere », à côté du dossier « www »
 * de votre hébergement OVH (hors du site, donc invisible depuis internet).
 * Si ce dossier ne peut pas être créé, la liste est rangée dans « www/donnees », protégé par un .htaccess.
 *
 * À déposer sur OVH dans le dossier « www », à côté de index.html.
 */

declare(strict_types=1);
date_default_timezone_set('Indian/Reunion');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const DESTINATAIRE = 'contact@basearriere.com';
const EXPEDITEUR   = 'contact@basearriere.com';
const TEXTE_ACCORD = "J'accepte de recevoir par e-mail l'annonce de l'ouverture et les offres de Base Arrière. Désinscription possible à tout moment.";
const LIMITE_PAR_HEURE = 5;

function repondre(bool $ok, string $code = '', int $http = 200): void {
    http_response_code($http);
    echo json_encode(['ok' => $ok, 'code' => $code]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') repondre(false, 'methode', 405);

// Refuse les envois venant d'un autre site
$origine = $_SERVER['HTTP_ORIGIN'] ?? '';
$hoteSite = strtolower((string)preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')));
if ($origine !== '' && strtolower((string)parse_url($origine, PHP_URL_HOST)) !== $hoteSite) repondre(false, 'origine', 403);

// Robots : champ piège rempli, ou envoi trop rapide après l'ouverture de la fenêtre
if (trim((string)($_POST['site_web'] ?? '')) !== '') repondre(true);
if ((int)($_POST['t'] ?? 0) < 1500) repondre(true);

$email = strtolower(trim((string)($_POST['email'] ?? '')));
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) repondre(false, 'email', 422);
if (($_POST['consentement'] ?? '') !== 'oui') repondre(false, 'consentement', 422);

// Dossier de stockage, hors du site si possible
$dossier = dirname(__DIR__) . '/donnees-base-arriere';
if (!is_dir($dossier)) @mkdir($dossier, 0755, true);
@chmod($dossier, 0755); // lisible avec FileZilla (le dossier reste hors du site)
if (!is_dir($dossier) || !is_writable($dossier)) {
    $dossier = __DIR__ . '/donnees';
    if (!is_dir($dossier)) @mkdir($dossier, 0755, true);
    @chmod($dossier, 0755);
    if (!is_file($dossier . '/.htaccess')) {
        @file_put_contents($dossier . '/.htaccess',
            "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    }
}
if (!is_dir($dossier) || !is_writable($dossier)) repondre(false, 'serveur', 500);

// Limite : 5 inscriptions par heure et par connexion (adresse IP non conservée en clair)
$cle = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|base-arriere');
$fLimites = $dossier . '/limites.json';
$hl = fopen($fLimites, 'c+');
if ($hl && flock($hl, LOCK_EX)) {
    $limites = json_decode((string)stream_get_contents($hl), true) ?: [];
    $maintenant = time();
    foreach ($limites as $k => $liste) {
        $limites[$k] = array_values(array_filter((array)$liste, fn($t) => $t > $maintenant - 3600));
        if (!$limites[$k]) unset($limites[$k]);
    }
    if (count($limites[$cle] ?? []) >= LIMITE_PAR_HEURE) { flock($hl, LOCK_UN); fclose($hl); repondre(false, 'limite', 429); }
    $limites[$cle][] = $maintenant;
    ftruncate($hl, 0); rewind($hl); fwrite($hl, json_encode($limites));
    flock($hl, LOCK_UN);
}
if ($hl) fclose($hl);

// Liste des inscrits (CSV lisible dans Excel, séparateur point-virgule)
$fCsv = $dossier . '/inscrits.csv';
if (is_file($fCsv)) @chmod($fCsv, 0644);
$h = fopen($fCsv, 'c+');
if (!$h || !flock($h, LOCK_EX)) repondre(false, 'serveur', 500);
$contenu = (string)stream_get_contents($h);
if ($contenu === '') {
    fwrite($h, "\xEF\xBB\xBF" . "Date d'inscription;E-mail;Consentement;Texte accepté;Source\n");
} else {
    foreach (explode("\n", $contenu) as $ligne) {
        $champs = str_getcsv($ligne, ';', '"', '\\');
        if (isset($champs[1]) && strtolower(ltrim($champs[1], "'")) === $email) {
            flock($h, LOCK_UN); fclose($h);
            repondre(true, 'deja');
        }
    }
}
$emailCsv = preg_match('/^[=+\-@]/', $email) ? "'" . $email : $email; // évite les formules dans Excel
fseek($h, 0, SEEK_END);
fputcsv($h, [date('Y-m-d H:i:s'), $emailCsv, 'oui', TEXTE_ACCORD, 'Fenêtre d\'accueil du site'], ';', '"', '\\');
fflush($h);
flock($h, LOCK_UN);
fclose($h);
@chmod($fCsv, 0644);

// Notification, avec la liste complète en pièce jointe
$liste = (string)@file_get_contents($fCsv);
$nb = max(0, count(array_filter(explode("\n", $liste), 'strlen')) - 1);
$sujet = '=?UTF-8?B?' . base64_encode('Nouvelle inscription : annonce de l\'ouverture (' . $nb . ' au total)') . '?=';
$corps = "Une nouvelle adresse s'est inscrite depuis le site :\n\n"
       . $email . "\n\n"
       . "Date : " . date('d/m/Y à H:i') . "\n"
       . "Consentement : case cochée\n"
       . "Nombre total d'inscrits : " . $nb . "\n\n"
       . "La liste complète et à jour est en pièce jointe (fichier inscrits.csv, à ouvrir dans Excel).\n";
$frontiere = 'ba_' . bin2hex(random_bytes(12));
$entetes = "From: =?UTF-8?B?" . base64_encode('Site Base Arrière') . "?= <" . EXPEDITEUR . ">\r\n"
         . "MIME-Version: 1.0\r\n"
         . "Content-Type: multipart/mixed; boundary=\"" . $frontiere . "\"\r\n";
$message = "--" . $frontiere . "\r\n"
         . "Content-Type: text/plain; charset=UTF-8\r\n"
         . "Content-Transfer-Encoding: base64\r\n\r\n"
         . chunk_split(base64_encode($corps)) . "\r\n"
         . "--" . $frontiere . "\r\n"
         . "Content-Type: text/csv; charset=UTF-8; name=\"inscrits.csv\"\r\n"
         . "Content-Transfer-Encoding: base64\r\n"
         . "Content-Disposition: attachment; filename=\"inscrits.csv\"\r\n\r\n"
         . chunk_split(base64_encode($liste)) . "\r\n"
         . "--" . $frontiere . "--\r\n";
@mail(DESTINATAIRE, $sujet, $message, $entetes);

repondre(true);
