// Ce que les écrans calculent sans page : choix de l'image de chaque jour, monuments, fichiers annoncés.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const C = require("../../site/core.js"), { PLACES, LEGS, TEMPLATES, FORTS, REPERES, ESTAMPES, GRANDES, TUILES, OBJ, dir } = require("../helpers/site.js");
const place = C.places(PLACES, () => ({})), asDays = k => Object.fromEntries(TEMPLATES[k].days.map((d, i) => ["d" + String(i).padStart(2, "0"), { pos: i, ...d }]));

test("lieu le plus proche, dans un rayon", () => { const d = { a: [35, 135], b: [35.01, 135], c: [36, 136] }; assert.equal(C.proche(d, 35.009, 135, 4), "b"); assert.equal(C.proche(d, 37, 135, 4), null); assert.equal(C.proche({}, 35, 135, 4), null); });
test("une image différente pour chaque jour passé au même endroit", () => {
  const P = C.plan(asDays("alpes"), place, C.router(LEGS, place)), a = C.affiches(P, ESTAMPES, place, 5); assert.equal(Object.keys(a).length, 13); assert.ok(Object.values(a).every(Boolean), JSON.stringify(a)); assert.equal(new Set(Object.values(a)).size, 13);
});
test("deux jours au même endroit montrent deux monuments", () => {
  const P = C.plan(asDays("alpes"), place, C.router(LEGS, place)), a = C.affiches(P, ESTAMPES, place, 5, REPERES), v = P.map(d => a[d.id]); assert.equal(new Set(v).size, 13); assert.equal(v[11], "osaka"); assert.equal(v[12], "a-chateau-d-osaka");
});
test("jour sans lieu connu : pas d'image, pas d'erreur", () => assert.deepEqual(C.affiches([{ id: "x", st: [], acts: [{ t: "a" }] }], ESTAMPES, place, 5), { x: null }));
test("chaque lieu du catalogue a son image", () => { for (const id in PLACES) { assert.ok(C.proche(ESTAMPES, PLACES[id][1], PLACES[id][2], 5), id); } });
test("repères : objets connus, posés sur la carte", () => { for (const [t, la, lo] of REPERES) { assert.ok(OBJ.includes(t), t); assert.ok(la > 33.3 && la < 37.2 && lo > 134.4 && lo < 140.2, t); } });
test("chaque image annoncée existe, légère, et aucune n'est oubliée", () => { const f = fs.readdirSync(path.join(dir, "estampes")); assert.deepEqual(f.sort(), Object.keys(ESTAMPES).map(k => k + ".webp").sort()); for (const x of f) assert.ok(fs.statSync(path.join(dir, "estampes", x)).size < 45e3, x); });
test("le temps fort de chaque jour a sa grande image, légère, et aucune n'est oubliée", () => {
  const f = fs.readdirSync(path.join(dir, "grandes")); assert.deepEqual(f.sort(), GRANDES.map(k => k + ".webp").sort()); for (const x of f) assert.ok(fs.statSync(path.join(dir, "grandes", x)).size < 80e3, x);
  for (const t of Object.values(TEMPLATES)) for (const d of t.days) { const a = d.acts.find(a => FORTS.includes(a.t)), k = C.proche(ESTAMPES, a.lat, a.lon, 4); assert.ok(GRANDES.includes(k), `${d.title} : ${k}`); }
});
test("chaque tuile annoncée existe", () => assert.deepEqual(fs.readdirSync(path.join(dir, "tuiles")).filter(f => f.endsWith(".webp")).map(f => f.slice(0, -5)).sort(), [...TUILES].sort()));
test("les routes connues ont leur relief fin", () => {
  const T = { x0: .8736, y0: .38906 }; const t = require("vm").createContext({ window: {} }); require("vm").runInContext(fs.readFileSync(path.join(dir, "terrain.js"), "utf8"), t); Object.assign(T, t.window.TERRAIN); const S = new Set(TUILES), GX = 2 * 4333 / 504, GY = 2 * 3299 / 504; let n = 0, ok = 0;
  for (const l of Object.values(LEGS)) for (const [la, lo] of C.decode(l.p)) { const u = ((lo + 180) / 360 - T.x0) / (T.x1 - T.x0), v = ((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 - T.y0) / (T.y1 - T.y0); n++; if (S.has(Math.floor(u * GX) + "_" + Math.floor(v * GY))) ok++; } assert.ok(ok / n > .995, ok / n);
});
test("moteur : deux défauts de rendu corrigés ne reviennent pas", () => {
  const src = fs.readFileSync(path.join(dir, "estampe.js"), "utf8"); assert.doesNotMatch(/moto = semis\(.*$/m.exec(src)[0], /polygonOffset/, "un décalage de profondeur laissait voir les faces cachées de la moto");
  assert.match(/\/\/ Courbes de niveau[^]*?c=mix.*$/m.exec(src)[0], /normalize\(cameraPosition-vP\)\.y/, "de profil, les courbes de niveau rayaient les montagnes");
});
