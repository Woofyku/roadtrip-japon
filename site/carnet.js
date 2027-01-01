// Carnet de voyage : les notes et les photos de chaque jour. Logique pure, testée dans tests/unit.
// carnet/<jour> {texte, photos[{id, mini, l, h, dit?}]} : id et mini sont des fichiers gardés avec la page, l et h la taille en pixels.
(function (root, make) { typeof module !== "undefined" ? module.exports = make(require("./core.js")) : root.CARNET = make(root.CORE); })(this, C => {
  const ID = /^[A-Za-z0-9_-]{16,64}$/, MAX = 60, GRAND = 2048, MINI = 480, ok = v => typeof v === "string" && ID.test(v), cote = v => Number.isFinite(v) && v >= 1 && v <= 20000 ? Math.round(v) : 0;
  function clean(c) {
    const vus = new Set(), photos = (Array.isArray(c?.photos) ? c.photos : []).filter(p => p && ok(p.id) && !vus.has(p.id) && vus.add(p.id)).slice(0, MAX);
    return { texte: C.text(c?.texte, 20000), photos: photos.map(p => ({ id: p.id, mini: ok(p.mini) ? p.mini : p.id, l: cote(p.l) || 3, h: cote(p.h) || 2, ...(C.text(p.dit, 300) ? { dit: C.text(p.dit, 300) } : {}) })) };
  }
  const vide = c => !c || !c.texte.trim() && !c.photos.length;
  // Une photo tient dans un carré de max pixels, sans jamais être agrandie
  const taille = (l, h, max) => { const k = Math.min(1, max / Math.max(l, h)); return [Math.max(1, Math.round(l * k)), Math.max(1, Math.round(h * k))]; };
  // Les jours racontés, dans l'ordre du programme, puis ce qui reste de jours retirés
  function livre(P, carnets) {
    const L = P.filter(d => !vide(carnets[d.id])).map(d => ({ id: d.id, d, c: carnets[d.id] })), connus = new Set(P.map(d => d.id));
    return [...L, ...Object.keys(carnets).filter(id => !connus.has(id) && !vide(carnets[id])).sort().map(id => ({ id, d: null, c: carnets[id] }))];
  }
  const paragraphes = t => t.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  // Retire les fichiers effacés pour de bon : annuler ne doit pas ramener une image cassée
  const sans = (carnets, morts) => Object.fromEntries(Object.entries(carnets).map(([k, c]) => [k, c.photos.some(p => morts.has(p.id)) ? { ...c, photos: c.photos.filter(p => !morts.has(p.id)) } : c]).filter(([, c]) => !vide(c)));
  const erreur = code => ({ quota_or_state: "Plus de place pour les photos de cette page. Efface-en quelques-unes avant d'en ajouter", too_large: "Cette photo est trop lourde", unsupported_type: "Ce format de photo n'est pas accepté", illisible: "Ce fichier ne s'ouvre pas comme une photo. Essaie en JPEG", rate_limited: "Trop de photos d'un coup. Réessaie dans une minute", upstream_auth: "Ta session a expiré. Recharge la page" })[code] || "La photo n'a pas pu être enregistrée. Réessaie dans un moment";
  return { clean, vide, taille, livre, paragraphes, sans, erreur, url: id => ok(id) ? "/_blob/" + id : "", MAX, GRAND, MINI };
});
