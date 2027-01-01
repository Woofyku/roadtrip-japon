// Données hostiles : la base est partagée, donc rien de ce qu'elle contient n'est de confiance.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const C = require("../../site/core.js"), { PLACES, LEGS, INFOS, dir } = require("../helpers/site.js");
const root = path.join(__dirname, "../..");

test("échappement HTML complet", () => assert.equal(C.esc(`<img src=x onerror="a('b')">&`), "&#60;img src=x onerror=&#34;a(&#39;b&#39;)&#34;&#62;&#38;"));
test("échappement : valeurs non textuelles", () => { assert.equal(C.esc(null), ""); assert.equal(C.esc({ toString: () => "<b>" }), "&#60;b&#62;"); });
test("identifiants piégés : jamais un membre d'Object", () => {
  const place = C.places(PLACES, () => ({})); for (const id of ["__proto__", "constructor", "toString", "hasOwnProperty", 5, null, {}, ["tokyo"]]) assert.equal(place(id), null, String(id));
});
test("coordonnées absurdes rejetées", () => { const mk = (lat, lon) => C.places({}, () => ({ x: { name: "x", lat, lon } }))("x"); for (const [a, b] of [[NaN, 1], ["<b>", 1], [91, 0], [0, 181], [Infinity, 0], [null, null], [undefined, 3], ["", ""]]) assert.equal(mk(a, b), null, `${a},${b}`); });
test("jour malformé ramené à une forme sûre", () => {
  const d = C.cleanDay({ pos: "abc", title: { a: 1 }, stops: "tokyo", acts: [null, 3, { t: 5, d: ["x"], lat: "zz", lon: 1, ok: "oui" }], night: 12, note: undefined });
  assert.deepEqual(d, { pos: 0, title: "", stops: [], acts: [{ t: "5", d: "", ok: true }], night: "12", note: "" });
  assert.deepEqual(C.cleanDay(null).stops, []); assert.equal(C.cleanDay({ title: "x".repeat(9999) }).title.length, 2000);
  assert.equal(C.cleanDay({ acts: Array(5000).fill({ t: "a" }) }).acts.length, 200);
});
test("lien Google Maps : une coordonnée ne peut pas injecter de paramètre", () => {
  const place = C.places({}, () => ({ x: { name: "x", lat: "35&destination=evil", lon: 1 }, y: { name: "y", lat: "35.1", lon: "139" } }));
  const P = C.plan({ a: { pos: 1, stops: ["x", "y"] } }, place, C.router(LEGS, place)); assert.equal(C.mapsUrl(P[0], place), "https://www.google.com/maps/search/?api=1&query=35.1,139");
});

const ours = ["index.html", "core.js", "store.js", "map.js", "app.js", "icons.js", "data.js", "estampe.js", "objets.js", "photos.js", "essence.js", "route.js", "prix.js", "budget.js", "abris.js", "pluie.js", "virages.js", "detour.js", "carnet.js", "tuiles/index.js", "style.css"].map(f => [f, fs.readFileSync(path.join(dir, f), "utf8")]);
test("code du site : ni eval, ni document.write, ni gestionnaire en ligne", () => { for (const [f, s] of ours) { assert.doesNotMatch(s, /\beval\s*\(|new Function|document\.write|javascript:/, f); if (f === "index.html") assert.doesNotMatch(s, /\son[a-z]+=/i); } });
test("code du site : seules des adresses prévues", () => {
  const ok = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.google\.com|www\.openstreetmap\.org|www\.jma\.go\.jp|x\.com)$|^http:\/\/www\.w3\.org$/, sources = Object.values(INFOS).map(i => i.src);   // les sources des horaires ne sont que des liens
  for (const u of sources) assert.match(u, /^https:\/\/[a-z0-9.-]+\/[^\s"'<>]*$/);
  for (const [f, s] of ours) { const reste = f === "route.js" ? s.replace("http://www.topografix.com/GPX/1/1", "") : f === "photos.js" ? s.replace(/"https:\/\/(commons\.wikimedia\.org\/wiki\/File:|creativecommons\.org\/)[^\s"'<>]*"/g, "") : f === "virages.js" ? s.replace(/"src": "https:\/\/[a-z0-9.-]+\/[^\s"'<>]*"/g, "") : f === "prix.js" || f === "abris.js" ? s.replace(/src: "https:\/\/[a-z0-9.-]+\/[^\s"'<>]*"/g, "") : f === "data.js" ? sources.reduce((t, u) => t.replace(`src: "${u}"`, ""), s) : s; for (const m of reste.match(/https?:\/\/[\w.-]+/g) || []) assert.match(m, ok, f); }
});
test("bibliothèque 3D : fichiers d'origine, non modifiés", () => {
  const sha = f => require("crypto").createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"), known = require("./vendor.json");
  for (const f in known) assert.equal(sha(f), known[f], f);
});
test("dépôt : aucun secret suivi par git", () => {
  const files = execSync("git ls-files", { cwd: root }).toString().trim().split("\n"); assert.ok(!files.some(f => /(^|\/)\.env|\.pem$|id_rsa|credentials/i.test(f)));
  const bad = /AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY/;
  for (const f of files) if (/\.(js|json|html|md|py|yml)$/.test(f) && !/three\.min/.test(f) && fs.existsSync(path.join(root, f))) assert.doesNotMatch(fs.readFileSync(path.join(root, f), "utf8"), bad, f);
});
