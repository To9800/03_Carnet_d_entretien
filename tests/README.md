# Tests de l'appli (faux serveur, données inventées)

Aucun test ne touche au vrai script ni aux vraies données : `faux-serveur.js` intercepte `https://script.google.com/**` et répond avec un carnet inventé.

```
python3 -m http.server 8765          # à la racine du dépôt
node tests/sante.js http://localhost:8765/        # page Santé (360/390/412 px, sombre, hors connexion)
node tests/banniere.js http://localhost:8765/     # bannière « Le carnet a un souci »
node tests/factures.js http://localhost:8765/     # factures (file séparée, lecture proposée, 4 Mo)
node tests/facture-bien-neuf.js http://localhost:8765/
node tests/hameconnage.js http://localhost:8765/  # un faux lien de carnet n'obtient jamais la clé
node tests/retouches.js http://localhost:8765/    # tri Urgence, bouton FAIT, clé en 2 appuis
```

Les captures vont dans un dossier temporaire (ou dans le dossier donné en 2e argument). Playwright (Chromium) doit être installé.
