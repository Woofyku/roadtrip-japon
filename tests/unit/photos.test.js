// Photos : une vraie photo par lieu, libre de droits, créditée, légère, et la bonne pour chaque activité.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const C = require("../../site/core.js"), { PLACES, LEGS, TEMPLATES, FORTS, PHOTOS, dir } = require("../helpers/site.js");
const place = C.places(PLACES, () => ({ xsenso: { name: "Asakusa", lat: 35.713, lon: 139.796 }, xloin: { name: "Loin", lat: 36.9, lon: 134.6 } })), PH = C.photos(PHOTOS), fort = a => FORTS.includes(a.t);
const plan = k => C.plan(Object.fromEntries(TEMPLATES[k].days.map((d, i) => ["d" + String(i).padStart(2, "0"), { pos: i, ...d }])), place, C.router(LEGS, place)), actes = [...new Map(Object.values(TEMPLATES).flatMap(t => t.days.flatMap(d => d.acts)).map(a => [a.t, a])).values()];

test("chaque activité qui a un lieu a sa photo", () => assert.deepEqual(actes.filter(a => "lat" in a && !PH.act(a)).map(a => a.t), []));
test("chaque lieu du catalogue a sa photo", () => assert.deepEqual(Object.keys(PLACES).filter(id => !PH.lieu(id, place(id))), []));
test("une activité renommée garde la photo de son endroit, une activité ailleurs n'en reçoit pas", () => {
  const a = actes.find(a => a.t === "Senso-ji"); assert.equal(PH.act({ ...a, t: "Le temple au lever du jour" }), PH.act(a)); assert.equal(PH.act({ t: "Autre chose", lat: a.lat + .02, lon: a.lon }), null); assert.equal(PH.act({ t: "Acheter une carte SIM" }), null); assert.equal(PH.act({ t: "constructor" }), null);
});
test("une étape ajoutée à la main prend la photo du lieu connu le plus proche, ou rien", () => { assert.equal(PH.lieu("xsenso", place("xsenso")), PH.act({ t: "Senso-ji" })); assert.equal(PH.lieu("xloin", place("xloin")), null); assert.equal(PH.lieu("inconnu", null), null); });
test("la photo d'un jour est celle de son temps fort, jamais deux fois la même", () => {
  for (const k in TEMPLATES) { const P = plan(k), j = PH.jours(P, place, fort), v = P.map(d => j[d.id]); assert.equal(new Set(v).size, P.length, k); assert.ok(v.every(Boolean)); for (const d of P) assert.ok(d.acts.filter(fort).some(a => PH.act(a) === j[d.id]), d.title); }
});
test("jour sans rien : pas de photo, pas d'erreur", () => assert.deepEqual(PH.jours([{ id: "x", st: [], acts: [{ t: "a" }] }], place, fort), { x: null }));
test("chaque photo existe en grand et en vignette, légère, et aucune n'est oubliée", () => {
  const cles = Object.keys(PHOTOS).map(k => k + ".webp").sort(); assert.ok(cles.length > 50); for (const [d, max] of [["photos", 110e3], ["photos/p", 30e3]]) { const f = fs.readdirSync(path.join(dir, d)).filter(f => f.endsWith(".webp")).sort(); assert.deepEqual(f, cles, d); for (const x of f) assert.ok(fs.statSync(path.join(dir, d, x)).size < max, d + "/" + x); }
});
test("chaque photo est libre et créditée : auteur, licence et page d'origine", () => {
  for (const [k, p] of Object.entries(PHOTOS)) { assert.ok(p.a && !/[<>]/.test(p.a), k + " auteur"); assert.match(p.l, /^(CC0|Domaine public|CC BY(-SA)? \d\.\d( [a-z]{2})?)$/, k); if (/^CC/.test(p.l)) assert.match(p.u, /^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//, k); assert.match(p.s, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s"'<>]+$/, k); assert.ok(p.d?.length > 5, k + " description"); }
});
