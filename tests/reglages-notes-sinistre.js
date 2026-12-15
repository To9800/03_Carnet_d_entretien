// 1.11 : notes, durée libre, plafond, zones, tri des tâches de départ, ajout d'un jeu, factures par mail, dossier sinistre.
// Faux serveur seulement (jamais les vraies données).
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const V22 = { version: '2.2', notes: true, zones: true, plafondModifiable: true, jeuxAjout: true, facturesMail: true, sinistre: true };
const FM = [{ id: 'm1-0', sujet: 'Votre facture Magasin A', de: 'Magasin A', date: '2026-12-01', nom: 'f.pdf', fichier: 'https://drive.google.com/file/d/xyz/view', lu: { prix: 129.9, magasin: 'Magasin A' } }];
async function page(b, serveur, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const env = {}, journal = await installer(ctx, Object.assign({ serveur, reponse: q => {
    if (q.action === 'data') { const d = require('./faux-serveur').donnees({ serveur }); if (serveur.facturesMail) d.facturesMail = env.vide ? [] : FM.slice(); d.entretien[0].notes = 'Filtre réf. ABC'; return { ok: true, data: d }; }
    if (q.action === 'facmail-lier') return env.deja && !q.remplacer ? { ok: false, error: 'DEJA', message: 'déjà' } : (env.vide = true) && { ok: true, row: q.row, facture: 'https://drive.google.com/file/d/xyz/view', factureLabel: '📄 Facture' };
    if (q.action === 'facmail-liste') return { ok: true, liste: FM.slice(), cherche: true };
    if (q.action === 'jeu-ajout') return { ok: true, row: 42, jeu: Object.assign({}, q.jeu, { row: 42 }) };
    if (q.action === 'export') return { ok: true, statut: { etat: 'attente', pct: 0, etape: 'Démarrage…' } };
    if (q.action === 'export-statut') return { ok: true, statut: null, dernier: null };
    return null; } }, extra));
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(700);
  return { p, journal, errs, env, ctx };
}
const attendre = async (p, relu) => { await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 15000 }); if (relu) await p.waitForTimeout(2500); };   // 1.18 : marges élargies (test instable sur machine chargée)   // + la relecture qui suit un envoi
(async () => {
  const b = await chromium.launch();
  // ---------- script 2.0 : rien de nouveau ne s'affiche ----------
  { const { p, errs, ctx } = await page(b, {});
    ok(!(await p.$('.motiv svg.aq')) && !/Aquarium sur/.test(await p.content()), '2.0 · plus d\'aquarium sur l\'accueil');
    await p.click('[data-act="gear"]'); await p.waitForSelector('[data-act="logout"]');
    const t = await p.textContent('#sheetIn');
    ok(!/Plafond de l'assurance|Mes zones/.test(t), '2.0 · ni plafond ni zones dans Réglages');
    ok(/Trier les tâches de départ/.test(t) === false, '2.0 · pas de tri (aucune tâche jamais faite dans le faux carnet)');
    await p.evaluate(() => { fermer(); S.tab = 'inventaire'; rendre(); });
    ok(!(await p.$('[data-act="facmail"]')), '2.0 · pas de bouton factures par mail');
    ok(!errs.length, '2.0 · aucune erreur JS ' + errs.join(' | ')); await ctx.close(); }
  // ---------- script 2.2 ----------
  const { p, journal, errs, env, ctx } = await page(b, V22);
  // notes
  await p.evaluate(() => ouvrirTacheEdit('Hotte · filtre')); await p.waitForSelector('#t-notes');
  ok((await p.inputValue('#t-notes')) === 'Filtre réf. ABC', 'notes : lues depuis le fichier');
  await p.fill('#t-notes', 'Filtre réf. XYZ, 2 h'); await p.click('[data-act="t-save"]'); await attendre(p);
  const tm = journal.filter(q => q.action === 'tache-maj').pop();
  ok(tm && tm.tache.notes === 'Filtre réf. XYZ, 2 h', 'notes : envoyées avec la modification');
  // durée libre
  await p.evaluate(() => ouvrirFait('VMC bouches')); await p.waitForSelector('#fduree');
  await p.fill('#fduree', '3h'); await p.click('[data-act="f-ok"]'); await attendre(p);
  const fa = journal.filter(q => q.action === 'fait').pop();
  ok(fa && +fa.duree === 180, 'durée libre « 3h » → 180 min (' + (fa && fa.duree) + ')');
  await p.evaluate(() => ouvrirFait('VMC bouches')); await p.waitForSelector('#fduree');
  await p.fill('#fduree', '30h'); await p.click('[data-act="f-ok"]'); await p.waitForTimeout(200);
  ok(/./.test(await p.textContent('#f-err')), 'durée « 30h » refusée avec un message');
  await p.evaluate(() => fermer());
  // Réglages : plafond
  await p.click('[data-act="gear"]'); await p.waitForSelector('[data-act="plafond"]');
  await p.screenshot({ path: OUT + '/reglages-111-390.png', fullPage: false });
  await p.click('[data-act="plafond"]'); await p.fill('#pf-v', '32 000'); await p.click('[data-act="pf-ok"]'); await attendre(p);
  ok(journal.some(q => q.action === 'plafond-save' && q.plafond === 32000) && await p.evaluate(() => S.d.plafond === 32000), 'plafond : 32 000 envoyé et affiché');
  // zones
  await p.click('[data-act="zones"]'); await p.click('[data-act="zone-edit"][data-z="Séjour"]'); await p.fill('#z-nom', 'Salon');
  await p.screenshot({ path: OUT + '/zones-111-390.png' });
  await p.click('[data-act="z-ok"]'); await attendre(p);
  ok(journal.some(q => q.action === 'zone-renommer' && q.ancien === 'Séjour' && q.nouveau === 'Salon') && await p.evaluate(() => S.d.entretien.some(t => t.zone === 'Salon') && !S.d.entretien.some(t => t.zone === 'Séjour')), 'zone : Séjour → Salon (fichier et appli)');
  await p.evaluate(() => ouvrirZones('Salon')); await p.fill('#z-nom', 'cuisine'); await p.click('[data-act="z-ok"]');
  ok(/déjà ce nom/.test(await p.textContent('#z-err')), 'zone : doublon refusé (« cuisine » = « Cuisine »)');
  // tri : une tâche jamais faite
  await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__relire = rafraichir; rafraichir = async () => {}; });   // 1.18 : la tâche « Four » n'existe que sur le téléphone : pas de relecture qui l'efface pendant le tri
  await p.evaluate(() => { S.d.entretien.push({ id: 'tx', row: 9, zone: 'Cuisine', element: 'Four', intervention: 'Pyrolyse', freq: 6, freqTxt: '6 mois', dernier: '', etat: 'À PLANIFIER' }); fermer(); ouvrirReglages(); });
  await p.click('[data-act="tri"]'); await p.click('[data-act="tri-t"][data-id="tx"]');
  await p.screenshot({ path: OUT + '/tri-111-390.png' });
  await p.click('[data-act="tri-ok"]'); ok(await p.evaluate(() => S.d.entretien.some(t => t.id === 'tx')), 'tri : 1er appui ne retire rien');
  await p.waitForTimeout(1000); await p.click('[data-act="tri-ok"]'); await attendre(p);
  ok(journal.some(q => q.action === 'tache-del' && q.row === 9 && q.attendu.element === 'Four') && await p.evaluate(() => !S.d.entretien.some(t => t.id === 'tx')), 'tri : 2e appui retire « Four » (fichier et appli)');
  await p.evaluate(() => { rafraichir = window.__relire; });
  // jeu
  await p.evaluate(() => { S.tab = 'inventaire'; rendre(); }); await p.click('[data-act="ludo"]'); await p.click('[data-act="jeu-new"]');
  await p.fill('#j-titre', 'Jeu de test'); await p.fill('#j-valeur', '45,5'); await p.click('[data-act="j-type"][data-v="Extension"]');
  ok((await p.inputValue('#j-titre')) === 'Jeu de test', 'jeu : le titre reste après le choix du type');
  await p.screenshot({ path: OUT + '/jeu-111-390.png' });
  await p.click('[data-act="j-save"]'); await attendre(p);
  const ja = journal.find(q => q.action === 'jeu-ajout');
  ok(ja && ja.jeu.titre === 'Jeu de test' && ja.jeu.valeur === 45.5 && ja.jeu.type === 'Extension', 'jeu : envoyé (titre, 45,50 €, Extension)');
  ok(await p.evaluate(() => (S.d.jeux.find(j => j.titre === 'Jeu de test') || {}).row === 42), 'jeu : reçoit sa ligne, ouvrable');
  await p.click('[data-act="jeu-new"]'); await p.fill('#j-titre', 'jeu de TEST'); await p.click('[data-act="j-save"]');
  ok(/déjà/.test(await p.textContent('#j-err')), 'jeu : doublon refusé');
  // factures par mail
  await p.waitForTimeout(1600);
  await p.evaluate(() => { fermer(); rendre(); }); await p.click('[data-act="facmail"]'); await p.click('[data-act="fm-choisir"]');
  ok(/129,90/.test(await p.textContent('#sheetIn')), 'factures mail : montant lu affiché (129,90 €)');
  await p.fill('#fm-q', 'cana'); await p.waitForTimeout(100);
  await p.screenshot({ path: OUT + '/facmail-111-390.png' });
  ok((await p.$$('[data-act="fm-lier"]')).length === 1, 'factures mail : recherche d\'un bien (« cana » → Canapé)');
  env.deja = true; await p.click('[data-act="fm-lier"]'); await p.waitForTimeout(500);
  const li = journal.filter(q => q.action === 'facmail-lier');
  ok(li.length === 2 && li[1].remplacer === true && li[0].row === 5, 'factures mail : DEJA → confirmation → remplacer');
  ok(await p.evaluate(() => !S.d.facturesMail.length && !!S.d.inventaire.find(b => b.row === 5).facture), 'factures mail : rangée sur le bien, sortie de la liste');
  env.vide = false;
  await p.click('[data-act="fm-scan"]'); await p.waitForTimeout(600);
  ok(journal.some(q => q.action === 'facmail-liste' && q.scan === true), 'factures mail : « Chercher maintenant »');
  await p.click('[data-act="fm-ignorer"]'); ok(!journal.some(q => q.action === 'facmail-ignorer'), 'ignorer : 1er appui ne fait que demander');
  await p.click('[data-act="fm-ignorer"]'); await p.waitForTimeout(400);
  ok(journal.some(q => q.action === 'facmail-ignorer' && q.id === 'm1-0'), 'ignorer : 2e appui');
  // sinistre
  await p.evaluate(() => { fermer(); ouvrirExport(); }); await p.waitForSelector('[data-act="x-sin"]'); await p.click('[data-act="x-sin"]');
  await p.click('[data-act="s-type"][data-v="Vol"]'); await p.fill('#s-desc', 'Porte forcée'); await p.fill('#s-plainte', 'Plainte du 12/12, récépissé 123'); await p.click('[data-act="s-bien"]');
  ok((await p.inputValue('#s-desc')) === 'Porte forcée', 'sinistre : le texte reste en cochant un bien');
  await p.screenshot({ path: OUT + '/sinistre-111-390.png', fullPage: true });
  await p.click('[data-act="x-go"]'); await p.waitForTimeout(600);
  const ex = journal.find(q => q.action === 'export');
  ok(ex && ex.sinistre && ex.sinistre.type === 'Vol' && ex.sinistre.description === 'Porte forcée' && ex.sinistre.biens.length === 1 && ex.sinistre.biens[0].row === 5 && ex.sinistre.plainte === 'Plainte du 12/12, récépissé 123' && !!ex.sinistre.decouverte, 'sinistre : envoyé (Vol, circonstances, 1 bien)');
  ok(!errs.length, '2.2 · aucune erreur JS ' + errs.join(' | '));
  await ctx.close(); await b.close(); console.log('captures : ' + OUT); console.log(ko ? `→ ${ko} échec(s)` : '→ Nouveautés 1.11 : tout est vert'); process.exit(ko ? 1 : 0);
})();
