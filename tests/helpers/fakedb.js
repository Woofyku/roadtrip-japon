// Fausse base partagée, avec la même forme que claude.use("db"). Sert dans Node et dans le navigateur.
// fail(chemin) peut renvoyer un code d'erreur pour simuler une panne.
function makeFakeDb(seed = {}, { delay = 0, fail = () => null } = {}) {
  const docs = JSON.parse(JSON.stringify(seed)), subs = new Set(), writes = [];
  const wait = ms => new Promise(r => setTimeout(r, ms)), copy = v => JSON.parse(JSON.stringify(v));
  const snap = k => ({ id: k.split("/").pop(), exists: Object.hasOwn(docs, k), data: () => docs[k], metadata: { fromCache: false } });
  const list = c => ({ docs: Object.keys(docs).filter(k => k.startsWith(c + "/")).map(snap), metadata: { fromCache: false } });
  const fire = k => { for (const s of [...subs]) s(k); };
  const remote = (k, v) => { if (v) docs[k] = copy(v); else delete docs[k]; fire(k); };
  const put = async (k, v) => { await wait(delay); const code = fail(k); if (code) throw { code, message: code }; writes.push([k, v ? copy(v) : null]); remote(k, v); };
  const sub = (test, get, f) => { const s = k => test(k) && f(get()); subs.add(s); setTimeout(() => f(get()), delay); return () => subs.delete(s); };
  return {
    docs, writes, remote,
    db: {
      doc: k => ({ set: v => put(k, v), delete: () => put(k, null), get: async () => snap(k), onSnapshot: f => sub(x => x === k, () => snap(k), f) }),
      collection: c => ({ onSnapshot: f => sub(x => x.startsWith(c + "/"), () => list(c), f) })
    }
  };
}
if (typeof module !== "undefined") module.exports = { makeFakeDb };
