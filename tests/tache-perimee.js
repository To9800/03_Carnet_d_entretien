const { chromium } = require('playwright'); const { installer, donnees } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/';
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  const auj = donnees().aujourdhui;
  // faux serveur : l'historique contient le passage du jour, mais la tâche « Hotte · filtre » est restée périmée (retard)
  await installer(ctx, { reponse: bq => bq.action === 'data' ? { ok: true, data: Object.assign(donnees(), { historique: donnees().historique.concat([{ row: 7, date: auj, element: 'Hotte · filtre', zone: 'Cuisine', duree: 5 }]) }) } : null });
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(800);
  const t = await p.evaluate(() => { const x = S.d.entretien.find(y => y.element === 'Hotte · filtre'); return { etat: x.etat, dernier: x.dernier }; });
  ok(t.dernier === auj && t.etat !== 'EN RETARD', 'tâche périmée dans le fichier : recalculée d\'après l\'historique (' + t.dernier + ', ' + t.etat + ')');
  const autre = await p.evaluate(() => S.d.entretien.find(y => y.element === 'Joints douche').etat);
  ok(autre === 'BIENTÔT', 'une tâche sans passage récent reste telle que le fichier la donne');
  ok(!errs.length, 'aucune erreur JavaScript ' + errs.join(' | '));
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Tâche périmée : tout est vert'); process.exit(ko ? 1 : 0);
})();
