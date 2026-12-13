// Test de « 📄 Ajouter la facture » (1.10, faux script 2.1) : bouton caché sur l'ancien script, envoi par sa propre file
// (IndexedDB), hors connexion puis réouverture, un seul envoi (même uid), FAIT jamais bloqué, PDF trop lourd refusé,
// valeurs lues proposées sans rien écraser, bouton retour.
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const pdf = path.join(OUT, 'facture-test.pdf'); fs.writeFileSync(pdf, '%PDF-1.4\n% facture inventée\n');
const gros = path.join(OUT, 'facture-grosse.pdf'); fs.writeFileSync(gros, Buffer.alloc(4 * 1024 * 1024 + 10, 65));
const page0 = async (b, fs2, w = 390, theme) => {
  const ctx = await b.newContext({ viewport: { width: w, height: 860 } }); const j = await installer(ctx, fs2);
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => (p._rep === false ? d.dismiss() : d.accept()));
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(700); return { ctx, p, j, errs };
};
const ouvrirBien = (p, objet) => p.evaluate(o => { S.tab = 'inventaire'; rendre(); ouvrirBien(S.d.inventaire.find(b => b.objet === o).id); }, objet);
const repFacture = b => b.action === 'facture' ? { ok: true, facture: 'https://drive.google.com/file/d/FAC1/view', factureLabel: '📄 Facture', remplacee: true, lecture: { prix: 449, date: '2025-03-14', magasin: 'Darty' } } : null;
(async () => {
  const b = await chromium.launch();
  { // 1. ancien script (2.0) : pas de bouton
    const { ctx, p } = await page0(b, {}); await ouvrirBien(p, 'Lave-linge');
    ok(!(await p.$('[data-act="facture"]')), 'script 2.0 : bouton « Ajouter la facture » caché'); await ctx.close(); }
  for (const w of [360, 390, 412]) { // 2. script 2.1 : envoi, lien, lecture proposée
    const fs2 = { serveur: { version: '2.1', factures: true }, reponse: repFacture, theme: w === 412 ? 'nuit' : 'chantier' };
    const { ctx, p, j, errs } = await page0(b, fs2, w); await ouvrirBien(p, 'Lave-linge');
    ok(!!(await p.$('[data-act="facture"]')), `${w}px : bouton visible avec le script 2.1`);
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="facture"]')]); await ch.setFiles(pdf);
    await p.waitForFunction(() => S.d.inventaire.find(b => b.objet === 'Lave-linge').facture, null, { timeout: 15000 });
    const env = j.filter(x => x.action === 'facture');
    ok(env.length === 1 && env[0].type === 'application/pdf' && /^data:application\/pdf;base64,/.test(env[0].fichier) && env[0].remplacer === false && env[0].attendu.objet === 'Lave-linge', `${w}px : un seul envoi, PDF, bonne ligne, sans « remplacer »`);
    await p.waitForSelector('[data-act="fac-reprendre"]');
    await p.screenshot({ path: `${OUT}/facture-fiche-${w}.png`, fullPage: false });
    await p.click('[data-act="fac-reprendre"]'); await p.waitForSelector('#b-prix');
    ok(await p.$eval('#b-prix', e => e.value) === '449' && await p.$eval('#b-date', e => e.value) === '2025-03-14' && await p.$eval('#b-magasin', e => e.value) === 'Darty', `${w}px : cases vides pré-remplies (prix, date, magasin)`);
    ok((await p.evaluate(() => S.queue.filter(o => o.action === 'inv-save').length)) === 0, `${w}px : rien n'est envoyé avant « Enregistrer »`);
    await p.screenshot({ path: `${OUT}/facture-formulaire-${w}.png` });
    await p.click('[data-act="b-save"]'); await p.waitForTimeout(500);
    ok(!(await p.evaluate(() => lectureDe(S.d.inventaire.find(b => b.objet === 'Lave-linge')))), `${w}px : proposition oubliée après « Enregistrer »`);
    ok(errs.length === 0, `${w}px : aucune erreur JavaScript ${errs.join(' | ')}`); await ctx.close(); }
  { // 3. valeur déjà saisie : seulement proposée (« Utiliser »), lien existant : confirmation
    const fs2 = { serveur: { version: '2.1', factures: true }, reponse: repFacture };
    const { ctx, p } = await page0(b, fs2); await p.evaluate(() => { const X = {}; X[norm('Canapé')] = { prix: 990, date: '', magasin: 'Darty', t: Date.now() }; LS.set('lectures', X); });
    await ouvrirBien(p, 'Canapé'); await p.click('[data-act="fac-reprendre"]'); await p.waitForSelector('#b-prix');
    ok(await p.$eval('#b-prix', e => e.value) === '900' && !!(await p.$('[data-act="fac-utiliser"][data-k="prix"]')), 'prix déjà saisi (900) gardé, 990 seulement proposé');
    ok(await p.$eval('#b-magasin', e => e.value) === 'Magasin A' && !!(await p.$('[data-act="fac-utiliser"][data-k="magasin"]')), 'magasin déjà saisi gardé, « Darty » proposé');
    await p.click('[data-act="fac-utiliser"][data-k="prix"]'); ok(await p.$eval('#b-prix', e => e.value) === '990', '« Utiliser » remplace le prix (après accord)');
    await p.evaluate(() => { S.d.inventaire.find(b => b.objet === 'Canapé').facture = 'https://mail.google.com/x'; fermer(); });
    await ouvrirBien(p, 'Canapé'); p._rep = false; await p.click('[data-act="facture"]'); await p.waitForTimeout(300);
    ok(!(await p.evaluate(() => S.facPour)), 'facture existante : « Remplacer ? » refusé = rien ne se passe');
    await ctx.close(); }
  { // 4. hors connexion : gardée, appli fermée/rouverte, envoyée UNE fois ; FAIT jamais bloqué par une facture lente
    const fs2 = { serveur: { version: '2.1', factures: true }, reponse: repFacture };
    const { ctx, p, j } = await page0(b, fs2); await ouvrirBien(p, 'Lave-linge'); fs2.panne = true;
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="facture"]')]); await ch.setFiles(pdf); await p.waitForTimeout(800);
    ok((await p.evaluate(async () => (await facTous()).length)) === 1, 'hors connexion : facture gardée dans le téléphone');
    ok(/en attente/.test(await p.textContent('#sheetIn')), 'fiche : « Facture en attente d\'envoi »');
    await p.reload(); await p.waitForTimeout(800);
    ok((await p.evaluate(async () => (await facTous()).length)) === 1, 'appli rouverte : facture toujours là');
    fs2.panne = false; fs2.lent = 0; const lent = { n: 0 };
    fs2.reponse = bb => { if (bb.action === 'facture') { lent.n++; return null; } return null; };
    // facture lente (25 s) pendant qu'on note un FAIT
    await ctx.unroute('https://script.google.com/**'); const j2 = await installer(ctx, Object.assign(fs2, { reponse: repFacture }));
    await ctx.route('https://script.google.com/**', async r => { const bb = JSON.parse(r.request().postData() || '{}'); if (bb.action === 'facture') { await new Promise(z => setTimeout(z, 25000)); } return r.fallback(); });
    await p.evaluate(() => { pomperFactures(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { fermer(); ouvrirFait('Joints douche'); }); await p.waitForTimeout(300); await p.evaluate(() => validerFait()); await p.waitForTimeout(2500);
    ok(j2.some(x => x.action === 'fait'), 'un FAIT part pendant qu\'une facture lente est en route (files séparées)');
    await p.waitForFunction(async () => (await facTous()).length === 0, null, { timeout: 60000 });
    const fac = j.concat(j2).filter(x => x.action === 'facture'), uids = new Set(fac.map(x => x.uid));
    ok(uids.size === 1, `facture : même identifiant à chaque essai (${fac.length} essai(s), ${uids.size} identifiant)`);
    await ctx.close(); }
  { // 5. PDF trop lourd : refusé tout de suite, rien gardé ; bouton retour ferme la fiche
    const fs2 = { serveur: { version: '2.1', factures: true }, reponse: repFacture };
    const { ctx, p, j } = await page0(b, fs2); await ouvrirBien(p, 'Lave-linge');
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="facture"]')]); await ch.setFiles(gros); await p.waitForTimeout(800);
    ok(/trop lourd/.test(await p.textContent('#toastT')) && (await p.evaluate(async () => (await facTous()).length)) === 0 && !j.some(x => x.action === 'facture'), 'PDF de plus de 4 Mo : message clair, rien gardé ni envoyé');
    await p.evaluate(() => history.back()); await p.waitForTimeout(300);
    ok(!(await p.$eval('#sheet', e => e.classList.contains('on'))), 'bouton retour : ferme la fiche');
    await p.evaluate(() => { S.tab = 'inventaire'; rendre(); }); await p.click('[data-act="ifiltre"][data-f="facture"]');
    ok(/Lave-linge/.test(await p.textContent('#ilist')), 'filtre « 📄 Sans facture »');
    await ctx.close(); }
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Factures (appli) : tout est vert'); process.exit(ko ? 1 : 0);
})();
