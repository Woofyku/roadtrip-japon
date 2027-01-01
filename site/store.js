// État du voyage et sa sauvegarde : base partagée, annulation, reprise après panne. Testé dans tests/integration.
// trip/meta {title,start,autonomie?,budget?{moto,niveau,taux,vol}} · days/<id> {pos,title,go,stops[],acts[{t,d,lat?,lon?,ok,min?,h?,ou?,prix?}],night,note,prix?,pluie?,virage?} · places/<id> {name,lat,lon} · carnet/<id du jour> {texte,photos[]}, voir carnet.js
(function (root, make) { typeof module !== "undefined" ? module.exports = { createStore: make(require("./core.js"), require("./carnet.js")) } : root.createStore = make(root.CORE, root.CARNET); })(this, (C, CARNET) => {
  const clone = o => JSON.parse(JSON.stringify(o));
  const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const flat = s => { const o = { "trip/meta": s.meta }; for (const k in s.days) o["days/" + k] = s.days[k]; for (const k in s.places) o["places/" + k] = s.places[k]; for (const k in s.carnet) o["carnet/" + k] = s.carnet[k]; return o; };
  const clean = { meta: m => ({ ...m, title: C.text(m?.title, 200), start: C.text(m?.start, 10) }), days: C.cleanDay, places: p => ({ name: C.text(p?.name, 200), lat: p?.lat ?? null, lon: p?.lon ?? null }), carnet: CARNET.clean };
  const KEY = "roadtrip-japon";

  return function createStore({ onChange, say, storage, typingDelay = 600, retryDelay = 4000 }) {
    const st = { S: { meta: {}, days: {}, places: {}, carnet: {} }, ready: false, local: false, carnet: false, morts: new Set(), get canUndo() { return history.length > 0; } };
    let base = clone(flat(st.S)), history = [], db = null, pumping = false, failing = false, typing = 0, lastKey = "", lastAt = 0;
    const queue = new Map(), busy = p => queue.has(p) || (!!typing && lastKey.startsWith(p + "|"));

    function sync() {
      clearTimeout(typing); typing = 0; const cur = flat(st.S);
      if (st.local) { base = clone(cur); try { storage?.setItem(KEY, JSON.stringify(st.S)); } catch (e) { say("Ce navigateur refuse d'enregistrer : tes changements seront perdus en fermant la page"); } return; }
      for (const k of new Set([...Object.keys(base), ...Object.keys(cur)])) if (!same(base[k], cur[k])) queue.set(k, cur[k] ? clone(cur[k]) : null);
      base = clone(cur); pump();
    }
    async function pump() {
      if (pumping || !db) return; pumping = true;
      while (queue.size) {
        const [k, v] = queue.entries().next().value;
        try { v ? await db.doc(k).set(v) : await db.doc(k).delete(); if (queue.get(k) === v) queue.delete(k); if (failing) { failing = false; say(""); } }
        catch (e) {
          if (e?.code === "unavailable" || e?.code === "resource_exhausted") { failing = true; say("Enregistrement en attente, nouvel essai dans quelques secondes"); setTimeout(() => { pumping = false; pump(); }, retryDelay); return; }
          queue.clear(); say(e?.code === "invalid_argument" ? "Tu peux consulter ce programme, mais pas le modifier avec ton accès" : "Le dernier changement n'a pas pu être enregistré. Recharge la page avant de continuer."); break;
        }
      }
      pumping = false;
    }
    // key regroupe les frappes d'un même champ : une seule écriture, une seule annulation
    st.change = (fn, key = "") => {
      if (!st.ready) return false; const now = Date.now();
      if (!key || key !== lastKey || now - lastAt > 4000) { history.push(clone(st.S)); if (history.length > 60) history.shift(); }
      if (typing && key !== lastKey) sync();
      lastKey = key; lastAt = now; fn(); clearTimeout(typing); typing = 0;
      key ? typing = setTimeout(sync, typingDelay) : sync(); onChange(key ? "typing" : "local"); return true;
    };
    st.undo = () => { if (!history.length) return; st.S = history.pop(); st.S.carnet = CARNET.sans(st.S.carnet, st.morts); lastKey = ""; sync(); onChange("local"); };
    st.flush = () => { if (st.ready && typing) sync(); };
    st.goLocal = () => {
      st.local = st.ready = st.carnet = true; try { const s = JSON.parse(storage?.getItem(KEY)); if (s?.days) { st.S = { meta: clean.meta(s.meta), days: {}, places: {}, carnet: {} }; for (const c of ["days", "places", "carnet"]) for (const [k, v] of Object.entries(s[c] || {})) st.S[c][k] = clean[c](v); } } catch (e) { /* sauvegarde illisible : on repart à vide */ }
      base = clone(flat(st.S)); onChange("ready");
    };
    st.connect = source => {
      db = source; const got = {};
      const dead = () => { st.ready = false; say("Connexion au programme perdue. Recharge la page pour continuer à le modifier."); onChange("remote"); };
      const recv = (part, snap, next) => {
        const before = clone(st.S), was = st.ready; st.S[part] = next(); if (!snap.metadata.fromCache) got[part] = true; if (got.carnet && !st.carnet) { st.carnet = true; if (st.ready) setTimeout(() => onChange("remote")); }
        const now = flat(st.S), nb = {}; for (const k of new Set([...Object.keys(now), ...Object.keys(base)])) { const v = busy(k) ? base[k] : now[k]; if (v) nb[k] = clone(v); } base = nb;
        if (got.meta && got.days && got.places) st.ready = true;
        const moved = !same(before, st.S); if (moved) history = [];   // modifié ailleurs : l'historique local ne vaut plus
        if (st.ready && !was) onChange("ready"); else if (moved) onChange("remote");
      };
      db.doc("trip/meta").onSnapshot(s => recv("meta", s, () => busy("trip/meta") || !s.exists ? st.S.meta : clean.meta(clone(s.data()))), dead);
      for (const c of ["days", "places", "carnet"]) db.collection(c).onSnapshot(s => recv(c, s, () => {
        const n = {}; for (const d of s.docs) { const v = busy(c + "/" + d.id) ? st.S[c][d.id] : clean[c](clone(d.data())); if (v) n[d.id] = v; }
        for (const k in st.S[c]) if (!Object.hasOwn(n, k) && busy(c + "/" + k)) n[k] = st.S[c][k]; return n;
      }), dead);
    };
    return st;
  };
});
