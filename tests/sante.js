// Test de la page « Santé du carnet » (1.10) : voyant, versions, dernier contact, saisies en attente, test de connexion.
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390, 412]) for (const sombre of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, colorScheme: sombre ? 'dark' : 'light' });
    const fs = { theme: sombre ? 'nuit' : 'chantier' }; await installer(ctx, fs);
    await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(800);
    if (sombre) await p.evaluate(() => appliquerTheme('nuit'));
    await p.click('[data-act="gear"]'); await p.waitForSelector('[data-act="sante"]');
    ok(await p.$eval('[data-act="sante"] .voyant', e => e.className.includes('v-vert')), `${w}px : voyant vert dans Réglages après un échange réussi`);
    await p.click('[data-act="sante"]'); await p.waitForSelector('.sante'); await p.waitForTimeout(300);
    const t = await p.textContent('#sheetIn');
    ok(/Tout va bien/.test(t) && /Script\s*2\.0/.test(t) && /Dernier contact réussi/.test(t), `${w}px : page Santé (vert, script 2.0, dernier contact)`);
    await p.click('[data-act="sante-test"]'); await p.waitForSelector('#santeTest .note');
    ok(/Le script répond/.test(await p.textContent('#santeTest')), `${w}px : « Tester la connexion » répond`);
    const deb = await p.evaluate(() => [...document.querySelectorAll('#sheetIn *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.children.length === 0).length);
    ok(deb === 0, `${w}px : rien ne déborde`);
    await p.screenshot({ path: `${OUT}/sante-${w}${sombre ? '-sombre' : ''}.png` });
    // hors connexion : une saisie en attente → orange, test → message « pas de réseau »
    await ctx.setOffline(true); fs.panne = true;
    await p.evaluate(() => { fermer(); enfiler({ op: 'call', action: 'jeu-save', payload: { jeu: jeu() } }); enfiler({ op: 'call', action: 'contact-save', after: 'contact', id: 'cx', payload: { nom: 'x' } }); });
    await p.waitForTimeout(300); await p.evaluate(() => ouvrirSante()); await p.waitForSelector('.sante');
    ok(await p.$eval('.sante', e => e.className.includes('v-orange')), `${w}px : hors connexion avec saisies en attente → orange`);
    await p.click('[data-act="sante-test"]'); await p.waitForSelector('#santeTest .note', { timeout: 35000 });
    ok(/Pas de réseau|Pas de réponse/.test(await p.textContent('#santeTest')), `${w}px : test hors connexion → message clair`);
    ok((await p.evaluate(() => S.queue.length)) >= 1, `${w}px : la saisie en attente n'est pas perdue`);
    if (w === 390) await p.screenshot({ path: `${OUT}/sante-${w}-hors-connexion${sombre ? '-sombre' : ''}.png` });
    // plus de 3 jours en attente → rouge
    await p.evaluate(() => { S.queue.forEach(o => o.t = Date.now() - 4 * 864e5); ouvrirSante(); });
    ok(await p.$eval('.sante', e => e.className.includes('v-rouge')), `${w}px : saisie en attente depuis 4 jours → rouge`);
    ok(errs.length === 0, `${w}px : aucune erreur JavaScript ${errs.join(' | ')}`);
    // bouton retour : ferme la page Santé
    await p.evaluate(() => history.back()); await p.waitForTimeout(400);
    ok(!(await p.$eval('#sheet', e => e.classList.contains('on'))), `${w}px : bouton retour ferme la page Santé`);
    await ctx.close();
  }
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Santé : tout est vert'); process.exit(ko ? 1 : 0);
})();
