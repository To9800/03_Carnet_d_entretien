// 1.12 : « Ce mois-ci : N tâches · environ X » sur l'accueil ; facture reçue par mail → créer le bien (faux serveur seulement).
const { chromium } = require('playwright'); const { installer, donnees } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const serveur = { version: '2.2', notes: true, zones: true, plafondModifiable: true, jeuxAjout: true, facturesMail: true, sinistre: true };
const FM = [{ id: 'm9-0', sujet: 'Facture Magasin B', de: 'Magasin B', date: '2026-12-02', nom: 'f.pdf', fichier: 'https://drive.google.com/file/d/abc/view', lu: { prix: 349, date: '2026-12-01', magasin: 'Magasin B' } }];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const env = {}, journal = await installer(ctx, { serveur, reponse: q => {
    if (q.action === 'data') { const d = donnees({ serveur }); d.facturesMail = env.lie ? [] : FM.slice(); return { ok: true, data: d }; }
    if (q.action === 'inv-save') return { ok: true, row: 7, bien: Object.assign({}, q.bien, { row: 7 }) };
    if (q.action === 'facmail-lier') { env.lie = true; return { ok: true, row: q.row, facture: FM[0].fichier, factureLabel: '📄 Facture' }; }
    return null; } });
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('.mreste'); await p.waitForTimeout(500);
  const t = await p.textContent('.mreste'); const r = await p.evaluate(() => resteMois());
  ok(/Ce mois-ci/.test(t) && r.n >= 1 && (r.min ? /environ/.test(t) : true), 'accueil : « ' + t.trim() + ' »');
  ok(r.min >= 10, 'durée estimée d\'après les passages notés (' + r.min + ' min)');
  await p.screenshot({ path: OUT + '/accueil-112-390.png' });
  await p.evaluate(() => { S.tab = 'inventaire'; rendre(); }); await p.click('[data-act="facmail"]'); await p.click('[data-act="fm-choisir"]');
  await p.click('[data-act="fm-creer"]'); await p.waitForSelector('#b-objet');
  ok((await p.inputValue('#b-magasin').catch(() => '')) === 'Magasin B' || await p.evaluate(() => S.form.v.magasin === 'Magasin B'), 'fiche neuve préremplie (magasin)');
  ok(await p.evaluate(() => +S.form.v.prix === 349 && S.form.v.date === '2026-12-01'), 'fiche neuve préremplie (prix, date)');
  await p.fill('#b-objet', 'Aspirateur'); await p.screenshot({ path: OUT + '/creer-bien-112-390.png' });
  await p.click('[data-act="b-save"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  const acts = journal.filter(q => /inv-save|facmail-lier/.test(q.action)).map(q => q.action);
  const li = journal.find(q => q.action === 'facmail-lier');
  ok(acts.join(',') === 'inv-save,facmail-lier' && li.row === 7 && li.attendu && li.attendu.objet === 'Aspirateur' && li.id === 'm9-0', 'envois dans l\'ordre : création du bien puis facture rangée sur sa ligne (7)');
  ok(await p.evaluate(() => !!(S.d.inventaire.find(x => x.objet === 'Aspirateur') || {}).facture && !S.d.facturesMail.length), 'le bien a sa facture, la liste est vide');
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Nouveautés 1.12 : tout est vert'); process.exit(ko ? 1 : 0);
})();
