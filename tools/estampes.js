// Tire l'image de chaque lieu avec le moteur de la page : node estampes.js [filtre] [part/total] [grandes], ou « fin » pour rassembler
// Écrit site/estampes/<clé>.webp (carré) et site/grandes/<clé>.webp (large, le temps fort de chaque jour), puis site/estampes.js quand tout est là. À relancer quand les couleurs de la carte changent (un test le rappelle).
// Demande Playwright (npm ci) et Python avec Pillow.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const S = path.join(__dirname, "../site"), { PLACES, TEMPLATES, FORTS, REPERES, signature, TIRAGE } = require("../tests/helpers/site.js"), C = require("../site/core.js"), out = path.join(S, "estampes"), brut = path.join(__dirname, "estampes-brut", signature());   // un dossier par jeu de couleurs
const [, , filtre = "", part = "0/1", format] = process.argv, large = format === "grandes", dossier = large ? brut + "-grandes" : brut, [k, n] = part.split("/").map(Number), slug = t => "a-" + t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);

// Point visé et cadrage : [distance km, angle au zénith, azimut en degrés ou "beau", soir 0..1]. Le reste est choisi par la page.
const CADRE = {
  motosu: [5.5, 1.42, 224, .75], kawaguchiko: [7, 1.42, 168, 0], hakone: [4, 1.43, 57, 0], "a-pagode-chureito": [2.2, 1.45, 157, 0], "a-torii-dans-le-lac-ashi": [2, 1.46, 40, 0], "a-rive-nord-ouest-du-lac-motosu": [2.6, 1.46, 238, 1], enoshima: [4, 1.44, 85, .3], "a-route-134-le-long-de-la-mer": [4, 1.42, 80, .2], dogashima: [5, 1.42, 100, 1], "a-coucher-de-soleil-a-dogashima": [3.4, 1.44, 80, 1],
  "a-okunoin-de-nuit": [1.8, 1.4, 40, 1], "a-golden-gai": [2.6, 1.3, 60, 1], "a-dotonbori": [2.6, 1.3, 20, 1], "a-bars-de-tenma": [3, 1.28, 200, 1], shuzenji: [3.6, 1.38, 200, 0]
};
// Format large : cadrages propres à quelques lieux, sinon ceux du carré
const CADRE_L = {};
const AUTRE = { kyoto: [34.9805, 135.7477] };   // montrer ce monument plutôt que le centre
const L = Object.entries(PLACES).map(([id, p]) => [id, p[1], p[2]]), vus = []; for (const t of Object.values(TEMPLATES)) for (const d of t.days) for (const a of d.acts) if ("lat" in a && !vus.some(v => C.hav([v[1], v[2]], [a.lat, a.lon]) < .25)) { const v = [slug(a.t), a.lat, a.lon]; vus.push(v); L.push(v); }
const GRANDES = FORTS.map(slug).filter(k => L.some(l => l[0] === k));

(async () => {
  if (filtre === "fin") return finir();   // rassemble des tirages faits en plusieurs parts
  fs.mkdirSync(dossier, { recursive: true }); fs.mkdirSync(out, { recursive: true }); const type = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };
  const srv = http.createServer((q, r) => { const f = path.join(S, decodeURI(q.url.split("?")[0])); if (!f.startsWith(S) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": type[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: large ? { width: 704, height: 352 } : { width: 528, height: 528 } }); p.on("pageerror", e => console.error("erreur", e.message)); await p.route(/fonts\.g/, r => r.abort());
  await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.locator("#load").waitFor({ state: "hidden", timeout: 60000 }); await p.addStyleTag({ content: "#app>*:not(#stage),#pins,#puck{display:none!important}" });
  await p.evaluate(([REP, large]) => { const m = ROADTRIP.map; m.setPad({ l: 0, t: 0, r: large ? 150 : 0, b: 0 }, true); m.setLines([]); m.moteur.qualite(3); m.tirage(true); }, [REPERES, large]);
  for (const [cle, la, lo] of L.filter(l => l[0].includes(filtre) && (!large || GRANDES.includes(l[0]))).filter((_, i) => i % n === k)) {
    const f = path.join(dossier, cle + ".png"); if (fs.existsSync(f) && !filtre) continue; const [lat, lon] = AUTRE[cle] || [la, lo], c = large && CADRE_L[cle] || CADRE[cle] || [], rep = REPERES.find(r => C.hav([r[1], r[2]], [lat, lon]) < 1.6), t0 = Date.now();
    await p.evaluate(([lat, lon, c, rep]) => ROADTRIP.map.portrait(rep ? rep[1] : lat, rep ? rep[2] : lon, { km: c[0] ?? (rep ? 2.6 : 6.5), pol: c[1], az: c[2] == null ? null : c[2] * Math.PI / 180, soir: c[3] || 0, repere: !!rep }), [lat, lon, c, rep || null]);
    await p.waitForFunction(() => ROADTRIP.map.view.pret, null, { timeout: 90000 }); await p.locator("#gl").screenshot({ path: f }); console.log(cle, ((Date.now() - t0) / 1000).toFixed(1) + " s");
  }
  await b.close(); srv.close(); if (n === 1) finir();
})();
function finir() {
  const reduire = (de, vers, w, h, q) => { fs.mkdirSync(vers, { recursive: true }); execFileSync("python3", ["-c", "import sys,glob,os\nfrom PIL import Image\nd,v,w,h,q=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:])\nfor f in glob.glob(d+'/*.png'):\n  Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS).save(os.path.join(v,os.path.basename(f)[:-4]+'.webp'),quality=q,method=6)", de, vers, w, h, q].map(String)); };
  reduire(brut, out, 264, 264, 72); reduire(brut + "-grandes", path.join(S, "grandes"), 640, 320, 74);
  const la = L.filter(l => fs.existsSync(path.join(out, l[0] + ".webp"))); fs.writeFileSync(path.join(S, "estampes.js"), "// Images des lieux, tirées par tools/estampes.js : [lat, lon] du point montré.\nwindow.ESTAMPES = {\n" + la.map(l => `  "${l[0]}": [${l[1]}, ${l[2]}]`).join(",\n") + `\n};\nwindow.TIRAGE = "${L.every(l => fs.existsSync(path.join(brut, l[0] + ".png"))) ? signature() : TIRAGE}";   // couleurs de la carte au moment du tirage\nwindow.GRANDES = ${JSON.stringify(GRANDES.filter(k => fs.existsSync(path.join(S, "grandes", k + ".webp"))))};   // celles qui existent aussi en format large\n`); console.log(la.length + "/" + L.length, "estampes");
}
