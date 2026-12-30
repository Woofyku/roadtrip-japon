const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../../site/core.js"), { LEGS, PLACES, TEMPLATES } = require("../helpers/site.js");
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} loin de ${b}`);
const TOKYO = [35.703, 139.7905], OSAKA = [34.666, 135.501];

test("distance à vol d'oiseau Tokyo-Osaka", () => near(C.hav(TOKYO, OSAKA), 406, 5));
test("cap : est, nord, ouest-sud-ouest", () => { near(C.bearing([35, 135], [35, 136]), 90, 1); near(C.bearing([35, 135], [36, 135]), 0, .1); near(C.bearing(TOKYO, OSAKA), 254, 4); });
test("rose des vents en français", () => { assert.deepEqual([0, 44, 90, 180, 270, 359].map(C.compass), ["nord", "nord-est", "est", "sud", "ouest", "nord"]); });
test("décodage d'un tracé polyline5", () => assert.deepEqual(C.decode("_p~iF~ps|U_ulLnnqC_mqNvxq`@"), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]));

test("échelle : un nombre rond qui tient dans la largeur", () => {
  assert.deepEqual(C.scaleBar(1, 100), { km: 100, px: 100, label: "100 km" });
  assert.deepEqual(C.scaleBar(.13, 100), { km: 10, px: 77, label: "10 km" });
  assert.equal(C.scaleBar(.004, 100).label, "200 m");
  for (let k = .001; k < 10; k *= 1.7) { const s = C.scaleBar(k, 100); assert.ok(s.px <= 100 && s.px >= 38, `${k} donne ${s.px}`); }
});
test("échelle : valeur impossible ignorée", () => { assert.equal(C.scaleBar(0, 100), null); assert.equal(C.scaleBar(NaN, 100), null); });

test("durées lisibles", () => assert.deepEqual([0, 42, 60, 125, 183].map(C.hm), ["0 min", "40 min", "1 h", "2 h 05", "3 h 05"]));
test("zoom vers le curseur : le point visé reste fixe", () => {
  const t = C.zoomAt([10, 0], [20, 5], .5); assert.deepEqual(t, [15, 2.5]); assert.deepEqual(C.zoomAt([10, 0], [20, 5], 1), [10, 0]);
});

test("piste : position, cap et fraction la plus proche", () => {
  const t = C.track([[35, 135], [35, 136], [36, 136]]);
  near(t.at(0).lat, 35, 1e-9); near(t.at(1).lat, 36, 1e-9); near(t.at(t.cum[1] / t.len).lon, 136, 1e-6);
  near(t.at(.1).heading, 90, 1); near(t.at(.99).heading, 0, 1);
  const n = t.nearest([35.01, 135.5]); near(n.f, .5 * t.cum[1] / t.len, .01); assert.ok(n.km < 1.2);
});
test("piste vide ou d'un point : pas d'erreur", () => { assert.equal(C.track([]), null); assert.equal(C.track([[35, 135]]), null); });

test("annonces : étapes et activités proches, dans l'ordre de la route", () => {
  const legs = [{ a: "a", b: "b", km: 10, pts: [[35, 135], [35, 135.1]] }, { a: "b", b: "c", km: 10, pts: [[35, 135.1], [35, 135.2]] }];
  const ev = C.events(legs, [{ t: "Belvédère", lat: 35.005, lon: 135.15 }, { t: "Trop loin", lat: 36, lon: 135 }, { t: "Sans lieu" }], id => ({ name: id.toUpperCase() }));
  assert.deepEqual(ev.map(e => e.name), ["B", "Belvédère", "C"]); near(ev[1].f, .75, .02);
  assert.equal(C.nextEvent(ev, .6).name, "Belvédère"); assert.equal(C.nextEvent(ev, 1), null);
});

const place = C.places(PLACES, () => ({ perso: { name: "Chez Hana", lat: 35.5, lon: 137 } }));
test("lieux : catalogue, lieu ajouté, inconnu", () => { assert.equal(place("tokyo").name, "Tokyo"); assert.equal(place("perso").name, "Chez Hana"); assert.equal(place("nulle-part"), null); });
const leg = C.router(LEGS, place);
test("tronçon connu, dans les deux sens", () => { const a = leg("tokyo", "enoshima"), b = leg("enoshima", "tokyo"); assert.equal(a.km, 60); assert.equal(b.km, 60); assert.deepEqual(a.pts[0], b.pts.at(-1)); assert.ok(!a.est); });
test("tronçon inconnu : enchaîne les routes connues", () => { const l = leg("tokyo", "motosu"); assert.ok(!l.crow); near(l.km, 136, 30); });
test("tronçon vers un lieu ajouté : estimation marquée", () => { const l = leg("tokyo", "perso"); assert.ok(l.crow && l.est && l.km > 200); });
test("le ferry n'est jamais emprunté par un enchaînement", () => assert.ok(!leg("ise", "hamamatsu").ferry));

const asDays = t => Object.fromEntries(TEMPLATES[t].days.map((d, i) => ["j" + i, { pos: i * 10, ...d }]));
test("programme : chaque jour part de la nuit précédente", () => {
  const P = C.plan(asDays("alpes"), place, leg); assert.equal(P.length, 13);
  assert.deepEqual([P[0].from, P[0].km, P[2].from, P[2].st.at(-1)], [null, 0, "tokyo", "hakone"]); assert.equal(P[4].km, 173);
  assert.equal(P.reduce((s, d) => s + d.km, 0), 1145);
});
test("programme : le ferry compte en temps, pas en kilomètres", () => { const P = C.plan(asDays("boucle"), place, leg), d = P.find(x => x.st.includes("irago")); const f = d.legs.find(l => l.ferry); assert.ok(f.min === 55); assert.equal(d.km, d.legs.filter(l => !l.ferry).reduce((s, l) => s + l.km, 0)); });
test("programme : positions égales, ordre stable", () => { const P = C.plan({ b: { pos: 1, stops: [] }, a: { pos: 1, stops: [] } }, place, leg); assert.deepEqual(P.map(d => d.id), ["a", "b"]); });
test("modèles : tous les lieux existent et chaque jour a une nuit", () => { for (const t of Object.values(TEMPLATES)) for (const d of t.days) { assert.ok(d.stops.length && d.night, d.title); for (const s of d.stops) assert.ok(place(s), s); } });

test("dates : jour local, sans décalage de fuseau", () => { const d = C.dateAt("2027-05-15", 3); assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2027, 4, 18]); assert.equal(C.dateAt("n'importe quoi", 0), null); assert.equal(C.dateAt("2027-13-45", 0), null); });
test("caméra : le cadrage tient compte des panneaux", () => {
  assert.deepEqual(C.frame(1000, 800, { l: 400, r: 0, t: 0, b: 100 }), { w: 600, h: 700, cx: 700, cy: 350 });
  const m = C.frame(390, 700, { l: 0, r: 0, t: 0, b: 690 }); assert.ok(m.w > 0 && m.h >= 120);
});
test("lien Google Maps du jour", () => {
  const P = C.plan(asDays("alpes"), place, leg); const u = new URL(C.mapsUrl(P[4], place));
  assert.equal(u.origin, "https://www.google.com"); assert.equal(u.searchParams.get("destination"), "36.237,137.9695"); assert.equal(u.searchParams.get("waypoints"), "36.1035,138.196");
  assert.equal(C.mapsUrl({ legs: [], st: [] }, place), "");
});
test("tracés assez fins pour être suivis de près", () => {   // un tracé trop simplifié coupe les virages, donc raccourcit la route
  for (const [k, l] of Object.entries(LEGS)) if (!l.f && !l.e) { const r = C.track(C.decode(l.p)).len / l.km; assert.ok(r > .97 && r < 1.03, `${k} : ${(r * 100).toFixed(1)} % de la longueur réelle`); }
});
test("les nombres et leurs unités ne se coupent pas", () => { assert.equal(C.lie("vers 2 000 m, 30 km"), "vers 2\u00a0000\u00a0m, 30\u00a0km"); assert.equal(C.lie("le 4 mai, 3 jours"), "le 4 mai, 3 jours"); assert.equal(C.lie("de mi-novembre à mi-avril"), "de mi-\u2060novembre à mi-\u2060avril"); assert.equal(C.lie(null), ""); });
