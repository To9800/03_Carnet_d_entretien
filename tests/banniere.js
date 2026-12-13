// 1.10 : bannière rouge « Le carnet a un souci » sur l'accueil
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0, S_; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } }); const fs = {}; await installer(ctx, fs);
    await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(800);
    ok(!(await p.$('#main .sante')), `${w}px : tout va bien → pas de bannière`);
    await p.evaluate(() => { localStorage.removeItem('carnet.contactOk'); Object.keys(localStorage).filter(k => /contactOk/.test(k)).forEach(k => localStorage.removeItem(k)); rendre(true); });
    ok(!(await p.$('#main .sante')), `${w}px : jamais de contact (1er lancement) → pas de bannière`);
    fs.panne = true; await p.evaluate(() => { noterContact(true); S.queue.push({ op: 'call', action: 'contact-save', id: 'x', uid: 'u1', t: Date.now() - 5 * 864e5, payload: {} }); rendre(true); });
    ok(await p.$('#main .sante.v-rouge'), `${w}px : saisie bloquée depuis 5 jours → bannière rouge`);
    await p.screenshot({ path: `${OUT}/banniere-${w}.png` });
    await p.evaluate(() => { S.tab = 'entretien'; rendre(); });
    ok(await p.$('#main .sante.v-rouge'), `${w}px : bannière aussi sur l'onglet Entretien`);
    await p.evaluate(() => { S.queue = []; sauver(); S.tab = 'bord'; rendre(); });
    await p.evaluate(() => { localStorage.setItem(LS.n('contactOk'), JSON.stringify(Date.now() - 20 * 864e5)); rendre(true); });
    ok(!(await p.$('#main .sante')), `${w}px : appli pas ouverte depuis 20 jours → pas de bannière (orange dans Santé)`);
    await p.evaluate(() => { noterContact(true); LS.set('refus', [{ t: Date.now(), quoi: libelleOp({ op: 'call', action: 'inv-save', payload: { objet: 'Canapé' } }), pourquoi: 'ligne changée' }]); rendre(true); });
    ok(await p.$('#main .sante.v-rouge'), `${w}px : saisie refusée → bannière`);
    await p.evaluate(() => ouvrirSante()); await p.waitForSelector('[data-act="sante-vu"]');
    ok(/Fiche du bien « Canapé »/.test(await p.textContent('#sheetIn')), `${w}px : refus au nom lisible`);
    await p.click('[data-act="sante-vu"]'); await p.waitForTimeout(300);
    ok(!(await p.$('#main .sante')), `${w}px : « J'ai vu » éteint la bannière`);
    await p.evaluate(() => fermer());
    S_ = await p.evaluate(() => { S.queue.push({ op: 'call', action: 'contact-save', id: 'x', uid: 'u2', t: Date.now() - 5 * 864e5, payload: {} }); rendre(true); return 1; });
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#main .sante', { timeout: 5000 }).catch(() => p.evaluate(() => document.querySelector('#main .sante').click())); await p.waitForSelector('#sheetIn .sante');
    ok(/Quelque chose coince/.test(await p.textContent('#sheetIn')), `${w}px : toucher la bannière ouvre la page Santé`);
    ok(errs.length === 0, `${w}px : aucune erreur JavaScript ${errs.join(' | ')}`);
    await ctx.close();
  }
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Bannière : tout est vert'); process.exit(ko ? 1 : 0);
})();
