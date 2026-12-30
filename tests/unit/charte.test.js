// Charte « Plein air » : lisible de jour comme de nuit, une police d'interface, une seule couleur de route partout.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const { dir, couleurs, signature, TIRAGE } = require("../helpers/site.js"), lire = f => fs.readFileSync(path.join(dir, f), "utf8"), css = lire("style.css"), page = lire("index.html");
const V = {}; for (const [, k, a, b] of css.matchAll(/--([\w-]+):(?:light-dark\((#[0-9a-f]{3,8}),(#[0-9a-f]{3,8})\)|#[0-9a-f]{3,8}(?=[;}]))/g)) V[k] ??= a ? [a, b] : Array(2).fill(new RegExp(`--${k}:(#[0-9a-f]+)`).exec(css)[1]);
const lum = h => { h = h.slice(1); if (h.length < 6) h = [...h].map(c => c + c).join(""); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

for (const [i, theme] of ["clair", "sombre"].entries()) test(`textes lisibles, thème ${theme}`, () => {
  for (const [t, f] of [["encre", "papier"], ["moyen", "papier"], ["pale", "papier"], ["accent", "papier"], ["encre", "creux"], ["moyen", "creux"], ["blanc", "vert"], ["blanc", "vert-f"], ["blanc", "pastille"]]) { assert.ok(V[t] && V[f], t + "/" + f); const c = contraste(V[t][i], V[f][i]); assert.ok(c >= 4.5, `${t} sur ${f} : ${c.toFixed(2)}`); }
  for (const k of ["route", "contour"]) assert.ok(contraste(V[k][i], V.papier[i]) >= 3, k + " se voit sur le fond");
});
test("une police d'interface, une pour le japonais, rien de calligraphique", () => {
  assert.doesNotMatch(css + page, /mincho|(?<!sans-)serif/i); assert.deepEqual([...page.matchAll(/family=([^:&"]+)/g)].map(m => m[1]), ["Instrument+Sans", "Zen+Kaku+Gothic+New"]); assert.match(css, /\[lang=ja\]\{font-family:"Zen Kaku Gothic New"/);
});
test("aucun texte à la verticale, aucune majuscule forcée", () => assert.doesNotMatch(css, /writing-mode|text-transform/));
test("graisses 400 à 600", () => { for (const [, g] of css.matchAll(/font(?:-weight)?:(\d{3})/g)) assert.ok(+g <= 600, g); });
test("la route a la même couleur sur la carte, la mini-carte et le profil", () => { assert.equal(couleurs().jour.iRoute, V.route[0]); assert.equal(couleurs().nuit.iRoute, V.route[1]); assert.doesNotMatch(lire("map.js"), /#[0-9a-f]{6}/i); });
test("chaque heure de la carte a toutes ses couleurs", () => { const e = couleurs(), k = Object.keys(e.jour).sort(); assert.ok(k.length > 15); for (const h of ["soir", "nuit"]) assert.deepEqual(Object.keys(e[h]).sort(), k, h); for (const p in e) for (const [n, v] of Object.entries(e[p])) { assert.ok(k.includes(n), p + "." + n); assert.match(v, /^#[0-9a-f]{6}$/, p + "." + n); } });
test("les images des lieux sont tirées avec les couleurs actuelles", () => assert.equal(TIRAGE, signature(), "relancer tools/estampes.js"));
