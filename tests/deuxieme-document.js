// 1.16 : 2e document d'un bien (garantie ou 2e facture), faux serveur seulement.
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const pdf = path.join(OUT, 'garantie-test.pdf'); fs.writeFileSync(pdf, '%PDF-1.4\n% garantie inventée\n');
const page0 = async (b, fs2) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 } }); const j = await installer(ctx, fs2);
  await ctx.addInitScript(() => { localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(700); return { ctx, p, j, errs };
};
const ouvrir = (p, o) => p.evaluate(o => { S.tab = 'inventaire'; rendre(); ouvrirBien(S.d.inventaire.find(b => b.objet === o).id); }, o);
(async () => {
  const b = await chromium.launch();
  { const { ctx, p } = await page0(b, { serveur: { version: '2.3', factures: true } }); await ouvrir(p, 'Lave-linge');
    ok(!!(await p.$('[data-act="facture"]')) && !(await p.$('[data-act="doc2"]')), 'script 2.3 : facture oui, 2e document caché'); await ctx.close(); }
  let n = 0;
  const rep = q => q.action === 'facture' ? (n++, q.doc === 2 ? { ok: true, doc: 2, doc2: 'https://drive.google.com/file/d/DOC2/view', doc2Label: q.genre === 'garantie' ? '📜 Garantie' : '📄 Facture 2', remplacee: true, lecture: null } : { ok: true, facture: 'https://drive.google.com/file/d/F1/view', factureLabel: '📄 Facture', remplacee: true, lecture: null }) : null;
  const { ctx, p, j, errs } = await page0(b, { serveur: { version: '2.4', factures: true, doc2: true }, reponse: rep });
  await ouvrir(p, 'Lave-linge');
  await p.evaluate(() => { rafraichir = async () => {}; });   // 1.18 : le faux serveur ne garde rien : une relecture effacerait le document rangé (test instable)
  ok((await p.$$('[data-act="doc2"]')).length === 1 && !!(await p.$('[data-act="doc2"][data-g="garantie"]')), 'script 2.4, bien sans facture : seulement « Ajouter la garantie » (1.17)');
  await p.screenshot({ path: OUT + '/doc2-avant-390.png' });
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="doc2"][data-g="garantie"]')]); await ch.setFiles(pdf);
  await p.waitForFunction(() => S.d.inventaire.find(b => b.objet === 'Lave-linge').doc2, null, { timeout: 15000 });
  const env = j.filter(x => x.action === 'facture');
  ok(env.length === 1 && env[0].doc === 2 && env[0].genre === 'garantie' && env[0].attendu.objet === 'Lave-linge' && env[0].remplacer === false, 'un seul envoi, doc 2, genre garantie, bonne ligne');
  const B = await p.evaluate(() => S.d.inventaire.find(b => b.objet === 'Lave-linge'));
  ok(B.doc2Label === '📜 Garantie' && !B.facture, 'lien rangé sur le bien, la facture reste vide');
  await p.waitForTimeout(300); const txt = await p.textContent('#sheet');
  ok(/📜 Garantie/.test(txt) && !!(await p.$('[data-act="doc2"][data-g="garantie"]')) && /Remplacer/.test(txt), 'fiche : lien « 📜 Garantie » et « Remplacer » sur la même ligne');
  ok(await p.evaluate(() => !S.facAttente.size && !S.facDocs.size), 'plus rien en attente');
  await p.screenshot({ path: OUT + '/doc2-apres-390.png' });
  // facture puis 2e facture à la suite : chacun son envoi, sans doublon
  const [c2] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="facture"]')]); await c2.setFiles(pdf); await p.waitForTimeout(300);
  const [c3] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="doc2"]')]); await c3.setFiles(pdf);
  for (let i = 0; i < 100 && j.filter(x => x.action === 'facture').length < 3; i++) await p.waitForTimeout(200);
  await p.waitForFunction(() => !S.facDocs.size, null, { timeout: 20000 }); await p.waitForTimeout(500);
  const vus = new Set(), e2 = j.filter(x => x.action === 'facture').slice(1).filter(x => !x.uid || (!vus.has(x.uid) && vus.add(x.uid)));   // 1.18 : un renvoi du même envoi (même uid, machine lente) n'est pas un doublon
  ok(e2.length === 2 && e2.filter(x => x.doc === 2 && x.genre === 'garantie' && x.remplacer === true).length === 1 && e2.filter(x => !x.doc).length === 1, 'facture + nouvelle garantie : 2 envois, un par document, sans doublon');
  ok(await p.evaluate(() => { S.facAttente.add('X'); S.facDocs.add('X#1'); S.facDocs.add('X#2'); facFini('X', 2); const a = S.facAttente.has('X') && facEnAttente('X', 1) && !facEnAttente('X', 2); facFini('X', 1); return a && !S.facAttente.has('X'); }), 'suivi par document : le bien reste « en attente » tant qu\'un de ses documents attend');
  // un 2e document resté dans le téléphone n'est pas envoyé à un script 2.3 (il attendrait sa mise à jour)
  await p.evaluate(async () => { S.d.serveur.doc2 = false; S.d.serveur.version = '2.3'; await facMettre({ uid: 'u-vieux', t: Date.now(), id: S.d.inventaire[0].id, row: S.d.inventaire[0].row, objet: S.d.inventaire[0].objet, type: 'application/pdf', data: 'data:application/pdf;base64,JVBERg==', remplacer: false, doc: 2, genre: 'garantie' }); await pomperFactures(); });
  await p.waitForTimeout(800);
  ok(j.filter(x => x.action === 'facture').length === 3 && await p.evaluate(() => S.facDocs.size === 1), 'script 2.3 : le 2e document attend dans le téléphone, rien n\'est envoyé');
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); console.log(ko ? ko + ' échec(s)' : 'TOUT OK'); process.exit(ko ? 1 : 0);
})();
