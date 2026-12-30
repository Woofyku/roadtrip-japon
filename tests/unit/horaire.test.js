// L'horaire d'une journée : départ, route avec sa marge, visites, heures fixes, déjeuner, arrivée.
const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../../site/core.js"), { PLACES, LEGS, TEMPLATES, INFOS, FORTS } = require("../helpers/site.js");
const place = C.places(PLACES, () => ({})), leg = C.router(LEGS, place), conseil = C.conseils(TEMPLATES, INFOS, FORTS);
const planDe = days => C.plan(Object.fromEntries(days.map((d, i) => ["j" + String(i + 1).padStart(2, "0"), { pos: i, ...d }])), place, leg);
const alpes = planDe(TEMPLATES.alpes.days), H = (d, o = {}, s) => C.horaire({ ...d, ...o }, place, conseil, s), h = C.heure;
const lire = (r, d) => r.items.map(x => h(x.at) + " " + (x.k === "act" ? d.acts[x.i].t : x.k === "route" ? Math.round(x.km) + " km" : x.k + (x.nom ? " " + x.nom : "")));
const jour = (stops, acts, o = {}) => ({ title: "Essai", stops, acts, night: "", note: "", ...o });

test("heures : lecture et écriture", () => {
  assert.equal(h(545), "9:05"); assert.equal(h(1470), "0:30"); assert.equal(C.enMin("8:30"), 510); assert.equal(C.enMin("08:30"), 510);
  for (const x of ["", "24:00", "8h30", null, undefined, 8, "9:7", "<b>"]) assert.equal(C.enMin(x), null, String(x));
});
test("temps de route : un tiers de plus, 50 km/h de moyenne au mieux, ferry tel quel", () => {
  assert.equal(C.temps({ km: 60, min: 90 }), 120); assert.equal(C.temps({ km: 119, min: 86 }), 119 * 1.2); assert.equal(C.temps({ km: 19, min: 55, ferry: true }), 55);
});
test("jour 4 : chaque étape à son heure, dans l'ordre de la route", () => {
  const d = alpes[3], r = H(d); assert.deepEqual(lire(r, d), ["8:30 depart Hakone", "8:30 10 km", "8:45 Route de crête au-dessus du lac Ashi", "9:15 49 km", "10:20 Pagode Chureito", "11:35 repas", "12:35 4 km", "12:40 etape Kawaguchiko", "12:40 21 km", "13:05 etape Lac Motosu", "13:15 Rive nord-ouest du lac Motosu", "14:00 nuit"]);
  assert.equal(h(r.depart), "8:30"); assert.equal(h(r.arrivee), "13:05"); assert.equal(h(r.fin), "14:00"); assert.equal(Math.round(r.items.filter(x => x.k === "route").reduce((s, x) => s + x.km, 0)), d.km); assert.deepEqual([...r.numeros], [[0, 1], [1, 2], [2, 3]]);
});
test("jour à pied : l'activité du soir passe en dernier et prend le dernier numéro", () => {
  const d = alpes[0], r = H(d), l = r.items.filter(x => x.k === "act").map(x => d.acts[x.i].t); assert.deepEqual(l, ["Cafés de Kuramae", "Yanaka Ginza", "Senso-ji"]); assert.equal(r.numeros.get(0), 3); assert.equal(h(r.items.find(x => x.i === 0).at), "18:30"); assert.equal(r.depart, null); assert.ok(r.items.some(x => x.k === "trajet" && x.km > 2));
});
test("avant le départ : la moto se récupère avant de rouler, l'aube passe avant tout", () => {
  let d = alpes[2], r = H(d); assert.deepEqual(lire(r, d).slice(0, 3), ["9:15 Récupérer la moto", "10:00 depart Tokyo", "10:00 60 km"]);
  d = alpes[9]; r = H(d); assert.deepEqual(lire(r, d).slice(0, 3), ["6:00 Fushimi Inari", "8:00 libre", "9:30 depart Kyoto"]);
  r = H(d, { go: "7:00" }); assert.equal(h(r.depart), "8:00", "on ne part pas avant la fin de la visite");
});
test("activité sans position : elle suit la précédente, ou se tient à l'étape indiquée", () => {
  const d = alpes[11], l = lire(H(d), d); assert.ok(l.findIndex(x => /Cérémonie/.test(x)) < l.findIndex(x => /depart/.test(x))); assert.ok(l.findIndex(x => /Rendre la moto/.test(x)) > l.findIndex(x => /etape Osaka/.test(x)));
  const [, e] = planDe([jour(["hakone"], []), jour(["kawaguchiko", "motosu"], [{ t: "Pagode", d: "", lat: 35.5012, lon: 138.801 }, { t: "Courses", d: "" }])]), m = lire(H(e), e); assert.ok(m.findIndex(x => /Courses/.test(x)) > m.findIndex(x => /Pagode/.test(x)) && m.findIndex(x => /Courses/.test(x)) < m.findIndex(x => /Kawaguchiko/.test(x)), m.join(" | "));
});
test("une activité ajoutée en fin de liste se range sur la route", () => {
  const d = alpes[3], acts = [d.acts[1], d.acts[2], d.acts[0]], r = H(d, { acts }); assert.deepEqual(r.items.filter(x => x.k === "act").map(x => acts[x.i].t), d.acts.map(a => a.t)); assert.equal(r.numeros.get(2), 1);
});
test("boucle : une soirée à Kyoto listée après Miyama se passe au retour", () => {
  const d = alpes[9], acts = [...d.acts, { t: "Dîner à Pontocho", d: "", lat: 35.0048, lon: 135.7708, h: "19:00", min: 90 }], r = H(d, { acts }), l = lire(r, { acts }); assert.match(l.at(-2), /^19:00 Dîner/); assert.match(l[0], /Fushimi/);
});
test("heure fixe manquée : le retard est signalé", () => {
  const d = alpes[4], acts = d.acts.map(a => /Château/.test(a.t) ? { ...a, h: "12:00" } : a), x = H(d, { acts }).items.find(x => x.i === 2); assert.ok(x.tard > 60, x.tard); assert.equal(H(d).items.find(x => x.i === 2).tard, 0);
});
test("déjeuner : une fois par jour, entre 11 h et 14 h 30, ou pendant une longue route", () => {
  for (const t of Object.values(TEMPLATES)) for (const d of planDe(t.days)) { const r = H(d).items.filter(x => x.k === "repas"); assert.ok(r.length <= 1, d.title); for (const x of r) assert.ok(x.at >= 660 && x.at <= 870, d.title + " " + h(x.at)); }
  const b = planDe(TEMPLATES.boucle.days).at(-1); assert.ok(H(b).items.some(x => x.k === "route" && x.repas));
});
test("anciennes données et journées vides : des valeurs par défaut, jamais d'erreur", () => {
  const [a, b, c] = planDe([jour(["tokyo"], []), jour(["hakone"], [{ t: "Inconnue", d: "", lat: 35.2037, lon: 139.0247 }]), jour([], [{ t: "constructor", d: "" }])]);
  assert.deepEqual(H(a).items.map(x => x.k), ["nuit"]); const r = H(b); assert.equal(h(r.depart), "9:00"); assert.equal(r.items.find(x => x.k === "act").min, 45); assert.equal(H(c).items.find(x => x.k === "act").min, 45);
});
test("ferry : il garde sa durée et son nom", () => { const d = planDe(TEMPLATES.boucle.days).find(d => d.legs.some(l => l.ferry)), f = H(d).items.filter(x => x.k === "route" && x.ferry); assert.equal(f.length, 1); assert.equal(f[0].min, 55); });
test("les deux programmes tiennent : pas de retard, arrivée avant la nuit, fin avant 23 h", () => {
  for (const t of Object.values(TEMPLATES)) for (const d of planDe(t.days)) { const r = H(d), s = C.soleil(35, 137, new Date(2027, 4, 15)); assert.ok(r.items.every(x => !x.tard), d.title); assert.ok(!r.arrivee || r.arrivee < s.coucher, d.title + " arrive à " + h(r.arrivee || 0)); assert.ok(r.fin <= 1380, d.title + " finit à " + h(r.fin)); for (let i = 1; i < r.items.length; i++) assert.ok(r.items[i].at >= r.items[i - 1].at, d.title); }
});
test("chaque activité des modèles a une durée, chaque jour une heure de départ et un temps fort", () => {
  for (const t of Object.values(TEMPLATES)) for (const d of t.days) { assert.notEqual(C.enMin(d.go), null, d.title); for (const a of d.acts) assert.ok(a.min > 0, a.t); assert.ok(d.acts.some(a => conseil.act(a.t).fort), d.title); }
});
test("les modèles n'ont que des champs gardés par la sauvegarde : sinon la page croit à une modification venue d'ailleurs", () => {
  for (const t of Object.values(TEMPLATES)) for (const d of t.days) assert.deepEqual(C.cleanDay({ pos: 10, ...d }), { pos: 10, ...d }, d.title);
});
test("soleil : Tokyo à trois dates, à trois minutes près", () => {
  for (const [y, m, j, lever, coucher] of [[2027, 4, 15, "4:37", "18:41"], [2027, 5, 21, "4:25", "19:00"], [2026, 11, 22, "6:47", "16:32"]]) { const s = C.soleil(35.68, 139.77, new Date(y, m, j)); assert.ok(Math.abs(s.lever - C.enMin(lever)) <= 3, h(s.lever)); assert.ok(Math.abs(s.coucher - C.enMin(coucher)) <= 3, h(s.coucher)); }
  assert.equal(C.soleil(35, 139, null), null); assert.equal(C.soleil(80, 139, new Date(2027, 5, 21)), null);
});
test("données : départ, durée et heure sont vérifiés avant d'entrer", () => {
  const d = C.cleanDay({ go: "8:30", acts: [{ t: "a", min: 90, h: "18:30", ou: "osaka" }, { t: "b", min: -5, h: "tard", ou: 3 }, { t: "c", min: "60", h: "" }, { t: "d", min: 9999 }] });
  assert.equal(d.go, "8:30"); assert.deepEqual(d.acts, [{ t: "a", d: "", ok: false, min: 90, h: "18:30", ou: "osaka" }, { t: "b", d: "", ok: false }, { t: "c", d: "", ok: false, min: 60, h: "" }, { t: "d", d: "", ok: false }]);
  assert.ok(!("go" in C.cleanDay({ go: "<img>" }))); assert.deepEqual(C.cleanDay({}).acts, []);
});
test("trajets : à moto un petit saut reste discret, à pied chaque déplacement est écrit", () => {
  const moto = H(alpes[6]).items.filter(x => x.k === "trajet"), pied = H(alpes[12]).items.filter(x => x.k === "trajet"); assert.equal(moto.length, 0); assert.deepEqual(pied.map(x => x.par), ["pied", "metro", "metro"]); assert.ok(pied.every(x => x.min >= 15 && x.km > 1));
});
test("coucher du soleil : à sa place dans la journée, avec le jour qui reste", () => {
  const s = { lever: 277, coucher: 1121 }, court = H(alpes[3], {}, s).items, long = H(alpes[0], {}, s).items; assert.deepEqual(court.slice(-3).map(x => [x.k, h(x.at), x.min]), [["libre", "14:00", 281], ["soir", "18:41", 0], ["nuit", "18:41", 0]]);
  const l = long.map(x => x.k); assert.deepEqual(l.slice(-3), ["act", "soir", "nuit"]); assert.equal(h(long.at(-1).at), "19:30"); assert.ok(!H(alpes[3]).items.some(x => x.k === "soir"));
  const tard = H(alpes[4], { go: "13:00" }, s); assert.ok(tard.arrivee > s.coucher); for (let i = 1; i < tard.items.length; i++) assert.ok(tard.items[i].at >= tard.items[i - 1].at);
});
test("heures d'ouverture : arriver trop tôt ou trop tard se voit", () => {
  const de = (d, o, t) => { const x = H(d, o).items.find(x => x.k === "act" && d.acts[x.i].t === t); return x.ferme; };
  assert.equal(de(alpes[4], {}, "Château de Matsumoto"), ""); assert.equal(de(alpes[4], { go: "11:00" }, "Château de Matsumoto"), "tard"); assert.equal(de(alpes[7], { go: "7:00" }, "Marché du matin de Miyagawa"), "tôt");
  for (const t of Object.values(TEMPLATES)) for (const d of planDe(t.days)) for (const x of H(d).items) if (x.k === "act") assert.equal(x.ferme, "", d.title + ", " + d.acts[x.i].t + " à " + h(x.at));
});
test("infos vérifiées : des heures valides, un texte, et une activité qui existe", () => {
  const noms = new Set(Object.values(TEMPLATES).flatMap(t => t.days.flatMap(d => d.acts.map(a => a.t)))); assert.ok(Object.keys(INFOS).length > 12);
  for (const [t, i] of Object.entries(INFOS)) { assert.ok(noms.has(t), t); assert.ok(i.t && !/[.]$/.test(i.t), t); assert.ok(!i.de || C.enMin(i.de) < C.enMin(i.a), t); assert.match(i.src, /^https:\/\//, t); }
});
test("déjeuner : le lieu est connu quand on est à une étape", () => {
  const id = d => H(d).items.find(x => x.k === "repas")?.id; assert.equal(id(alpes[8]), "hikone"); assert.equal(id(alpes[6]), "takayama"); assert.equal(id(alpes[4]), null); assert.equal(id(alpes[3]), "kawaguchiko"); assert.equal(id(alpes[12]), "osaka"); assert.ok(place("hikone").gout); assert.equal(place("venus").gout, "");
});
