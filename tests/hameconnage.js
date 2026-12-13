// Faille « hameçonnage par lien #s= » (agent sécurité) : sur un téléphone SANS clé, un lien vers un carnet inconnu doit
// demander « Ouvrir ce carnet ? » et aucune clé ne doit partir vers le faux script ; le lien de SON carnet s'ouvre direct.
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const PIRATE = 'AKfycbPIRATEPIRATEPIRATEPIRATEPIRATE_0123456789';
(async () => {
  const b = await chromium.launch();
  { const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const j = await installer(ctx); const p = await ctx.newPage();
    await p.goto(BASE + '#s=' + PIRATE); await p.waitForTimeout(1200);
    const t = await p.evaluate(() => document.body.innerText);
    ok(/Ouvrir ce carnet/i.test(t), 'lien inconnu sans clé : « Ouvrir ce carnet ? » demandé');
    ok(await p.evaluate(() => !URL_CARNET.includes('PIRATE')), 'le carnet ouvert reste celui de Théo tant qu\'on n\'a pas dit oui');
    await p.screenshot({ path: OUT + '/hameconnage-apres.png' });
    if (await p.$('#kin')) { await p.fill('#kin', 'cle-test').catch(() => {}); await p.click('#kgo').catch(() => {}); await p.waitForTimeout(800); }
    ok(!j.some(x => x._url.includes('PIRATE')), 'aucune requête (ni clé) partie vers le faux carnet');
    await ctx.close(); }
  { const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); await installer(ctx); const p = await ctx.newPage();
    const id = await (async () => { await p.goto(BASE); return p.evaluate(() => idDe(API_URL)); })();
    await p.goto(BASE + '#s=' + id); await p.reload(); await p.waitForTimeout(800);
    ok(!/Ouvrir ce carnet/i.test(await p.evaluate(() => document.body.innerText)) && await p.$('#kin'), 'lien de SON carnet (1er lancement) : écran de clé direct, sans question');
    await ctx.close(); }
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Hameçonnage : tout est vert'); process.exit(ko ? 1 : 0);
})();
