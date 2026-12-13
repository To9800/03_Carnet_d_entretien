// 1.14 : bilan de l'année (calculé sur le téléphone ; faux serveur seulement).
const { chromium } = require('playwright'); const { installer, donnees } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const serveur = { version: '2.3' };
  await installer(ctx, { serveur, reponse: q => {
    if (q.action !== 'data') return null;
    const d = donnees({ serveur }), an = new Date().getFullYear();
    d.historique = []; let r = 5;
    [['01-10', 'Hotte · filtre', 20], ['03-12', 'Hotte · filtre', 15], ['05-11', 'Hotte · filtre', 25], ['07-20', 'Hotte · filtre', 0], ['04-02', 'VMC bouches', 180], ['09-15', 'Joints douche', 30], ['11-02', 'VMC bouches', 20]]
      .forEach(([md, el, du]) => d.historique.push({ row: r++, date: an + '-' + md, element: el, zone: el === 'Hotte · filtre' ? 'Cuisine' : el === 'VMC bouches' ? 'Séjour' : 'Salle de bain', duree: du || '' }));
    return { ok: true, data: d }; } });
  await ctx.addInitScript(() => { localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForFunction(() => S.d && S.d.historique.length === 7); await p.waitForTimeout(300);
  const B = await p.evaluate(() => bilanAnnee(String(new Date().getFullYear())));
  ok(B.n === 7 && B.min === 290 && B.taches === 3, `chiffres : ${B.n} passages, ${B.min} min, ${B.taches} tâches`);
  ok(B.tache[0] === 'Hotte · filtre' && B.tache[1] === 4 && B.zone[0] === 'Cuisine', 'tâche championne et pièce la plus soignée');
  ok(B.long.element === 'VMC bouches' && +B.long.duree === 180, 'plus long chantier : 3 h');
  ok(B.parMois.reduce((a, c) => a + c, 0) === 7 && B.parMois[0] === 1 && B.parMois[1] === 0, 'passages par mois');
  ok(B.heure !== null && B.heure >= 0 && B.heure <= 100, 'à l\'heure : ' + B.heure + ' % sur ' + B.nbHeure);
  await p.evaluate(() => ouvrirBilan()); await p.waitForSelector('.bil-hero');
  ok(/7/.test(await p.textContent('.bil-hero')) && (await p.$$('.bil-bars > div')).length === 12, 'écran : grand chiffre et 12 barres');
  await p.waitForTimeout(400); await p.screenshot({ path: OUT + '/bilan-114-390.png', fullPage: false });
  await p.evaluate(() => { document.querySelector('#sheet').scrollTop = 9999; }); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/bilan-114-bas-390.png' });
  await p.evaluate(() => { navigator.share = async x => { window.__partage = x.text; }; }); await p.click('[data-act="bilan-partager"]'); await p.waitForTimeout(200);
  ok(/Mon bilan/.test(await p.evaluate(() => window.__partage || '')) && /7 passages/.test(await p.evaluate(() => window.__partage)), 'partager : texte prêt');
  await p.evaluate(() => { fermer(); ouvrirTrophees(); }); ok(!!(await p.$('[data-act="bilan"]')), 'Trophées : bouton « Bilan »');
  await p.evaluate(() => ouvrirBilan('1999')); ok(/Aucun passage/.test(await p.textContent('#sheet')), 'année vide : message simple');
  for (const th of ['nuit']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; ouvrirBilan(); }, th); await p.waitForTimeout(400); await p.screenshot({ path: OUT + '/bilan-114-' + th + '.png' }); }
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Nouveautés 1.14 : tout est vert'); process.exit(ko ? 1 : 0);
})();
