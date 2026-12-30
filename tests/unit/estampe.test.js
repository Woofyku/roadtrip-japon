// La carte : lieux proches, monuments, tuiles de relief, défauts de rendu corrigés.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const C = require("../../site/core.js"), { LEGS, REPERES, TUILES, OBJ, dir } = require("../helpers/site.js");

test("lieu le plus proche, dans un rayon", () => { const d = { a: [35, 135], b: [35.01, 135], c: [36, 136] }; assert.equal(C.proche(d, 35.009, 135, 4), "b"); assert.equal(C.proche(d, 37, 135, 4), null); assert.equal(C.proche({}, 35, 135, 4), null); });
test("repères : objets connus, posés sur la carte", () => { for (const [t, la, lo] of REPERES) { assert.ok(OBJ.includes(t), t); assert.ok(la > 33.3 && la < 37.2 && lo > 134.4 && lo < 140.2, t); } });
test("chaque tuile annoncée existe", () => assert.deepEqual(fs.readdirSync(path.join(dir, "tuiles")).filter(f => f.endsWith(".webp")).map(f => f.slice(0, -5)).sort(), [...TUILES].sort()));
test("les routes connues ont leur relief fin", () => {
  const T = { x0: .8736, y0: .38906 }; const t = require("vm").createContext({ window: {} }); require("vm").runInContext(fs.readFileSync(path.join(dir, "terrain.js"), "utf8"), t); Object.assign(T, t.window.TERRAIN); const S = new Set(TUILES), GX = 2 * 4333 / 504, GY = 2 * 3299 / 504; let n = 0, ok = 0;
  for (const l of Object.values(LEGS)) for (const [la, lo] of C.decode(l.p)) { const u = ((lo + 180) / 360 - T.x0) / (T.x1 - T.x0), v = ((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 - T.y0) / (T.y1 - T.y0); n++; if (S.has(Math.floor(u * GX) + "_" + Math.floor(v * GY))) ok++; } assert.ok(ok / n > .995, ok / n);
});
test("moteur : deux défauts de rendu corrigés ne reviennent pas", () => {
  const src = fs.readFileSync(path.join(dir, "estampe.js"), "utf8"); assert.doesNotMatch(/moto = semis\(.*$/m.exec(src)[0], /polygonOffset/, "un décalage de profondeur laissait voir les faces cachées de la moto");
  assert.match(/\/\/ Courbes de niveau[^]*?c=mix.*$/m.exec(src)[0], /normalize\(cameraPosition-vP\)\.y/, "de profil, les courbes de niveau rayaient les montagnes");
});
