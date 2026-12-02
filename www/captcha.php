<?php
/* =====================================================================
   Base Arrière : question anti-robot des formulaires
   À déposer dans le dossier www, à côté de index.html et envoi.php.
   Une question par formulaire, gardée dans la session du visiteur.
   ===================================================================== */
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$f = preg_replace('/[^a-z]/', '', strtolower($_GET['f'] ?? 'tous'));
if ($f === '') { $f = 'tous'; }

$mots = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
$a = random_int(1, 9);
$b = random_int(1, 9);

$_SESSION['captcha'][$f] = ['rep' => $a + $b, 't' => time()];

echo json_encode(
    ['question' => 'combien font ' . $mots[$a] . ' plus ' . $mots[$b] . ' ?'],
    JSON_UNESCAPED_UNICODE
);
