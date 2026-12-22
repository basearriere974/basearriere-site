// Base Arrière : reçoit les formulaires du site et les range dans un tableau Google Sheets.
// À installer une seule fois depuis le compte basearriere974@gmail.com (voir les étapes dans la discussion).

const FICHIER = 'Base Arrière : réponses des intervenants'; // tableau existant ; créé s'il n'est pas trouvé
const DOSSIER_CV = 'Base Arrière : CV reçus du site';
const STATUTS = ['À traiter', 'Contacté', 'En attente', 'Retenu', 'Refusé'];
const SUIVI = ['Statut', 'Suivi par', 'Notes'];
const ONGLETS = {
  candidature: { nom: 'Candidatures site', colonnes: ['Nom', 'Prénom', 'Téléphone', 'E-mail', 'Ville', 'Situation',
    'Temps de travail', 'Disponible à partir du',
    'Prestations', 'Zones', 'SAP', 'Numéro SAP', 'Activités SAP', 'SIRET', 'Entreprise', 'RC pro', 'TVA',
    '€ HT/h Ménage', '€ HT/h Repassage', '€ HT/h Grand ménage', '€ HT/h Garde d’enfants', '€ HT/h Soutien scolaire',
    '€ HT/h Aide administrative', '€ HT/h Assistance informatique', '€ HT/h Jardinage', '€ HT/h Petit bricolage',
    'Majorations', 'Frais de déplacement', 'Disponibilités', 'Heures par semaine', 'Déplacements', 'Références',
    'Adresse', 'Code postal', 'CV'] },
  devis: { nom: 'Demandes de devis', colonnes: ['Nom', 'Téléphone', 'E-mail', 'Commune', 'Service', 'Urgent',
    'Date souhaitée', 'Heure souhaitée', 'Démarches', 'Besoin'] }
};

// 1. À exécuter une fois : prépare les onglets, le dossier des CV et la clé secrète.
function installer() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TABLEAU')) {
    const f = DriveApp.getFilesByName(FICHIER);
    props.setProperty('TABLEAU', f.hasNext() ? f.next().getId() : SpreadsheetApp.create(FICHIER).getId());
  }
  if (!props.getProperty('DOSSIER')) props.setProperty('DOSSIER', DriveApp.createFolder(DOSSIER_CV).getId());
  if (!props.getProperty('CLE')) props.setProperty('CLE', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  const classeur = SpreadsheetApp.openById(props.getProperty('TABLEAU'));
  Object.keys(ONGLETS).forEach(k => preparerOnglet(classeur, ONGLETS[k]));
  Logger.log('TABLEAU : ' + classeur.getUrl());
  Logger.log('CLÉ SECRÈTE (à ne pas publier) : ' + props.getProperty('CLE'));
}

function preparerOnglet(classeur, o) {
  let s = classeur.getSheetByName(o.nom);
  if (s) return s;
  s = classeur.insertSheet(o.nom);
  const entetes = ['Reçu le'].concat(SUIVI, o.colonnes, ['Détail complet']);
  if (s.getMaxColumns() < entetes.length) s.insertColumnsAfter(s.getMaxColumns(), entetes.length - s.getMaxColumns());
  s.getRange(1, 1, 1, entetes.length).setValues([entetes])
    .setFontWeight('bold').setBackground('#3F4E3A').setFontColor('#FFFFFF');
  s.setFrozenRows(1);
  const lignes = s.getMaxRows() - 1;
  s.getRange(2, 5, lignes, entetes.length - 4).setNumberFormat('@'); // garde le 0 des téléphones et les SIRET entiers
  s.getRange(2, 1, lignes, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  s.getRange(2, 2, lignes, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).build());
  s.getRange(1, 1, s.getMaxRows(), entetes.length).createFilter();
  return s;
}

// 2. Appelé par le site à chaque formulaire envoyé.
function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return repondre({ ok: false }); }
  if (!d || !props.getProperty('CLE') || d.cle !== props.getProperty('CLE')) return repondre({ ok: false });
  const verrou = LockService.getScriptLock();
  try {
    verrou.waitLock(15000);
    const o = d.formulaire === 'candidature' ? ONGLETS.candidature : ONGLETS.devis;
    const s = preparerOnglet(SpreadsheetApp.openById(props.getProperty('TABLEAU')), o);
    const v = d.donnees || {};
    if (d.cv && d.cv.contenu) {
      const nom = [v['Nom'], v['Prénom'], d.cv.nom].filter(String).join(' - ');
      v['CV'] = DriveApp.getFolderById(props.getProperty('DOSSIER'))
        .createFile(Utilities.newBlob(Utilities.base64Decode(d.cv.contenu), d.cv.type, nom)).getUrl();
    }
    v['Détail complet'] = d.detail || '';
    const n = s.getLastRow() + 1;
    if (n > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 50);
    // Les colonnes sont retrouvées par leur titre : on peut les déplacer ou en ajouter sans rien casser.
    const entetes = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0];
    const ligne = entetes.map(t => t === 'Reçu le' ? new Date() : t === 'Statut' ? 'À traiter' : texte(v[t]));
    const plage = s.getRange(n, 1, 1, entetes.length);
    plage.setNumberFormats([entetes.map(t => t === 'Reçu le' ? 'dd/MM/yyyy HH:mm' : '@')]);
    plage.setValues([ligne]).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
    return repondre({ ok: true });
  } catch (x) {
    console.error(x);
    return repondre({ ok: false });
  } finally {
    verrou.releaseLock();
  }
}

// Un texte qui commence par « = » serait lu comme une formule : on le neutralise.
function texte(x) {
  x = x === undefined || x === null ? '' : String(x);
  return x.charAt(0) === '=' ? ' ' + x : x;
}
function repondre(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
