// 1.10 : facture ajoutée sur un bien créé sans réseau → part une fois, après la création, sur la bonne ligne
const { chromium } = require('playwright'); const { installer } = require('./faux-serveur'); const fs = require('fs'), path = require('path'), os = require('os');
const BASE = process.argv[2] || 'http://localhost:8765/', OUT = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-'));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ NON ') + m); if (!c) ko++; };
const pdf = path.join(OUT, 'facture-neuf.pdf'); fs.writeFileSync(pdf, '%PDF-1.4\n% facture inventée\n');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 860 } });
  const fs2 = { serveur: { version: '2.1', factures: true }, reponse: r => r.action === 'inv-save' ? { ok: true, row: 42 } : r.action === 'facture' ? { ok: true, facture: 'https://drive.google.com/file/d/X/view', factureLabel: '📄 Facture' } : null };
  const j = await installer(ctx, fs2);
  await ctx.addInitScript(() => { if (!localStorage.getItem('carnet.key')) localStorage.setItem('carnet.key', JSON.stringify('cle-test')); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('[data-act="gear"]'); await p.waitForTimeout(700);
  fs2.panne = true;
  const id = await p.evaluate(() => { const b = { id: uid(), pending: true, photo: '', facture: '', statut: '', objet: 'Cafetière neuve', piece: 'Cuisine' }; b.srvObjet = b.objet; S.d.inventaire.push(b); enfiler({ op: 'call', action: 'inv-save', payload: { bien: { objet: b.objet, piece: b.piece } }, after: 'bien', id: b.id }); S.tab = 'inventaire'; rendre(); ouvrirBien(b.id); return b.id; });
  ok(!(await p.$eval('[data-act="facture"]', e => e.disabled)), 'bien neuf sans réseau : « Ajouter la facture » utilisable');
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="facture"]')]); await ch.setFiles(pdf); await p.waitForTimeout(600);
  ok(/2 saisie\(s\) en attente/.test(await p.evaluate(() => { fermer(); S.tab = 'bord'; rendre(); return document.querySelector('.foot').textContent; })), 'pied : bien + facture comptés en attente');
  fs2.panne = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(3000);
  const fac = j.filter(x => x.action === 'facture'), inv = j.filter(x => x.action === 'inv-save');
  ok(inv.length >= 1 && fac.length === 1, `création puis UNE facture (inv-save=${inv.length}, facture=${fac.length})`);
  ok(fac[0] && fac[0].row === 42 && j.indexOf(fac[0]) > j.indexOf(inv[inv.length - 1]), 'la facture part APRÈS la création, sur la ligne 42');
  ok((await p.evaluate(async () => (await facTous()).length)) === 0, 'plus rien en attente sur le téléphone');
  ok(!errs.length, 'aucune erreur JavaScript ' + errs.join(' | '));
  await b.close(); console.log(ko ? `→ ${ko} échec(s)` : '→ Facture bien neuf : tout est vert'); process.exit(ko ? 1 : 0);
})();
