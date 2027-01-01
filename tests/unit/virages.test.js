const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../../site/core.js"), D = require("../../site/detour.js"), B = require("../../site/budget.js"), R = require("../../site/route.js"), S = require("../helpers/site.js"), X = S.VIRAGES;
const place = C.places(S.PLACES, () => ({})), routes = C.router(S.LEGS, place), leg = (a, b, d) => D.troncon(d, a, b, X) || routes(a, b), T = S.TEMPLATES, K = C.conseils(T, S.INFOS, S.FORTS);
const voyage = k => Object.fromEntries(T[k].days.map((d, i) => ["j" + (10 + i), { ...C.cleanDay(d), pos: i }])), le = (m, j) => new Date(2027, m - 1, j), plan = J => C.plan(J, place, leg);
const choisir = (J, n, id, date) => { const k = "j" + (9 + n), d = plan(J)[n - 1]; return plan({ ...J, [k]: D.jour({ ...J[k], virage: id }, D.offres(d, X, date), X) }); };
const A = voyage("alpes"), P = plan(A);
test("compter les virages : ligne droite, angle, lacets, tracé trop court", () => {
  const m = (x, y) => [35 + y / 111195, 139 + x / (111195 * Math.cos(35 * Math.PI / 180))];
  assert.equal(D.virages([m(0, 0), m(0, 5000)]), 0); assert.equal(D.virages([m(0, 0), m(0, 1000), m(1000, 1000)]), 1);
  assert.equal(D.virages([m(0, 0), m(0, 1000), m(1000, 1000), m(1000, 2000), m(0, 2000)]), 3); assert.equal(D.virages([m(0, 0)]), 0); assert.equal(D.virages(null), 0);
});
test("compter ne dépend ni du sens de marche ni du découpage", () => { const p = C.decode(X.mikuni.p), a = D.virages(p), b = D.virages([...p].reverse()), fin = D.virages(p.flatMap((q, i) => i ? [[(q[0] + p[i - 1][0]) / 2, (q[1] + p[i - 1][1]) / 2], q] : [q])); assert.ok(Math.abs(a - b) <= a * .06, `${a} ${b}`); assert.ok(Math.abs(a - fin) <= 2, `${a} ${fin}`); });
test("fermé hors saison et les jours interdits, ouvert sans date", () => {
  assert.equal(D.empeche(X.abo, le(5, 20)), X.abo.quand); assert.equal(D.empeche(X.abo, le(6, 1)), ""); assert.equal(D.empeche(X.abo, le(11, 3)), ""); assert.equal(D.empeche(X.abo, le(11, 4)), X.abo.quand);
  assert.equal(D.empeche(X.hiei, le(5, 23)), X.hiei.quand); assert.equal(D.empeche(X.hiei, le(5, 24)), ""); assert.equal(D.empeche(X.abo, null), "");
});
test("les variantes n'apparaissent que sur le bon tronçon", () => { assert.deepEqual(P.map(d => D.offres(d, X, null).map(o => o.id).join()), ["", "", "", "mikuni", "", "abo", "", "seseragi,amo", "hiei", "hanase", "", "", ""]); });
test("la variante remplace son tronçon et laisse les autres", () => { const Q = choisir(A, 4, "mikuni", le(5, 18)), d = Q[3]; assert.deepEqual(d.legs.map(l => l.km), [X.mikuni.km, P[3].legs[1].km]); assert.equal(d.legs[0].virage, "mikuni"); assert.deepEqual(d.acts.map(a => a.t), P[3].acts.map(a => a.t)); Q.forEach((q, i) => i !== 3 && assert.equal(q.km, P[i].km)); });
test("Seseragi évite Shirakawa-go, et le lendemain part du même endroit", () => { const Q = choisir(A, 8, "seseragi", le(5, 22)), d = Q[7]; assert.deepEqual(d.st, ["gujo"]); assert.deepEqual(d.detour.sans, ["Belvédère d'Ogimachi"]); assert.deepEqual(d.acts.map(a => a.o), [0, 2, 3]); assert.equal(Q[8].from, "gujo"); assert.equal(Q[8].km, P[8].km); });
test("étapes modifiées à la main : la variante entière disparaît", () => { const J = structuredClone(A); J.j17.stops = ["shirakawago", "kanazawa", "gujo"]; assert.ok(!D.offres(plan(J)[7], X, null).some(o => o.id === "seseragi")); });
test("fermée, inconnue ou sous la pluie : le jour reste tel quel", () => {
  const o = D.offres(P[5], X, le(5, 20)), d = { ...A.j15, virage: "abo" }; assert.equal(D.jour(d, o, X), d); for (const v of ["constructor", "toString", "xx"]) { const e = { ...A.j15, virage: v }; assert.equal(D.jour(e, o, X), e); }
  const p = { ...A.j13, virage: "mikuni", pluie: true }; assert.equal(D.jour(p, D.offres(P[3], X, null), X), p);
});
test("le jour enregistré n'est pas touché", () => { const avant = structuredClone(A); choisir(A, 8, "seseragi", null); assert.deepEqual(A, avant); });
test("cleanDay garde un nom simple et refuse le reste", () => { assert.equal(C.cleanDay({ virage: "mikuni" }).virage, "mikuni"); for (const v of ["<img>", "__proto__", "", 3, {}, null, "a".repeat(21)]) assert.equal("virage" in C.cleanDay({ virage: v }), false); assert.equal("detour" in C.cleanDay({ detour: { id: "mikuni" } }), false); });
test("le budget compte le péage de la route et ses propres kilomètres d'autoroute", () => { const J = B.budget(P, place, S.PRIX), Q = choisir(A, 9, "hiei", le(5, 24)), H = B.budget(Q, place, S.PRIX); assert.ok(H.jours.get("j18").route - J.jours.get("j18").route >= X.hiei.peage); });
test("Google Maps passe par la route à virages", () => { const u = C.mapsUrl(choisir(A, 4, "mikuni", null)[3], place); for (const p of X.mikuni.via) assert.ok(u.includes(p.join()), p.join()); assert.ok(u.includes(C.mapsUrl(P[3], place).match(/waypoints=(.*)/)[1])); assert.ok((u.match(/%7C/g) || []).length <= 8); });
test("le fichier GPS suit la route à virages", () => { const a = R.gpx(choisir(A, 4, "mikuni", null)[3], place, {}), q = C.decode(X.mikuni.p)[200]; assert.ok(String(a).includes(q[0].toFixed(5)), "point du col absent"); });
test("données : chaque route est complète, part et arrive où il faut, et vaut le détour", () => {
  const titres = new Set(Object.values(T).flatMap(t => t.days.flatMap(d => d.acts.map(a => a.t))));
  for (const [id, v] of Object.entries(X)) {
    const [a, b] = v.de.split(">").map(place), p = C.decode(v.p); assert.ok(a && b, id); assert.match(id, /^[a-z]{1,20}$/); assert.ok(C.hav(p[0], [a.lat, a.lon]) < .6 && C.hav(p.at(-1), [b.lat, b.lon]) < .6, id);
    assert.ok(v.nom && v.dit && /^https:\/\//.test(v.src) && v.km > 0 && v.min > 0 && v.peage >= 0, id); if (v.saison || v.sauf) assert.ok(v.quand, id); for (const t of v.sans || []) assert.ok(titres.has(t), t); for (const s of v.stops || []) assert.ok(place(s), s);
    const tot = C.track(p).len; assert.ok(Math.abs(tot - v.km) / v.km < .05, `${id} ${tot} ${v.km}`); for (const q of v.via) assert.ok(p.some(r => C.hav(q, r) < .25), `${id} passe loin de ${q}`);
    const way = [v.de.split(">")[0], ...(v.si || [v.de.split(">")[1]])], legs = way.slice(1).map((b, i) => ({ a: way[i], b, ...routes(way[i], b) })), L = D.offres({ st: way.slice(1), from: way[0], legs }, X, null).find(o => o.id === id); assert.ok(L, id);
    const avant = legs.reduce((s, l) => s + l.km, 0); assert.ok(L.virages / v.km > L.avant / avant * 1.2, `${id} : ${L.virages} virages en ${v.km} km, contre ${L.avant} en ${avant}`);
  }
});
for (const k of Object.keys(T)) test(`${k} : chaque variante ouverte reste faisable avant la nuit`, () => {
  const J = voyage(k), L = plan(J); for (const debut of ["2027-05-15", "2027-06-14"]) for (const d of L) { const quand = C.dateAt(debut, d.n - 1); for (const o of D.offres(d, X, quand)) { if (o.ferme) continue; const Q = choisir(J, d.n, o.id, quand), e = Q[d.n - 1], p = place(e.st.at(-1)), s = C.soleil(p.lat, p.lon, quand), h = C.horaire(e, place, K, s); assert.equal(e.detour?.id, o.id); assert.ok(h.arrivee <= s.coucher, `${o.id} : ${C.heure(h.arrivee)}`); assert.ok(B.budget(Q, place, S.PRIX).total > 0); } }
});
