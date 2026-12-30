// Essence et fichiers GPS : le calcul, sans page.
const test = require("node:test"), assert = require("node:assert/strict"), { execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const C = require("../../site/core.js"), R = require("../../site/route.js"), { PLACES, LEGS, TEMPLATES, ESSENCE } = require("../helpers/site.js");
const place = C.places(PLACES, () => ({})), voyage = k => C.plan(Object.fromEntries(TEMPLATES[k].days.map((d, i) => ["j" + String(i).padStart(2, "0"), { ...d, pos: i }])), place, C.router(LEGS, place));
// Une route droite plein est : 0,01° de longitude à l'équateur fait 1,112 km
const K = 111.195, droite = (a, b, o = {}) => ({ a: "a", b: "b", km: b - a, min: b - a, pts: [[0, a / K], [0, b / K]], ferry: false, ...o }), jour = (id, legs, o = {}) => ({ id, legs, acts: [], st: [], km: legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), ...o }), pompes = (...km) => km.map(k => [0, k / K, "ENEOS"]);
const E = (P, S, a) => R.essence(P, S, a), rond = l => l.map(x => Math.round(x.km));

test("données : stations proches des routes, sans doublon, légères", () => {
  assert.ok(ESSENCE.length > 500 && ESSENCE.length < 1500); assert.equal(new Set(ESSENCE.map(s => s[0] + "," + s[1])).size, ESSENCE.length);
  for (const [lat, lon, m = "", h = ""] of ESSENCE) { assert.ok(lat > 33 && lat < 37.5 && lon > 134.5 && lon < 140.5); assert.match(m, /^[\w -]*$/); assert.match(h, /^(24\/7|\d{1,2}:\d\d-\d{1,2}:\d\d)?$/); }
});
test("les pleins gardent un cinquième du réservoir", () => {
  const e = E([jour("x", [droite(0, 300)])], pompes(50, 100, 150, 190, 230, 290), 200).get("x"); assert.deepEqual(rond(e.pleins), [150]); assert.equal(e.pleins[0].panne, false);
});
test("le réservoir se vide d'un jour à l'autre", () => {
  const P = [jour("x", [droite(0, 100)]), jour("pied", []), jour("y", [droite(100, 200)])], e = E(P, pompes(90, 120, 150, 180), 200); assert.deepEqual(rond(e.get("x").pleins), []); assert.deepEqual(rond(e.get("y").pleins), [50]); assert.deepEqual(e.get("pied"), { stations: [], pleins: [], trous: [] });
});
test("un tronçon plus long que l'autonomie est signalé", () => { const e = E([jour("x", [droite(0, 300)])], pompes(20, 280), 200).get("x"); assert.deepEqual(rond(e.pleins), [20, 280]); assert.equal(e.pleins[1].panne, true); assert.equal(e.trous[0].grave, true); });
test("sans aucune station, pas de boucle sans fin", () => { const e = E([jour("x", [droite(0, 900)])], [], 200).get("x"); assert.deepEqual(e.pleins, []); assert.equal(Math.round(e.trous[0].long), 900); });
test("longs trous : après quelle station, ou avant de partir", () => {
  const P = [jour("x", [droite(0, 100)]), jour("y", [droite(100, 200)])], e = E(P, pompes(10, 40, 96, 170, 199), 300); assert.deepEqual(e.get("x").trous.map(t => [Math.round(t.km), Math.round(t.long), t.veille]), [[40, 56, false]]);
  const t = e.get("y").trous; assert.equal(t.length, 1); assert.equal(t[0].veille, true); assert.equal(Math.round(t[0].fin), 70); assert.equal(Math.round(t[0].long), 74);
});
test("le ferry ne consomme rien", () => { const e = E([jour("x", [droite(0, 60), droite(60, 200, { ferry: true }), droite(200, 260)])], pompes(20, 50, 210, 240), 100).get("x"); assert.deepEqual(rond(e.stations), [20, 50, 70, 100]); assert.deepEqual(rond(e.pleins), [70]); assert.equal(e.trous.length, 0); });
test("rendre la moto avec le plein", () => { const e = E([jour("x", [droite(0, 60)], { acts: [{ t: "Rendre la moto" }] })], pompes(20, 55), 300).get("x"); assert.deepEqual(e.pleins.map(p => [Math.round(p.km), p.retour]), [[55, true]]); });
test("une station loin de la route ne compte pas", () => assert.equal(E([jour("x", [droite(0, 60)])], [[.01, .2]], 300).get("x").stations.length, 0));
test("autonomie : bornée, 250 km par défaut", () => { for (const [v, n] of [[undefined, 250], ["", 250], ["<b>", 250], [{}, 250], ["180", 180], [10, 80], [9999, 600]]) assert.equal(R.autonomie(v), n); });
test("le voyage réel : trous connus, jamais plus loin que la réserve", () => {
  const P = voyage("alpes"), e = E(P, ESSENCE, 250), trou = n => e.get(P[n - 1].id).trous.map(t => Math.round(t.long)); assert.ok(trou(5).some(x => x > 50), "Venus Line"); assert.ok(trou(9).some(x => x > 70), "sortie de Gujo"); assert.ok(e.get(P[8].id).trous.find(t => t.veille));
  let km = 0, plein = 0; for (const d of P) { const x = e.get(d.id); for (const p of x.pleins) { assert.ok(km + p.km - plein <= 200.01); plein = km + p.km; assert.equal(p.panne, false); } km += d.km; } assert.ok(P.some(d => e.get(d.id).pleins.some(p => p.retour)));
});
test("grand voyage : le calcul reste rapide", () => { const P = voyage("boucle"), t = process.hrtime.bigint(); E(P, ESSENCE, 250); assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 1500); });

test("GPX : tracé complet, étapes, visites et pleins", () => {
  const P = voyage("alpes"), d = P[3], g = R.gpx(d, place, { pleins: [{ s: [35.4, 138.7, "ENEOS"], km: 30 }] });
  assert.match(g, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<gpx version="1.1"[^>]+xmlns="http:\/\/www.topografix.com\/GPX\/1\/1"/); assert.equal((g.match(/<trkpt /g) || []).length, d.legs.reduce((s, l) => s + l.pts.length, 0) - d.legs.length + 1);
  for (const n of ["Hakone", "Pagode Chureito", "Lac Motosu", "Plein : ENEOS"]) assert.ok(g.includes(`<name>${n}</name>`), n); assert.ok(g.indexOf("<wpt") < g.indexOf("<trk>"));
  const p = /<trkpt lat="([\d.]+)" lon="([\d.]+)"/.exec(g); assert.ok(C.hav([+p[1], +p[2]], [place("hakone").lat, place("hakone").lon]) < 2);
});
test("GPX : le ferry coupe le tracé, un vol d'oiseau devient un itinéraire à recalculer", () => {
  const pl = () => ({ name: "x", lat: 0, lon: 0 }), g = R.gpx(jour("x", [droite(0, 10), droite(10, 20, { ferry: true }), droite(20, 30), droite(30, 40, { crow: true })], { n: 1, title: "T", from: "a", st: ["b"] }), pl, {}); assert.equal((g.match(/<trkseg>/g) || []).length, 2); assert.equal((g.match(/<trkpt /g) || []).length, 4); assert.equal((g.match(/<rtept /g) || []).length, 2); assert.ok(g.indexOf("<rte>") < g.indexOf("<trk>"));
});
test("GPX : textes hostiles échappés, caractères interdits retirés", () => { const g = R.gpx(jour("x", [droite(0, 10)], { n: 1, title: "a</name><x>&\u0000\u0008\ud800", from: "a", st: ["b"] }), () => ({ name: "<b>", lat: 0, lon: 0 }), {}); assert.doesNotMatch(g, /<x>|<b>|[\u0000-\u0008\ud800]/); execFileSync("python3", ["-c", "import sys,xml.dom.minidom as m;m.parseString(sys.stdin.buffer.read())"], { input: g }); });
test("nom de fichier simple", () => { assert.equal(R.fichier({ n: 4, title: "Tourner autour du Fuji" }), "jour-04-tourner-autour-du-fuji"); assert.equal(R.fichier({ n: 12, title: "../É/ ??" }), "jour-12-e"); assert.equal(R.fichier({ n: 1, title: "" }), "jour-01"); });
test("zip lisible par un vrai outil", () => {
  const z = R.zip([["jour-01.gpx", "é".repeat(50)], ["b.gpx", "deux"]]), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "zip-")), "t.zip"); fs.writeFileSync(f, z);
  const o = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('|'.join(n+'='+z.read(n).decode() for n in z.namelist()))", f], { env: { ...process.env, PYTHONIOENCODING: "utf-8" } }).toString().trim(); assert.equal(o, `jour-01.gpx=${"é".repeat(50)}|b.gpx=deux`);
});
