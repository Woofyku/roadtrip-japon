// Plan B pluie : la même journée, avec des lieux à l'abri à la place de ce qui perd son intérêt sous la pluie. Logique pure, testée dans tests/unit.
(function (root, make) { typeof module !== "undefined" ? module.exports = make() : root.PLUIE = make(); })(this, () => {
  const LENT = 1.2, SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], a = (o, k) => o && Object.hasOwn(o, k) ? o[k] : null, meme = (x, y) => Array.isArray(x) && x.length === y.length && y.every((v, i) => v === x[i]);
  // d : un jour enregistré, X : ABRIS, date : ce jour-là, ou null. Le jour enregistré ne change jamais : acts[].o garde le rang de l'activité d'origine.
  function jour(d, X, date) {
    if (!d || d.pluie !== true) return d;
    const pris = new Set((d.acts || []).map(x => x.t)), sans = [], S = date ? date.getDay() : -1, J = a(X.jours, d.title), detour = J?.stops && meme(d.stops, J.si) ? J.stops : null; let change = 0;
    const acts = (d.acts || []).flatMap((x, o) => {
      const r = a(X.actes, x.t); if (!r) return [{ ...x, o }]; if (r.sans) { sans.push({ t: x.t, dit: r.sans }); return []; }
      const L = r.abris.filter(t => !pris.has(t) && a(X.lieux, t)), t = L.find(t => !(X.lieux[t].ferme || []).includes(S)); if (!t) return [{ ...x, o }];   // tout est fermé ce jour-là : on garde l'activité
      pris.add(t); change++; const l = X.lieux[t]; return [{ t, d: l.d, ...(l.ou ? { ou: l.ou } : { lat: l.lat, lon: l.lon }), min: l.min, h: "", prix: l.y, ok: !!x.ok, o, abri: x.t }];
    });
    return { ...d, acts, ...(J?.go && (!d.go || d.go === J.go[0]) ? { go: J.go[1] } : {}), ...(detour ? { stops: detour } : {}), abri: { change, sans, dit: J?.dit || "", detour: !!detour } };
  }
  const info = (X, t) => { const l = a(X.lieux, t); return l ? { t: l.quand + (l.ferme ? `, fermé le ${l.ferme.map(j => SEMAINE[j]).join(" et le ")}` : ""), de: l.de, a: l.a, src: l.src } : null; };
  return { jour, info, LENT };
});
