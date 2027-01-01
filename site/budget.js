// Budget du voyage, en yens : location, nuits, repas, visites, essence et péages. Logique pure, testée dans tests/unit.
(function (root, make) { typeof module !== "undefined" ? module.exports = make(require("./core.js")) : root.BUDGET = make(root.CORE); })(this, C => {
  const NIVEAUX = ["malin", "equilibre", "confort"], entre = (v, a, b, d) => { const n = typeof v === "number" || typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
  // Réglages enregistrés avec le voyage, ramenés à des valeurs sûres
  const choix = (b, X) => ({ moto: typeof b?.moto === "string" && Object.hasOwn(X.motos, b.moto) ? b.moto : Object.keys(X.motos)[0], niveau: NIVEAUX.includes(b?.niveau) ? b.niveau : "equilibre", taux: entre(b?.taux, 50, 500, X.taux), vol: Math.round(entre(b?.vol, 0, 20000, 0)) });
  // Jours de location : du retrait au retour s'ils sont au programme, sinon du premier au dernier jour de route
  function location(P, place) {
    const dit = r => P.findIndex(d => d.acts.some(a => r.test(a.t))), route = P.map((d, i) => d.legs.length ? i : -1).filter(i => i >= 0); if (!route.length) return null;
    let i = dit(/^récupérer la moto/i), j = dit(/^rendre la moto/i); if (i < 0) i = route[0]; if (j < i) j = Math.max(i, route[route.length - 1]);
    const a = place(P[i].from ?? P[i].st[0]), b = place(P[j].st[P[j].st.length - 1] ?? P[j].from); return { i, j, jours: j - i + 1, loin: !!a && !!b && C.hav([a.lat, a.lon], [b.lat, b.lon]) > 60 };
  }
  function louer(m, L, X) {
    if (!L) return { total: 0, jours: 0, base: 0, aller: 0, retour: 0 }; const rend = L.loin && m.aller === null, jours = L.jours + (rend ? 1 : 0); let base = m.jour1 + (jours - 1) * m.jour; if (m.remise && jours >= m.remise[0]) base *= 1 - m.remise[1];
    const aller = L.loin && m.aller || 0, retour = rend ? X.retour.peage + X.retour.km * m.l100 / 100 * X.essence : 0; return { jours, base: Math.round(base), aller, retour: Math.round(retour), total: Math.round(base + aller + retour) };
  }
  const nuit = (d, niveau, X) => { const id = d.st[d.st.length - 1], camp = NIVEAUX.indexOf(niveau); if (!id || !d.night) return { y: d.prix ?? 0, repas: false }; const v = String((Object.hasOwn(X.nuits, id) ? X.nuits[id] : X.nuits.defaut)[camp]); return { y: d.prix ?? parseInt(v, 10), repas: v.endsWith("d") }; };
  const visite = (a, X) => a.prix ?? (Object.hasOwn(X.visites, a.t) ? X.visites[a.t].y : 0);
  function budget(P, place, X, reglages) {
    const c = choix(reglages, X), m = X.motos[c.moto], L = location(P, place), loc = louer(m, L, X), jours = new Map(), T = { moto: loc.total, nuits: 0, repas: 0, visites: 0, route: 0 };
    for (const d of P) {
      const n = nuit(d, c.niveau, X), auto = d.legs.reduce((s, l) => { if (l.virage) return s + l.auto; const v = l.via || [l.a, l.b]; return s + v.slice(1).reduce((t, b, i) => t + (X.autoroute[v[i] + ">" + b] ?? X.autoroute[b + ">" + v[i]] ?? 0), 0); }, 0);
      const j = { nuits: n.y, repas: Math.round(X.repas[c.niveau] * (n.repas ? .3 : 1)), visites: d.acts.reduce((s, a) => s + visite(a, X), 0), route: Math.round(d.km * m.l100 / 100 * X.essence + auto * X.peage + d.legs.reduce((s, l) => s + (l.peage || 0), 0)), compris: n.repas }; j.total = j.nuits + j.repas + j.visites + j.route; jours.set(d.id, j); for (const k of ["nuits", "repas", "visites", "route"]) T[k] += j[k];
    }
    const sous = Object.values(T).reduce((a, b) => a + b, 0), imprevus = Math.round(sous * X.imprevus), total = sous + imprevus;
    return { ...c, jours, loc, postes: { ...T, imprevus }, total, euros: Math.round(total / c.taux) + c.vol, motos: Object.fromEntries(Object.entries(X.motos).map(([k, m]) => [k, louer(m, L, X)])) };
  }
  return { choix, budget, nuit, visite };
});
