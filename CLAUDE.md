# Carnet T3 — carnet d'entretien et inventaire de l'appartement

Appli pour suivre l'entretien de son T3 (échéances, passages, mail d'échéance) et l'inventaire des biens (garanties, plafond d'assurance, photos, consommables, jeux de société), avec un petit jeu de motivation (trophées, séries, vacances, bilan de l'année). En ligne : https://to9800.github.io/03_Carnet_d_entretien/

**Ce dépôt est public.** Les agents et les idées sont dans le dépôt **privé** `app_scripts` (`.claude/agents/carnet-*.md`, `carnet-t3/IDEES.md`). Anciennes fiches et notes : `app_scripts/carnet-docs/notes-privees/`. Journal des versions : `MODE_EMPLOI.md`.

## Règles de travail
- Tout en français, simplement. Claude propose → le propriétaire valide (« OK … ») → Claude fait, teste, met en ligne, ajoute une ligne au journal → le propriétaire vérifie.
- Objectif : améliorer **sans chambouler une appli qui marche** (export compris).
- Aucun identifiant, jeton, adresse e-mail ni ID de Sheet/Drive dans ce dépôt (l'adresse du script dans `index.html` est publique par nature).

## Où est quoi
- Appli (GitHub Pages) : `index.html` (tout le code, mode d'emploi intégré `ouvrirAide`), `sw.js` (hors connexion), `manifest.json`, icônes.
- **Version** : `version.js` (`app` + `date`), seul endroit à changer à chaque mise en ligne (renouvelle aussi le cache).
- Script Google (API, mails, export PDF, factures) : `app_scripts/carnet-commun/` (`Code.js`, `Inventaire.js`, code commun recopié par `node outils/carnets.js`) + `app_scripts/carnet-t3/` (`Reglages.js`, `Export.js`, `Factures.js`, `Video.js` = galerie photos).
- **« Mon carnet »** (version commune pour les autres carnets) : fabriquée par `python3 outils/figer.py commun ../Mon_Carnet`, dépôt privé `Mon_Carnet`.
- **Tests** : `sh tests/tout.sh` (faux serveur, liste dans `tests/README.md`).
- Données : Google Sheet « Appartement T3 · Carnet & inventaire » (Entretien, Historique, Inventaire, Contacts, Jeux de société, Consommables…).

## Mettre en ligne
- **Appli** : changer `version.js`, publier sur `main` (autorisé le 05/11/2026), dire ce qui est publié.
- **Script** (même adresse) : bouton GitHub « Mettre en ligne un carnet » du dépôt `app_scripts` (après `sh outils/controle.sh` vert) ; ou, sur un ordinateur, une fois `npx -y @google/clasp@3.4.1 login` (compte du propriétaire) puis dans `app_scripts/carnet-t3` : `clasp push --force` et `python3 ../outils/deployer.py "Carnet 2.x : ce qui change"`. Procédure de secours et plan B : `app_scripts/carnet-docs/REPRISE.md`. **Jamais « Nouveau déploiement »**, jamais de copier-coller dans l'éditeur. `git pull --rebase` avant de pousser `app_scripts` (partagé).

## Règles à ne pas casser
- **Mail d'échéance : un seul par tâche et par échéance, jamais de relance** (la tâche reste dans l'appli jusqu'à « FAIT ») ; garanties et plafond d'assurance : une fois aussi ; le mail de test ne touche à rien.
- **File hors connexion** (1.8) : aucune saisie perdue ni doublée (identifiant par envoi, fusion créer/modifier, délai 30 s, erreur passagère = réessai).
- Le hors connexion n'efface que ses caches `carnet-t3-…` (d'autres applis sont sur le même domaine).
- Bouton retour du téléphone : ferme la fenêtre ouverte → tableau de bord → quitte.
- Tester avant de publier : `python3 -m http.server` + Playwright (Chromium) avec un **faux serveur** (intercepter `https://script.google.com/**`), jamais les vraies données. Téléphones visés : Firefox Android et Chrome Android. Pas d'iPhone.

## Agents (dans `app_scripts/.claude/agents/`, lecture seule)
4 agents, chacun répond ✅ / ⚠ / « non concerné » avec preuve : **`carnet-syndic`** (expert du logement : échéances, mails, inventaire, jeu de motivation) · **`carnet-code`** (file hors connexion, version, caches, appli ↔ script, sécurité, export) · **`carnet-utilisateur`** (le propriétaire sur son téléphone, captures à 390 px) · **`carnet-avocat`** (gros changement ou nouvelle idée).
Qui relit quoi : texte ou petit affichage → personne ; nouvel écran/geste → utilisateur ; calcul, échéance, mail → syndic + code ; données, envois, mise en ligne du script → code ; gros changement → les 4. À chaque version, dire quels agents ont relu et pourquoi.

## Notes privées
Tout ce qui nomme des personnes ou des carnets précis (état des mises en ligne, remises, déploiements, anciennes fiches, journal complet) est dans le dépôt **privé** `app_scripts`, `carnet-docs/notes-privees/` (`FICHE_03_COMPLETE.md`, `JOURNAL_COMPLET.md`, `archives/`). À lire en début de conversation « Perso · Carnet ».
