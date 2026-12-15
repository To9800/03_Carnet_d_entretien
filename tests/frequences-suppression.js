// 1.13 : fréquences en semaines et libres, toute tâche supprimable, recherche de tâches, filtres qui passent à la ligne,
// mails coupables (faux serveur seulement).
const { chromium } = require('playwright'); const { installer, donnees } = require('./faux-serveur');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const lancer = async (serveur) => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let row = 20;
  const journal = await installer(ctx, { serveur, reponse: q => {
    if (q.action === 'data') { const d = donnees({ serveur }); ['Four', 'Lave-linge · filtre', 'Frigo joint', 'Radiateurs'].forEach((e, i) => d.entretien.push({ row: 10 + i, zone: i % 2 ? 'Cuisine' : 'Buanderie', element: e, intervention: i === 3 ? 'Purger avec la clé' : 'Nettoyer', freq: 6, freqTxt: '6 mois', dernier: '', prochain: '', jours: null, etat: 'À PLANIFIER', outils: '' })); return { ok: true, data: d }; }
    if (q.action === 'tache-save') { row++; return { ok: true, row, tache: Object.assign({}, q.tache, { row, freqTxt: 'x' }) }; }
    if (q.action === 'mails-reglage') { serveur.mailsCoupes = !q.actif; return { ok: true, mailsCoupes: !q.actif }; }   // comme le vrai script : il retient
    if (q.action === 'tache-del' || q.action === 'tache-maj') return { ok: true, row: q.row };
    return null; } });
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForFunction(() => S.d && S.d.entretien.length > 5); await p.waitForTimeout(300);
  return { b, p, journal, errs };
};
(async () => {
  // ---- script 2.3 ----
  let { b, p, journal, errs } = await lancer({ version: '2.3', ajouts: true, notes: true, zones: true, semaines: true, supprTout: true, mailsReglable: true });
  ok(await p.evaluate(() => freqTxt(-1) === 'Chaque semaine' && freqTxt(-2) === 'Toutes les 2 semaines' && plusFreq('2026-12-13', -2) === '2026-12-27' && plusFreq('2026-12-13', 3) === '2027-03-13'), 'calcul : 1 semaine, 2 semaines, mois inchangés');
  await p.evaluate(() => { S.tab = 'entretien'; rendre(); });
  const chips = await p.evaluate(() => { const c = [...document.querySelectorAll('.chips')].find(c => c.querySelector('[data-act="fzone"]')); return { wrap: getComputedStyle(c).flexWrap, large: c.scrollWidth <= c.clientWidth + 1 }; });
  ok(chips.wrap === 'wrap' && chips.large, 'filtres de zone : passent à la ligne, rien de caché sur le côté');
  await p.fill('#tq', 'purger'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelectorAll('#tlist .item').length === 1 && /Radiateurs/.test(document.querySelector('#tlist').textContent) && document.activeElement.id === 'tq'), 'recherche « purger » : 1 tâche (Radiateurs), le clavier reste dans le champ');
  await p.fill('#tq', 'zzz'); ok(/Aucune tâche ne correspond/.test(await p.textContent('#tlist')), 'recherche sans résultat : message clair');
  await p.screenshot({ path: OUT + '/recherche-113-390.png' });
  await p.fill('#tq', ''); await p.waitForTimeout(100);
  // ajout chaque semaine, puis « Autre… » 3 semaines
  await p.evaluate(() => ouvrirTacheNew()); await p.waitForSelector('#t-element');
  ok(await p.isVisible('[data-act="t-freq"][data-v="-1"]') && await p.isVisible('[data-act="t-freq"][data-v="-2"]'), 'formulaire : puces 1 semaine et 2 semaines');
  await p.click('[data-act="t-zone"] >> nth=0'); await p.fill('#t-element', 'Éponge évier'); await p.click('[data-act="t-freq"][data-v="-1"]'); await p.click('[data-act="t-save"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  ok((journal.find(q => q.action === 'tache-save') || { tache: {} }).tache.freq === -1, 'envoi : freq = -1 (chaque semaine)');
  await p.evaluate(() => ouvrirTacheNew()); await p.waitForSelector('#t-element');
  await p.click('[data-act="t-zone"] >> nth=0'); await p.fill('#t-element', 'Plantes'); await p.click('[data-act="t-freq-autre"]');
  await p.fill('#t-fn', '3'); await p.click('[data-act="t-funit"][data-u="s"]');
  ok(await p.inputValue('#t-fn') === '3', 'le nombre tapé reste quand on change d\'unité');
  await p.screenshot({ path: OUT + '/frequence-autre-113-390.png' });
  await p.fill('#t-fn', '99'); await p.click('[data-act="t-save"]');
  ok(/1 à 52 semaines/.test(await p.textContent('#t-err')), '99 semaines refusées avec un message');
  await p.fill('#t-fn', '3'); await p.click('[data-act="t-save"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  ok(journal.filter(q => q.action === 'tache-save').map(q => q.tache.freq).join(',') === '-1,-3', 'envoi : freq = -3 (toutes les 3 semaines)');
  await p.evaluate(() => ouvrirTacheEdit('Plantes'));
  ok(await p.evaluate(() => S.form.autre && S.form.unite === 's' && +S.form.fn === 3), 'modifier : « Autre… 3 semaines » retrouvé');
  await p.evaluate(() => fermer());
  // suppression d'une tâche avec passages
  await p.evaluate(() => ouvrirTacheEdit('VMC bouches')); await p.click('[data-act="t-del"]');
  ok(/restent dans l'historique/.test(await p.textContent('#sheet')), 'tâche avec passages : bouton supprimer + « ses passages restent dans l\'historique »');
  await p.screenshot({ path: OUT + '/supprimer-113-390.png' });
  await p.evaluate(() => { rafraichir = async () => {}; });   // 1.18 : le faux serveur ne garde rien : une relecture ferait revenir la tâche (test instable sous charge)
  await p.waitForTimeout(700); await p.click('[data-act="t-del"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  const del = journal.find(q => q.action === 'tache-del');
  ok(del && del.avecPassages === true && del.row === 7 && del.attendu.element === 'VMC bouches', 'envoi : tache-del ligne 7 avec avecPassages');
  ok(await p.evaluate(() => !S.d.entretien.some(t => t.element === 'VMC bouches') && S.d.historique.some(h => h.element === 'VMC bouches')), 'tâche retirée, passages gardés');
  // 1.13.1 : un passage d'une tâche supprimée se corrige et se supprime depuis l'Historique
  await p.evaluate(() => { S.tab = 'histo'; rendre(); });
  const hid = await p.evaluate(() => S.d.historique.find(h => h.element === 'VMC bouches').id);
  await p.click(`[data-act="passage"][data-id="${hid}"]`); await p.waitForSelector('[data-act="f-ok"]');
  ok(/tâche supprimée du carnet/.test(await p.textContent('#sheet')), 'passage d\'une tâche supprimée : la fiche s\'ouvre');
  await p.screenshot({ path: OUT + '/passage-orphelin-113-390.png' });
  await p.click('[data-act="f-duree"][data-v="30"]'); await p.click('[data-act="f-ok"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  const mj = journal.find(q => q.action === 'passage-maj');
  ok(mj && +mj.duree === 30 && mj.attendu.element === 'VMC bouches', 'correction envoyée (durée 30 min)');
  await p.click(`[data-act="passage"][data-id="${hid}"]`); await p.waitForSelector('[data-act="f-del"]');
  await p.click('[data-act="f-del"]'); await p.waitForTimeout(700); await p.click('[data-act="f-del"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  ok(journal.some(q => q.action === 'fait-annuler' && q.attendu.element === 'VMC bouches') && !(await p.evaluate(() => S.d.historique.some(h => h.element === 'VMC bouches'))), 'suppression envoyée, passage retiré');
  // couper les mails
  await p.evaluate(() => ouvrirReglages()); await p.click('[data-act="mails-bascule"]');
  await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  ok((journal.find(q => q.action === 'mails-reglage') || {}).actif === false && /Remettre les mails/.test(await p.textContent('#sheet')) && /coupé par toi/.test(await p.textContent('#sheet')), 'couper les mails : envoyé, Réglages le disent');
  await p.screenshot({ path: OUT + '/mails-113-390.png' });
  await p.click('[data-act="mails-bascule"]'); await p.waitForFunction(() => !S.queue.length && !S.busy, null, { timeout: 8000 });
  ok(journal.filter(q => q.action === 'mails-reglage').map(q => q.actif).join(',') === 'false,true', 'remettre les mails : envoyé');
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close();
  // ---- script 2.2 : rien de nouveau ne s'affiche ----
  ({ b, p, journal, errs } = await lancer({ version: '2.2', ajouts: true, notes: true, zones: true }));
  await p.evaluate(() => ouvrirTacheEdit('VMC bouches'));
  ok(!(await p.$('[data-act="t-freq"][data-v="-1"]')) && !(await p.$('[data-act="t-del"]')) && !(await p.$('[data-act="t-funit"][data-u="s"]')), 'script 2.2 : ni semaines ni suppression d\'une tâche avec passages');
  await p.click('[data-act="t-freq-autre"]'); ok(!(await p.$('[data-act="t-funit"][data-u="s"]')), 'script 2.2 : « Autre… » en mois seulement');
  await p.evaluate(() => { fermer(); ouvrirReglages(); }); ok(!(await p.$('[data-act="mails-bascule"]')), 'script 2.2 : pas de bouton « Couper les mails »');
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Nouveautés 1.13 : tout est vert'); process.exit(ko ? 1 : 0);
})();
