# basearriere-site

Code du site public **basearriere.com** (Base Arrière Réunion, services à domicile à La Réunion).

Le dossier `www/` correspond au dossier `www` de l'hébergement OVH.

## Contenu

| Élément | Rôle |
|---|---|
| `www/index.html`, `www/<page>/index.html` | Pages du site (HTML statique) |
| `www/assets/site.css`, `www/assets/site.js` | Styles et scripts (sans framework) |
| `www/assets/images/`, `www/assets/polices/` | Images et polices (DM Serif Display, DM Sans) |
| `www/envoi.php` | Demandes de devis et candidatures : envoi par e-mail (devis : contact@, candidatures : recrutement@, CV joint) |
| `outils/tableau-demandes.gs` | Script Google (hors site) : range chaque demande dans un tableau Google Sheets et les CV dans un dossier Drive |
| `www/captcha.php` | Question anti-robot des formulaires (gardée en session) |
| `www/inscription.php` | Liste d'attente de l'ouverture : enregistre dans `inscrits.csv` hors du dossier `www` |

## Origine de cette copie (2 décembre 2026)

- Les trois fichiers PHP et `index.html` ont été fournis par Base Arrière.
- Les autres pages, le CSS, le JS, les images et les polices ont été récupérés tels qu'ils sont servis par basearriere.com.

**Non inclus, volontairement ou faute d'accès :**

- le fichier `.htaccess` à la racine du site (il existe sur le serveur mais n'est pas lisible depuis internet) ;
- `assets/images/logo-sap.png` : il n'existe pas encore sur le serveur (logo officiel SAP à fournir) ;
- **toutes les données personnelles** : le dossier `donnees-base-arriere` (ou `www/donnees`) avec `inscrits.csv` et `limites.json` ne doit **jamais** être versé dans ce dépôt.

## Tableau de suivi Google Drive

`envoi.php` transmet chaque demande au script Google si le fichier `donnees-base-arriere/drive.php` existe à côté du dossier `www` (jamais dans ce dépôt, il contient une clé secrète) :

```php
<?php return ['url' => 'https://script.google.com/macros/s/…/exec', 'cle' => '…'];
```

Sans ce fichier, ou si Google ne répond pas, la demande part quand même par e-mail.

## Règles

- Aucun mot de passe, identifiant FTP ou donnée de prospect, client ou candidat dans ce dépôt.
- Toute modification du site en ligne est validée par la direction de Base Arrière avant mise en ligne.
