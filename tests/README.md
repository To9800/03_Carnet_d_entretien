# Tests de l'appli (faux serveur, données inventées)

Aucun test ne touche au vrai script ni aux vraies données : `faux-serveur.js` intercepte `https://script.google.com/**` et répond avec un carnet inventé.

**Tout lancer** (à la racine du dépôt) : `sh tests/tout.sh` → « N verts », et sort en erreur s'il y a du rouge.
Première fois sur un ordinateur : `cd tests && npm install && npx playwright install chromium` (version de Playwright épinglée dans `package.json`).

Un seul test : `python3 -m http.server 8765` à la racine, puis `node tests/<nom>.js http://localhost:8765/` (captures dans un dossier temporaire, ou dans le dossier donné en 2e argument).

| Test | Ce qu'il vérifie |
|---|---|
| `sante.js` | page Santé (360/390/412 px, sombre, hors connexion) |
| `banniere.js` | bannière « Le carnet a un souci » |
| `hameconnage.js` | un faux lien de carnet n'obtient jamais la clé |
| `retouches.js` | tri Urgence, bouton FAIT, clé en 2 appuis |
| `factures.js` | factures : file séparée, lecture proposée, 4 Mo |
| `facture-bien-neuf.js` | facture d'un bien créé hors connexion |
| `reglages-notes-sinistre.js` | réglages, zones, tri des tâches, jeux, factures reçues par mail, export sinistre (1.11) |
| `ce-mois-ci.js` | « Ce mois-ci » sur l'accueil, créer un bien depuis une facture reçue (1.12) |
| `frequences-suppression.js` | fréquences en semaines et libres, suppression, recherche, mails coupables (1.13) |
| `bilan.js` | bilan de l'année et comparaison avec l'an dernier (1.14-1.15, horloge fixée au 15/12/2026) |
| `deuxieme-document.js` | 2e facture ou garantie d'un bien (1.16) |
| `notice-badges.js` | notice, badges et filtre des papiers, garanties reçues par mail (1.17) |
| `tache-perimee.js` | une tâche renvoyée périmée par le fichier est recalculée d'après l'historique (1.20) |

Règle : un test ne dépend jamais du jour où on le lance (dates relatives, ou horloge fixée avec `ctx.clock.setFixedTime`), et attend un événement plutôt qu'un délai fixe quand c'est possible.
