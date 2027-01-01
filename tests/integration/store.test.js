// Le magasin branché sur une fausse base partagée : deux personnes peuvent modifier le même programme.
const test = require("node:test"), assert = require("node:assert/strict");
const { createStore } = require("../../site/store.js"), { makeFakeDb } = require("../helpers/fakedb.js"), { TEMPLATES } = require("../helpers/site.js");
const wait = ms => new Promise(r => setTimeout(r, ms));
const seed = () => ({ "trip/meta": { title: "Essai", start: "2027-05-15" }, "days/a": { pos: 10, title: "Un", stops: ["tokyo"], acts: [], night: "", note: "" }, "days/b": { pos: 20, title: "Deux", stops: ["hakone"], acts: [], night: "", note: "" } });
async function open(data = seed(), opt) { const f = makeFakeDb(data, opt), log = [], says = []; const st = createStore({ onChange: k => log.push(k), say: t => says.push(t), typingDelay: 20, retryDelay: 20 }); st.connect(f.db); await wait(15); return { ...f, st, log, says }; }

test("ouvrir ne réécrit rien", async () => { const o = await open(); assert.ok(o.st.ready); assert.equal(o.writes.length, 0); assert.equal(o.st.S.days.a.title, "Un"); });
test("base vide : prêt, sans programme, rien n'est écrit", async () => { const o = await open({}); assert.ok(o.st.ready); assert.equal(Object.keys(o.st.S.days).length, 0); assert.equal(o.writes.length, 0); });
test("une modification n'écrit que le jour touché", async () => { const o = await open(); o.st.change(() => o.st.S.days.a.title = "Un bis"); await wait(20); assert.deepEqual(o.writes.map(w => w[0]), ["days/a"]); assert.equal(o.docs["days/a"].title, "Un bis"); });
test("les frappes sont regroupées en une écriture et une annulation", async () => {
  const o = await open(); for (const t of ["B", "Bo", "Bon"]) o.st.change(() => o.st.S.days.a.title = t, "days/a|title"); await wait(50);
  assert.equal(o.writes.length, 1); o.st.undo(); await wait(20); assert.equal(o.docs["days/a"].title, "Un"); assert.ok(!o.st.canUndo);
});
test("supprimer puis annuler restaure le jour", async () => { const o = await open(); o.st.change(() => delete o.st.S.days.b); await wait(20); assert.ok(!o.docs["days/b"]); o.st.undo(); await wait(20); assert.equal(o.docs["days/b"].title, "Deux"); });
test("une modification venue d'ailleurs arrive et vide l'historique local", async () => { const o = await open(); o.st.change(() => o.st.S.days.a.title = "X"); await wait(20); o.remote("days/b", { ...seed()["days/b"], title: "Par Claude" }); assert.equal(o.st.S.days.b.title, "Par Claude"); assert.ok(!o.st.canUndo); assert.equal(o.log.at(-1), "remote"); });
test("régression : une frappe en cours survit à une modification distante", async () => {
  const o = await open(); o.st.change(() => o.st.S.days.a.note = "abc", "days/a|note"); o.remote("days/b", { ...seed()["days/b"], title: "Ailleurs" }); await wait(50);
  assert.equal(o.docs["days/a"].note, "abc"); assert.equal(o.docs["days/b"].title, "Ailleurs");
});
test("panne passagère : nouvel essai, rien n'est perdu", async () => { let n = 0; const o = await open(seed(), { fail: () => n++ < 2 ? "unavailable" : null }); o.st.change(() => o.st.S.days.a.title = "Tenace"); await wait(120); assert.equal(o.docs["days/a"].title, "Tenace"); assert.ok(o.says.some(s => /attente/.test(s))); assert.equal(o.says.at(-1), ""); });
test("accès en lecture seule : message clair, pas de boucle", async () => { let n = 0; const o = await open(seed(), { fail: () => (n++, "invalid_argument") }); o.st.change(() => o.st.S.days.a.title = "Non"); await wait(80); assert.equal(n, 1); assert.match(o.says.at(-1), /consulter/); });
test("remplacer par un modèle, puis annuler", async () => {
  const o = await open(); o.st.change(() => { o.st.S.days = Object.fromEntries(TEMPLATES.boucle.days.map((d, i) => ["n" + i, { pos: i, ...d }])); }); await wait(80);
  assert.equal(Object.keys(o.docs).filter(k => k.startsWith("days/")).length, 18); o.st.undo(); await wait(80); assert.deepEqual(Object.keys(o.docs).filter(k => k.startsWith("days/")).sort(), ["days/a", "days/b"]);
});
test("deux personnes : chacune voit la modification de l'autre", async () => {
  const f = makeFakeDb(seed()), mk = () => { const s = createStore({ onChange() { }, say() { }, typingDelay: 10 }); s.connect(f.db); return s; }; const A = mk(), B = mk(); await wait(15);
  A.change(() => A.S.days.a.title = "De A"); await wait(15); B.change(() => B.S.days.b.title = "De B"); await wait(15); assert.equal(B.S.days.a.title, "De A"); assert.equal(A.S.days.b.title, "De B"); assert.equal(f.writes.length, 2);
});
test("document hostile dans la base : nettoyé à la lecture", async () => { const o = await open({ ...seed(), "days/z": { pos: "?", stops: 3, acts: "non" }, "places/x": { name: "<b>", lat: "1e999", lon: 0 } }); assert.deepEqual(o.st.S.days.z.acts, []); assert.deepEqual(o.st.S.days.z.stops, []); assert.equal(o.writes.length, 0); });
test("sans base : garde tout dans le navigateur", () => { const mem = {}; const storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v }; const s = createStore({ onChange() { }, say() { }, storage }); s.goLocal(); s.change(() => s.S.days.q = { pos: 1, title: "Local", stops: [], acts: [] }); const s2 = createStore({ onChange() { }, say() { }, storage }); s2.goLocal(); assert.equal(s2.S.days.q.title, "Local"); });
test("sauvegarde locale illisible : on repart proprement", () => { const s = createStore({ onChange() { }, say() { }, storage: { getItem: () => "{cassé", setItem() { } } }); s.goLocal(); assert.ok(s.ready); assert.deepEqual(s.S.days, {}); });
const PHOTO = n => ({ id: String(n).padStart(32, "b"), mini: String(n + 50).padStart(32, "b"), l: 4, h: 3 });
test("carnet : écrire un jour n'écrit que sa page, et le programme ne bouge pas", async () => { const o = await open(); assert.ok(o.st.carnet); o.st.change(() => o.st.S.carnet.a = { texte: "Brume", photos: [] }); await wait(20); assert.deepEqual(o.writes, [["carnet/a", { texte: "Brume", photos: [] }]]); o.st.undo(); await wait(20); assert.ok(!o.docs["carnet/a"]); });
test("carnet : relu à l'ouverture, nettoyé, et gardé quand le jour est supprimé", async () => { const o = await open({ ...seed(), "carnet/a": { texte: "Là", photos: [PHOTO(1), { id: "../x" }] } }); assert.equal(o.st.S.carnet.a.photos.length, 1); assert.equal(o.writes.length, 0); o.st.change(() => delete o.st.S.days.a); await wait(20); assert.equal(o.docs["carnet/a"].texte, "Là"); });
test("carnet : annuler après avoir effacé une photo ne la ramène pas", async () => {
  const o = await open({ ...seed(), "carnet/a": { texte: "Là", photos: [PHOTO(1), PHOTO(2)] } }); o.st.change(() => o.st.S.days.a.title = "X"); o.st.morts.add(PHOTO(1).id); o.st.change(() => o.st.S.carnet.a = { texte: "Là", photos: [PHOTO(2)] }); o.st.undo(); await wait(20); assert.deepEqual(o.docs["carnet/a"].photos, [PHOTO(2)]);
});
test("carnet : gardé dans le navigateur sans base", () => { const mem = {}, storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v }, mk = () => { const s = createStore({ onChange() { }, say() { }, storage }); s.goLocal(); return s; }; const s = mk(); s.change(() => s.S.carnet.q = { texte: "Local", photos: [] }); s.change(() => s.S.days.q = { pos: 1, title: "", stops: [], acts: [] }); assert.equal(mk().S.carnet.q.texte, "Local"); });
