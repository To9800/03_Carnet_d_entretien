// 1.17 : badges et filtre « Ni facture ni garantie », notice d'un bien, garanties reçues par mail (faux serveur seulement).
const { chromium } = require('playwright'); const { installer, donnees } = require('./faux-serveur');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const pdf = path.join(OUT, 'notice-test.pdf'); fs.writeFileSync(pdf, '%PDF-1.4\n% notice inventée\n');
const S25 = { version: '2.5', factures: true, doc2: true, notice: true, facturesMail: true, garantiesMail: true };
const page0 = async (b, fs2) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 } }); const j = await installer(ctx, fs2);
  await ctx.addInitScript(() => { localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(700); return { ctx, p, j, errs };
};
const ouvrir = (p, o) => p.evaluate(o => { S.tab = 'inventaire'; rendre(); ouvrirBien(S.d.inventaire.find(b => b.objet === o).id); }, o);
(async () => {
  const b = await chromium.launch();
  { const { ctx, p } = await page0(b, { serveur: { version: '2.4', factures: true, doc2: true } }); await ouvrir(p, 'Lave-linge');
    ok(!(await p.$('[data-act="notice"]')), 'script 2.4 : bouton « Notice » caché'); await ctx.close(); }
  const lave = {};   // ce que le faux fichier a reçu pour le Lave-linge (relu à chaque actualisation)
  const rep = q => {
    if (q.action === 'data') { const d = donnees({ serveur: S25 }); Object.assign(d.inventaire[1], lave); d.inventaire[0].doc2 = 'https://drive.google.com/file/d/G0/view'; d.inventaire[0].doc2Label = '📜 Garantie';
      d.facturesMail = [{ id: 'm1', sujet: 'Votre certificat de garantie', de: 'Magasin', date: '2026-12-10', fichier: 'https://drive.google.com/file/d/M1/view', genre: 'garantie' },
        { id: 'm2', sujet: 'Votre facture', de: 'Magasin', date: '2026-12-11', fichier: 'https://drive.google.com/file/d/M2/view', genre: 'garantie' }]; return { ok: true, data: d }; }
    if (q.action === 'facture' && q.doc === 3) Object.assign(lave, { notice: 'https://drive.google.com/file/d/N1/view', noticeLabel: '📘 Notice' });
    if (q.action === 'notice-lien') Object.assign(lave, { notice: q.url, noticeLabel: '📘 Notice' });
    if (q.action === 'facture' && q.doc === 3) return { ok: true, doc: 3, notice: 'https://drive.google.com/file/d/N1/view', noticeLabel: '📘 Notice', remplacee: true, lecture: null };
    if (q.action === 'notice-lien') return { ok: true, row: q.row, notice: q.url, noticeLabel: '📘 Notice', remplacee: true };
    if (q.action === 'facmail-lier') { if (q.doc === 2) Object.assign(lave, { doc2: 'https://drive.google.com/file/d/M1/view', doc2Label: '📜 Garantie' }); else Object.assign(lave, { facture: 'https://drive.google.com/file/d/M2/view', factureLabel: '📄 Facture' }); }
    if (q.action === 'facmail-lier') return q.doc === 2 ? { ok: true, row: q.row, doc: 2, doc2: 'https://drive.google.com/file/d/M1/view', doc2Label: '📜 Garantie' } : { ok: true, row: q.row, facture: 'https://drive.google.com/file/d/M2/view', factureLabel: '📄 Facture' };
    return null; };
  const { ctx, p, j, errs } = await page0(b, { serveur: S25, reponse: rep });
  // 1. liste : badge et filtre
  await p.evaluate(() => { S.tab = 'inventaire'; rendre(); });
  ok(/📜 garantie/.test(await p.textContent('#ilist')), 'liste : badge « 📜 garantie » sur le Canapé');
  await p.click('[data-act="ifiltre"][data-f="papiers"]'); await p.waitForTimeout(200);
  const L = await p.$$eval('#ilist .ttl', e => e.map(x => x.textContent));
  ok(L.length === 1 && L[0] === 'Lave-linge', 'filtre « Ni facture ni garantie » : seulement le Lave-linge');
  await p.screenshot({ path: OUT + '/liste-117-390.png' });
  // 2. notice : recherche, lien invalide, lien valide
  await ouvrir(p, 'Lave-linge'); await p.click('[data-act="notice"]'); await p.waitForSelector('#n-url');
  const href = await p.getAttribute('a[href*="google.com/search"]', 'href');
  ok(/notice%20Lave-linge%20Marque%20pdf/.test(href), 'recherche toute prête : « notice Lave-linge Marque pdf »');
  await p.screenshot({ path: OUT + '/notice-117-390.png' });
  await p.fill('#n-url', 'javascript:alert(1)'); await p.click('[data-act="notice-lien"]'); await p.waitForTimeout(300);
  ok(!j.some(x => x.action === 'notice-lien') && await p.evaluate(() => !S.d.inventaire.find(b => b.objet === 'Lave-linge').notice), 'lien invalide : refusé, rien envoyé');
  await p.fill('#n-url', 'https://exemple.invalid/notice.pdf'); await p.click('[data-act="notice-lien"]');
  for (let i = 0; i < 50 && !j.some(x => x.action === 'notice-lien'); i++) await p.waitForTimeout(100);
  const nl = j.filter(x => x.action === 'notice-lien');
  ok(nl.length === 1 && nl[0].url === 'https://exemple.invalid/notice.pdf' && nl[0].row === 6 && nl[0].attendu.objet === 'Lave-linge' && nl[0].remplacer === false, 'lien : un envoi « notice-lien », bonne ligne');
  await p.waitForTimeout(300);
  ok(/📘 Notice/.test(await p.textContent('#sheet')) && !!(await p.$('a[href="https://exemple.invalid/notice.pdf"]')), 'fiche : lien de la notice affiché');
  // 3. notice en PDF (remplace le lien, avec confirmation)
  await p.click('[data-act="notice"]'); await p.waitForSelector('[data-act="notice-pdf"]');
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="notice-pdf"]')]); await ch.setFiles(pdf);
  await p.waitForFunction(() => /N1/.test(S.d.inventaire.find(b => b.objet === 'Lave-linge').notice || ''), null, { timeout: 15000 });
  const env = j.filter(x => x.action === 'facture');
  ok(env.length === 1 && env[0].doc === 3 && env[0].remplacer === true && !env[0].genre, 'PDF : un envoi « facture » doc 3, remplacement confirmé');
  ok(await p.evaluate(() => { const b = S.d.inventaire.find(b => b.objet === 'Lave-linge'); return !b.facture && !b.doc2 && !S.facDocs.size; }), 'facture et 2e document intacts, plus rien en attente');
  await p.evaluate(() => { S.tab = 'inventaire'; S.iFiltre = ''; rendre(); }); ok(/📘 notice/.test(await p.textContent('#ilist')), 'liste : badge « 📘 notice »');
  // 4. garanties par mail
  await p.evaluate(() => { fermer(); ouvrirFacMail(); });
  const t = await p.textContent('#sheet'); ok(/Factures et garanties/.test(t) && /garantie-carnet/.test(t), 'écran mails : titre et libellé « garantie-carnet »');
  await p.click('[data-act="fm-choisir"][data-id="m1"]'); await p.waitForTimeout(200);
  ok(await p.$eval('[data-act="fm-genre"][data-g="garantie"]', e => e.classList.contains('on')), 'garantie devinée par le script : « 📜 Garantie » choisie');
  await p.click('#fm-biens [data-act="fm-lier"]:nth-child(2)'); await p.waitForTimeout(600);
  const l1 = j.filter(x => x.action === 'facmail-lier');
  ok(l1.length === 1 && l1[0].doc === 2 && l1[0].id === 'm1', 'rangée comme garantie : doc 2 envoyé');
  ok(await p.evaluate(() => S.d.inventaire.find(b => b.objet === 'Lave-linge').doc2Label === '📜 Garantie'), 'le bien reçoit sa garantie (2e document)');
  await p.click('[data-act="fm-choisir"][data-id="m2"]'); await p.waitForTimeout(200);
  await p.click('[data-act="fm-genre"][data-g="facture"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + '/facmail-117-390.png' });
  await p.click('#fm-biens [data-act="fm-lier"]:nth-child(2)'); await p.waitForTimeout(600);
  const l2 = j.filter(x => x.action === 'facmail-lier');
  ok(l2.length === 2 && l2[1].doc === 1 && l2[1].id === 'm2', 'changée en « Facture » : doc 1 envoyé');
  ok(await p.evaluate(() => /M2/.test(S.d.inventaire.find(b => b.objet === 'Lave-linge').facture)), 'le bien reçoit sa facture');
  // 5. (relecture carnet-code) lien de notice collé sur un bien neuf, hors connexion : l'envoi porte la ligne ET le nom attendu
  await p.evaluate(() => { fermer(); S.tab = 'inventaire'; rendre(); });
  await ctx.setOffline(true);
  await p.evaluate(() => { const b = { id: 'neuf1', piece: 'Cuisine', categorie: 'Électroménager', objet: 'Four neuf', marque: '', pending: true }; S.d.inventaire.push(b);
    enfiler({ op: 'call', action: 'inv-save', payload: { bien: { objet: 'Four neuf', piece: 'Cuisine', categorie: 'Électroménager' } }, after: 'bien', id: 'neuf1' }); ouvrirBien('neuf1'); });
  await p.click('[data-act="notice"]'); await p.fill('#n-url', 'https://exemple.invalid/four.pdf'); await p.click('[data-act="notice-lien"]');
  await ctx.setOffline(false); await p.evaluate(() => pomper());
  for (let i = 0; i < 80 && !j.some(x => x.action === 'notice-lien' && /four/.test(x.url)); i++) await p.waitForTimeout(100);
  const nn = j.filter(x => x.action === 'notice-lien' && /four/.test(x.url));
  ok(nn.length === 1 && nn[0].row && nn[0].attendu && nn[0].attendu.objet === 'Four neuf', 'bien neuf : la notice part après le bien, avec sa ligne et son nom ' + JSON.stringify(nn[0] && { row: nn[0].row, attendu: nn[0].attendu }));
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); console.log(ko ? ko + ' échec(s)' : 'TOUT OK'); process.exit(ko ? 1 : 0);
})();
