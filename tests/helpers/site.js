// Charge les données du site (scripts "window.X = ...") dans Node.
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "../../site");
const window = {}; const ctx = vm.createContext({ window });
for (const f of ["legs.js", "data.js"]) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx);
module.exports = { dir, ...JSON.parse(JSON.stringify({ LEGS: window.LEGS, PLACES: window.PLACES, TEMPLATES: window.TEMPLATES })) };
