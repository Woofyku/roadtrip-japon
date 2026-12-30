// Charge les données du site (scripts "window.X = ...") dans Node.
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "../../site");
const window = {}; const ctx = vm.createContext({ window });
for (const f of ["legs.js", "data.js", "tuiles/index.js", "estampes.js"].filter(f => fs.existsSync(path.join(dir, f)))) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx);
const OBJ = /return \{([^}]*)\}/.exec(fs.readFileSync(path.join(dir, "objets.js"), "utf8").split("\n").filter(l => /return \{ *moto/.test(l))[0] || "return {}")[1].split(",").map(x => x.trim().split(":")[0]);
// Couleurs de la carte, lues dans le moteur ; la signature dit avec lesquelles les images des lieux ont été tirées
const couleurs = () => Object.fromEntries([...fs.readFileSync(path.join(dir, "estampe.js"), "utf8").matchAll(/^ {4}(jour|soir|pays|nuit|paysnuit): \{([^}]*)\}/gm)].map(([, k, v]) => [k, Object.fromEntries([...v.matchAll(/(\w+): "([^"]*)"/g)].map(m => [m[1], m[2]]))]));
const signature = () => { const e = couleurs(); return require("crypto").createHash("sha1").update(JSON.stringify([e.jour, e.soir])).digest("hex").slice(0, 8); };
module.exports = { dir, OBJ, couleurs, signature, TIRAGE: window.TIRAGE, ...JSON.parse(JSON.stringify({ LEGS: window.LEGS, PLACES: window.PLACES, TEMPLATES: window.TEMPLATES, INFOS: window.INFOS, FORTS: window.FORTS || [], REPERES: window.REPERES, ESTAMPES: window.ESTAMPES, GRANDES: window.GRANDES || [], TUILES: window.TUILES })) };
