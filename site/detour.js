// Variantes à virages : une route plus belle à la place du tronçon du jour, si la date et la moto le permettent. Logique pure, testée dans tests/unit.
(function (root, make) { typeof module !== "undefined" ? module.exports = make(require("./core.js")) : root.DETOUR = make(root.CORE); })(this, C => {
  const meme = (x, y) => Array.isArray(x) && Array.isArray(y) && x.length === y.length && y.every((v, i) => v === x[i]), jj = d => String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  // Un virage : au moins 35 degrés de cap cumulés dans le même sens, relevés tous les 40 m
  const comptes = new WeakMap();
  function virages(pts) {
    if (!pts || pts.length < 3) return 0; if (comptes.has(pts)) return comptes.get(pts);
    const Q = [pts[0]]; let reste = 40; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], h = C.hav(a, b) * 1000; let x = reste; for (; x <= h; x += 40) Q.push([a[0] + (b[0] - a[0]) * x / h, a[1] + (b[1] - a[1]) * x / h]); reste = x - h; }
    let n = 0, s = 0; const clore = v => { if (Math.abs(s) >= 35) n++; s = v; }; for (let i = 2; i < Q.length; i++) { const x = ((C.bearing(Q[i - 1], Q[i]) - C.bearing(Q[i - 2], Q[i - 1]) + 540) % 360 + 360) % 360 - 180; if (Math.abs(x) < 3) clore(0); else if (Math.sign(x) !== Math.sign(s)) clore(x); else s += x; } clore(0);
    comptes.set(pts, n); return n;
  }
  // Ce qui empêche de prendre la route ce jour-là, ou ""
  const empeche = (v, date) => !date ? "" : v.saison && (jj(date) < v.saison[0] || jj(date) > v.saison[1]) || v.sauf?.includes(date.getDay()) ? v.quand : "";
  const traces = new Map(), trace = (X, id) => { const v = X[id]; if (!traces.has(v)) { const [a, b] = v.de.split(">"); traces.set(v, { a, b, km: v.km, min: v.min, pts: C.decode(v.p), ferry: false, est: false, auto: v.auto || 0, peage: v.peage || 0, par: v.via, virage: id }); } return traces.get(v); };
  // d : un jour du plan, par sa route normale. Les variantes possibles, avec ce qu'elles changent sur la journée.
  function offres(d, X, date) {
    return Object.entries(X).flatMap(([id, v]) => {
      const [a, b] = v.de.split(">"), entier = !!v.stops, L = entier ? meme(d.st, v.si) && d.from === a ? d.legs : [] : d.legs.filter(l => l.a === a && l.b === b).slice(0, 1); if (!L.length) return [];
      const t = trace(X, id), somme = f => L.reduce((s, l) => s + f(l), 0); return [{ id, nom: v.nom, dit: v.dit, src: v.src, quand: v.quand || "", peage: v.peage || 0, ferme: empeche(v, date), km: t.km - somme(l => l.km), min: C.temps(t) - somme(C.temps), virages: virages(t.pts), avant: somme(l => virages(l.pts)) }];
    });
  }
  // Le jour enregistré, avec la variante choisie ; inchangé si elle ne s'applique pas
  function jour(d, offres, X) {
    const o = d.pluie === true ? null : offres.find(o => o.id === d.virage && !o.ferme); if (!o) return d; const v = X[o.id];
    return { ...d, ...(v.stops ? { stops: v.stops } : {}), acts: d.acts.flatMap((a, i) => v.sans?.includes(a.t) ? [] : [{ ...a, o: i }]), detour: { id: o.id, sans: d.acts.filter(a => v.sans?.includes(a.t)).map(a => a.t) } };
  }
  const troncon = (d, a, b, X) => { const id = d?.detour?.id; return id && X[id].de === a + ">" + b ? trace(X, id) : null; };
  return { virages, empeche, offres, jour, troncon };
});
