# Carnet d'entretien

Petite appli web (installable sur un téléphone) pour suivre l'entretien d'un logement — échéances, passages, rappel par mail — et l'inventaire des biens (garanties, factures, notices, plafond d'assurance, consommables).

- **Le programme** est ici : `index.html` (toute l'appli), `sw.js` (marche hors connexion), `version.js` (numéro de version), `manifest.json` et icônes. Servi par GitHub Pages.
- **Les données ne sont pas ici** : elles sont dans le fichier Google Sheets du propriétaire, lu et écrit par un script Google Apps Script (dépôt privé). L'appli ne garde qu'une copie sur le téléphone.
- **Sans l'appli**, le carnet reste utilisable : le fichier Google se lit et se remplit à la main, et le mail d'échéance part du script, pas de l'appli.
- **Tests** : `sh tests/tout.sh` (faux serveur, aucune vraie donnée ; voir `tests/README.md`).
- **Journal des versions** : `MODE_EMPLOI.md`.

Aucun identifiant, clé, adresse e-mail ni nom de personne dans ce dépôt public (l'adresse du script dans `index.html` est publique par nature et protégée par une clé).
