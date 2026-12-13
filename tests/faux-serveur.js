// Faux script Google pour les tests du carnet : intercepte https://script.google.com/** (jamais les vraies données).
const iso = d => d.toISOString().slice(0, 10);
const j = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
function donnees(opts = {}) {
  return {
    entretien: [
      { row: 5, zone: 'Cuisine', element: 'Hotte · filtre', intervention: 'Laver le filtre', freq: 2, freqTxt: '2 mois', dernier: j(-70), prochain: j(-9), jours: -9, etat: 'EN RETARD', outils: 'Liquide vaisselle' },
      { row: 6, zone: 'Salle de bain', element: 'Joints douche', intervention: 'Vérifier', freq: 6, freqTxt: '6 mois', dernier: j(-175), prochain: j(5), jours: 5, etat: 'BIENTÔT', outils: '' },
      { row: 7, zone: 'Séjour', element: 'VMC bouches', intervention: 'Dépoussiérer', freq: 3, freqTxt: '3 mois', dernier: j(-10), prochain: j(80), jours: 80, etat: 'RAS', outils: '' }
    ],
    historique: [ { row: 5, date: j(-70), element: 'Hotte · filtre', zone: 'Cuisine', duree: 10 }, { row: 6, date: j(-10), element: 'VMC bouches', zone: 'Séjour', duree: 15 } ],
    inventaire: [
      { row: 5, piece: 'Séjour', categorie: 'Mobilier', objet: 'Canapé', marque: 'Exemple', serie: '', magasin: 'Magasin A', date: '2025-03-01', prix: 900, garantie: 2, finGarantie: '2027-03-01', statut: 'Sous garantie', facture: '', factureLabel: '', photo: '', photoLabel: '', remarque: '', maif: true, prixAuto: false },
      { row: 6, piece: 'Cuisine', categorie: 'Électroménager', objet: 'Lave-linge', marque: 'Marque', serie: 'X1', magasin: '', date: '', prix: '', garantie: 2, finGarantie: '', statut: '', facture: '', factureLabel: '', photo: '', photoLabel: '', remarque: '', maif: false, prixAuto: false }
    ],
    jeux: [], contacts: [ { row: 6, pourquoi: 'Plombier', nom: 'Plombier test', mail: '', tel: '0600000000', notes: '' } ],
    consommables: [], jeu: { theme: opts.theme || 'chantier', vacances: [] },
    listes: { pieces: ['Séjour', 'Cuisine', 'Salle de bain'], categories: ['Mobilier', 'Électroménager'] },
    plafond: 28000,
    serveur: Object.assign({ mailActif: true, mailPause: false, dernierMail: '', destinataire: 'test@example.invalid', version: '2.0', sheetUrl: '', nom: 'Carnet · T3', modules: ['inventaire', 'contacts', 'consommables', 'jeux'], ajouts: true }, opts.serveur || {}),
    aujourdhui: j(0), maj: new Date().toISOString()
  };
}
// installe le faux serveur sur une page ou un contexte Playwright ; renvoie le journal des requêtes reçues
async function installer(cible, opts = {}) {
  const journal = [];
  await cible.route('https://script.google.com/**', async route => {
    const req = route.request(); let b = {};
    try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
    journal.push(Object.assign({ _url: req.url() }, b));
    if (opts.panne) return route.abort('failed');
    if (opts.lent) await new Promise(r => setTimeout(r, opts.lent));
    let rep;
    if (b.key !== (opts.cle || 'cle-test')) rep = { ok: false, error: 'CLE', message: 'Clé incorrecte' };
    else if (opts.reponse && opts.reponse(b)) rep = opts.reponse(b);
    else if (b.action === 'data') rep = { ok: true, data: donnees(opts) };
    else rep = { ok: true, row: 99 };
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep), headers: { 'access-control-allow-origin': '*' } });
  });
  return journal;
}
module.exports = { donnees, installer };
