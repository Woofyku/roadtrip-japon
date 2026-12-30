// Charge les données du site (scripts "window.X = ...") dans Node.
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "../../site");
const window = {}; const ctx = vm.createContext({ window });
for (const f of ["legs.js", "data.js", "tuiles/index.js", "estampes.js"].filter(f => fs.existsSync(path.join(dir, f)))) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx);
const OBJ = /return \{([^}]*)\}/.exec(fs.readFileSync(path.join(dir, "objets.js"), "utf8").split("\n").filter(l => /return \{ *moto/.test(l))[0] || "return {}")[1].split(",").map(x => x.trim().split(":")[0]);
module.exports = { dir, OBJ, ...JSON.parse(JSON.stringify({ LEGS: window.LEGS, PLACES: window.PLACES, TEMPLATES: window.TEMPLATES, KANJI: window.KANJI, REPERES: window.REPERES, ESTAMPES: window.ESTAMPES, TUILES: window.TUILES })) };
