// Programme du voyage : état, sauvegarde partagée (db), panneau d'édition, liaison avec la carte.
// Base : trip/meta {title,start} · days/<id> {pos,title,stops[],acts[{t,d,lat?,lon?,ok}],night,note} · places/<id> {name,lat,lon}
{
  const $ = i => document.getElementById(i);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = o => JSON.parse(JSON.stringify(o));
  const sorted = v => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : Array.isArray(v) ? v.map(sorted) : v;
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const shield = n => `<span class="shield"><svg viewBox="0 0 34 32" aria-hidden="true"><path d="M17 1.500C24 1.500 29 2.500 31 4c2 1.700 2 5 0 9.500-3 7-7.500 13-11 16.200-1.800 1.600-4.200 1.600-6 0C10.500 26.500 6 20.500 3 13.500 1 9 1 5.700 3 4c2-1.500 7-2.500 14-2.500z" fill="#0b4da2" stroke="#fff" stroke-width="2.200"/></svg><span>${n}</span></span>`;

  let S = { meta: {}, days: {}, places: {} }, sel = null, ideas = false, picking = null, ready = false, db = null, local = false, undoStack = [];
  const days = () => Object.entries(S.days).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1));
  const place = id => { const c = S.places[id]; if (c) return { name: c.name, lat: +c.lat, lon: +c.lon, info: "Lieu ajouté" }; const p = PLACES[id]; return p && { name: p[0], lat: p[1], lon: p[2], info: p[3] }; };
  const stopsOf = d => (Array.isArray(d.stops) ? d.stops : []).filter(place);
  const actsOf = d => Array.isArray(d.acts) ? d.acts : [];

  // ---------- Tronçons ----------
  const dec = s => { const o = []; let i = 0, a = 0, b = 0; const nx = () => { let r = 0, sh = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << sh; sh += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += nx(); b += nx(); o.push([a / 1e5, b / 1e5]); } return o; };
  const hav = (a, b) => { const r = Math.PI / 180, d = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(d)); };
  const net = {}; for (const [k, l] of Object.entries(LEGS)) { const [a, b] = k.split(">"); (net[a] ??= []).push([b, k, false, l]); (net[b] ??= []).push([a, k, true, l]); }
  const cache = {};
  const known = (a, b) => { for (const [n, k, rev, l] of net[a] || []) if (n === b) { const p = dec(l.p); return { km: l.km, min: l.min, pts: rev ? p.reverse() : p, ferry: !!l.f, est: !!l.e }; } };
  function leg(a, b) {
    const A = place(a), B = place(b), key = [a, b, A.lat, B.lat, A.lon, B.lon].join(); if (cache[key]) return cache[key];
    let r = known(a, b);
    if (!r) {   // enchaînement de tronçons connus (sans ferry) s'il ne fait pas trop de détour
      const h = hav([A.lat, A.lon], [B.lat, B.lon]), dist = { [a]: 0 }, from = {}, todo = new Set([a]);
      while (todo.size) { let u = null; for (const x of todo) if (u === null || dist[x] < dist[u]) u = x; todo.delete(u); if (u === b) break; for (const [n, , , l] of net[u] || []) if (!l.f && dist[u] + l.km < (dist[n] ?? 1e9)) { dist[n] = dist[u] + l.km; from[n] = u; todo.add(n); } }
      if (dist[b] && dist[b] < h * 1.9 + 15) { const path = [b]; while (path[0] !== a) path.unshift(from[path[0]]); const ls = path.slice(1).map((n, i) => known(path[i], n)); r = { km: ls.reduce((s, l) => s + l.km, 0), min: ls.reduce((s, l) => s + l.min, 0), pts: ls.flatMap(l => l.pts), est: ls.some(l => l.est) }; }
      else { const km = Math.round(h * 1.4); r = { km, min: Math.round(km / 42 * 60), pts: [[A.lat, A.lon], [B.lat, B.lon]], est: true, crow: true }; }
    }
    return cache[key] = r;
  }
  function plan() {   // chaque jour avec son départ, ses tronçons et ses totaux
    let prev = null;
    return days().map((d, i) => {
      const st = stopsOf(d), chain = prev && st.length ? [prev, ...st] : st, legs = [];
      for (let k = 1; k < chain.length; k++) if (chain[k] !== chain[k - 1]) legs.push({ a: chain[k - 1], b: chain[k], ...leg(chain[k - 1], chain[k]) });
      const o = { ...d, n: i + 1, from: prev, st, legs, km: legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), min: legs.reduce((s, l) => s + l.min, 0), est: legs.some(l => l.est) };
      if (st.length) prev = st[st.length - 1]; return o;
    });
  }
  const hm = m => { m = Math.round(m / 5) * 5; return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); };
  const dateOf = i => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(S.meta.start || ""); return m ? new Date(+m[1], m[2] - 1, +m[3] + i) : null; };
  const dshort = i => { const d = dateOf(i); return d ? d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "Jour " + (i + 1); };

  // ---------- Sauvegarde ----------
  const queue = new Map(); let pumping = false, timer = 0, saveFail = false;
  const flat = s => { const o = { "trip/meta": s.meta }; for (const k in s.days) o["days/" + k] = s.days[k]; for (const k in s.places) o["places/" + k] = s.places[k]; return o; };
  let base = flat(S);
  function sync() {
    const cur = flat(S);
    for (const k of new Set([...Object.keys(base), ...Object.keys(cur)])) if (!same(base[k], cur[k])) queue.set(k, cur[k] ? clone(cur[k]) : null);
    base = clone(cur);
    if (local) { queue.clear(); try { localStorage.setItem("roadtrip-japon", JSON.stringify(S)); } catch (e) { say("Ce navigateur refuse d'enregistrer : tes changements seront perdus en fermant la page."); } }
    else pump();
  }
  async function pump() {
    if (pumping || !db) return; pumping = true;
    while (queue.size) {
      const [k, v] = queue.entries().next().value;
      try { v ? await db.doc(k).set(v) : await db.doc(k).delete(); if (queue.get(k) === v) queue.delete(k); if (saveFail) { saveFail = false; say(""); } }
      catch (e) {
        if (e?.code === "unavailable" || e?.code === "resource_exhausted") { saveFail = true; say("Enregistrement en attente, nouvel essai dans quelques secondes."); setTimeout(() => { pumping = false; pump(); }, 4000); return; }
        queue.clear(); say(e?.code === "invalid_argument" ? "Tu peux consulter ce programme, mais pas le modifier avec ton accès." : "Le dernier changement n'a pas pu être enregistré. Recharge la page avant de continuer."); break;
      }
    }
    pumping = false;
  }
  const say = t => { $("msg").textContent = t; $("msg").hidden = !t; };
  let lastKey = "", lastT = 0;
  function change(fn, key = "", opt = {}) {   // key : regroupe les frappes d'un même champ en une seule annulation
    if (!ready) return; const now = Date.now();
    if (!key || key !== lastKey || now - lastT > 4000) { undoStack.push(clone(S)); if (undoStack.length > 60) undoStack.shift(); }
    lastKey = key; lastT = now; fn(); $("undo").disabled = false;
    clearTimeout(timer); key ? timer = setTimeout(sync, 600) : sync();
    key ? light() : render(true); if (opt.toast) toast(opt.toast);
  }
  function undo() { if (!undoStack.length) return; S = undoStack.pop(); lastKey = ""; if (sel && !S.days[sel]) sel = null; sync(); render(true); $("undo").disabled = !undoStack.length; $("toast").hidden = true; }
  let toastT; function toast(t) { $("toast").hidden = false; $("toast").firstElementChild.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $("toast").hidden = true, 7000); }
  addEventListener("pagehide", () => { clearTimeout(timer); if (ready) sync(); });

  const useTemplate = k => { const t = TEMPLATES[k]; change(() => { S.days = {}; t.days.forEach((d, i) => S.days["j" + String(i + 1).padStart(2, "0") + uid().slice(0, 4)] = { pos: (i + 1) * 10, ...clone(d) }); S.meta = { ...S.meta, title: t.title, start: S.meta.start || nextMay() }; sel = null; }, "", { toast: undoStack.length || days().length ? "Programme remplacé par le modèle" : "" }); $("tpl").hidden = true; $("mod").setAttribute("aria-expanded", false); overview(); };
  const nextMay = () => { const n = new Date(); return (n.getMonth() > 3 ? n.getFullYear() + 1 : n.getFullYear()) + "-05-15"; };

  async function boot() {
    let started = false;
    const goLocal = () => { local = true; ready = true; try { const s = JSON.parse(localStorage.getItem("roadtrip-japon")); if (s?.days) S = s; } catch (e) { } base = clone(flat(S)); say("Modifications gardées dans ce navigateur seulement."); render(true); overview(); };
    if (!window.claude?.use) return goLocal();
    const slow = setTimeout(() => say("Le programme met du temps à répondre. La carte reste utilisable en attendant."), 10000);
    db = await window.claude.use("db"); if (!db) { clearTimeout(slow); return goLocal(); }
    const got = {}, dead = () => { clearTimeout(slow); say("Connexion au programme perdue. Recharge la page pour continuer à le modifier."); ready = false; };
    const recv = (part, snap, put) => {
      const before = clone(S), was = ready; put(); const moved = !same(before, S); if (!snap.metadata.fromCache) got[part] = true;
      if (got.meta && got.days && got.places && !ready) { ready = true; clearTimeout(slow); if (!saveFail) say(""); }
      const now = flat(S), nb = {}; for (const k of new Set([...Object.keys(now), ...Object.keys(base)])) { const v = mine(k) ? base[k] : now[k]; if (v) nb[k] = clone(v); } base = nb;
      if (moved) { undoStack = []; $("undo").disabled = true; }   // modifié ailleurs : l'historique local ne vaut plus
      if (sel && !S.days[sel]) sel = null;
      if (!started && ready && days().length) { started = true; render(true); restore(); } else if (moved || ready !== was) render();
    };
    const mine = p => queue.has(p) || (timer && lastKey.startsWith(p + "|") && Date.now() - lastT < 1500);
    db.doc("trip/meta").onSnapshot(s => recv("meta", s, () => { if (!mine("trip/meta") && s.exists) S.meta = clone(s.data()); }), dead);
    for (const c of ["days", "places"]) db.collection(c).onSnapshot(s => recv(c, s, () => { const n = {}; for (const d of s.docs) n[d.id] = mine(c + "/" + d.id) ? S[c][d.id] : clone(d.data()); for (const k in S[c]) if (!n[k] && mine(c + "/" + k)) n[k] = S[c][k]; for (const k in n) if (!n[k]) delete n[k]; S[c] = n; }), dead);
  }

  // ---------- Panneau ----------
  const dayMain = (d, i) => `<b>${esc(d.title || "Sans titre")}</b><small>${esc(dshort(i))}${d.st.length ? " · " + esc((d.legs.length ? [d.from, ...d.st] : [d.st[d.st.length - 1]]).map(x => place(x).name).join(", ")) : ""}</small>`;
  const dayFig = d => d.legs.length ? `${d.km} km<small>${d.est ? "env. " : ""}${hm(d.min)}</small>` : `<small>sans moto</small>`;
  const maps = d => { const c = d.legs.length ? [d.from, ...d.st] : d.st, f = x => { const p = place(x); return p.lat + "," + p.lon; }; if (!c.length) return ""; if (c.length === 1) return "https://www.google.com/maps/search/?api=1&query=" + f(c[0]); return "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + f(c[0]) + "&destination=" + f(c[c.length - 1]) + (c.length > 2 ? "&waypoints=" + c.slice(1, -1).map(f).join("%7C") : ""); };
  function editor(d) {
    let n = 0;
    return `<div class="ed" data-id="${esc(d.id)}">
     <input class="in" id="f-title" data-f="title" aria-label="Titre du jour" value="${esc(d.title)}">
     <h3>Étapes du jour, la dernière est la nuit</h3>
     <div class="stops">${d.from ? `<span class="from">Depuis ${esc(place(d.from).name)}</span>` : ""}${d.st.map((s, i) => `<span class="chip">${esc(place(s).name)}${i ? `<button class="mv" data-do="up" data-i="${i}" aria-label="Avancer ${esc(place(s).name)}">‹</button>` : ""}<button data-do="unstop" data-i="${i}" aria-label="Retirer ${esc(place(s).name)}">×</button></span>`).join("")}</div>
     <div class="two"><input class="in" id="f-stop" placeholder="Ajouter une étape" autocomplete="off" aria-label="Ajouter une étape"><button class="btn" data-do="pick">Sur la carte</button><div class="sug" hidden></div></div>
     <h3>Activités</h3>
     <div class="acts">${actsOf(d).map((a, i) => { const at = Number.isFinite(+a.lat) && a.lat; if (at) n++; return `<div class="act${a.ok ? " ok" : ""}"><input type="checkbox" id="k-${i}" data-a="ok" data-i="${i}" ${a.ok ? "checked" : ""} aria-label="Fait : ${esc(a.t)}"><div><input class="t" id="t-${i}" data-a="t" data-i="${i}" value="${esc(a.t)}" aria-label="Activité"><textarea class="d" id="d-${i}" rows="1" data-a="d" data-i="${i}" placeholder="Détail" aria-label="Détail">${esc(a.d)}</textarea><button class="loc" data-do="${at ? "see" : "loc"}" data-i="${i}">${at ? "Repère " + n + " : voir" : "Placer sur la carte"}</button></div><button class="x" data-do="unact" data-i="${i}" aria-label="Supprimer ${esc(a.t)}">×</button></div>`; }).join("")}</div>
     <form class="two"><input class="in" id="f-act" placeholder="Ajouter une activité" aria-label="Ajouter une activité"><button class="btn">Ajouter</button></form>
     <h3>Où dormir</h3><input class="in" id="f-night" data-f="night" aria-label="Où dormir" value="${esc(d.night)}">
     <h3>Notes</h3><textarea class="in" id="f-note" data-f="note" aria-label="Notes">${esc(d.note)}</textarea>
     <div class="foot">${maps(d) ? `<a href="${esc(maps(d))}" target="_blank" rel="noopener">Ouvrir dans Google Maps</a>` : ""}<button class="btn" data-do="earlier">Plus tôt</button><button class="btn" data-do="later">Plus tard</button><button class="btn" data-do="after">Jour suivant libre</button><button class="btn del" data-do="delday">Supprimer</button></div></div>`;
  }
  const head = P => {
    if (document.activeElement !== $("title")) $("title").value = S.meta.title || "Roadtrip moto Japon";
    if (document.activeElement !== $("start")) $("start").value = S.meta.start || "";
    const km = P.reduce((s, d) => s + d.km, 0), ride = P.filter(d => d.km).length;
    $("fig").innerHTML = P.length ? `<div><b>${P.length}</b>jours</div><div><b>${km.toLocaleString("fr-FR")}</b>km de moto</div><div><b>${ride ? Math.round(km / ride) : 0}</b>km par jour roulé</div>` : "";
    $("srcroad").textContent = P.some(d => d.est) ? "Certains tracés sont simplifiés (mention « env. ») : distances à confirmer." : "Tracés : OSRM, © contributeurs OpenStreetMap.";
  };
  let stale = false;
  function render(force) {
    const P = plan(), a = document.activeElement, typing = a && $("days").contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "checkbox";
    head(P); drawMap(P);
    if (typing && !force) { stale = true; rows(P); return; }
    stale = false; const id = typing ? a.id : "", top = $("panel").scrollTop;
    $("days").innerHTML = P.map((d, i) => `<li class="day${d.id === sel ? " on" : ""}" data-id="${esc(d.id)}"><button class="row" aria-expanded="${d.id === sel}">${shield(d.n)}<span class="m">${dayMain(d, i)}</span><em>${dayFig(d)}</em></button>${d.id === sel ? editor(d) : ""}</li>`).join("");
    $("panel").scrollTop = top; if (id) $(id)?.focus();
    grow(); if (ready && !P.length) templates(true); $("add").disabled = $("mod").disabled = !ready;
  }
  const grow = () => { if (!CSS.supports("field-sizing", "content")) for (const t of document.querySelectorAll("textarea.d")) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; } };
  function rows(P) { P.forEach((d, i) => { const li = [...$("days").children].find(x => x.dataset.id === d.id); if (li) { li.querySelector(".m").innerHTML = dayMain(d, i); li.querySelector("em").innerHTML = dayFig(d); } }); }
  function light() { const P = plan(); head(P); rows(P); grow(); }
  function templates(first) {
    $("tpl").hidden = false; $("mod").setAttribute("aria-expanded", true);
    $("tpl").innerHTML = `<p>${first ? "Choisis un point de départ. Tout se modifie ensuite." : "Repartir d'un modèle remplace le programme actuel. Tu peux annuler juste après."}</p>` + Object.entries(TEMPLATES).map(([k, t]) => `<button class="opt" data-k="${k}"><b>${esc(t.name)}</b><span>${esc(t.info)}</span></button>`).join("");
  }

  // ---------- Carte ----------
  function drawMap(P) {
    P ??= plan(); const cur = P.find(d => d.id === sel), L = [];
    for (const d of P) if (d !== cur) for (const l of d.legs) L.push({ pts: l.pts, color: l.ferry ? "#0b4da2" : cur ? "#8d3a2c" : "#d5301b", w: cur ? 2.5 : 4, dash: l.ferry || l.crow, dim: !!cur });
    if (cur) for (const l of cur.legs) L.push({ pts: l.pts, color: l.ferry ? "#0b4da2" : "#e8301a", w: 5.5, dash: l.ferry || l.crow });
    MAP.setLines(L);
    const M = [], el = (cls, html, lab, f) => { const b = document.createElement("button"); b.className = "pin " + cls; b.innerHTML = html + `<b>${esc(lab)}</b>`; b.addEventListener("click", f); return b; };
    const nights = {}; for (const d of P) if (d.st.length) (nights[d.st[d.st.length - 1]] ??= []).push(d);
    const used = new Set(P.flatMap(d => d.st));
    for (const [id, ds] of Object.entries(nights)) { const p = place(id), on = ds.includes(cur), e = el(cur && !on ? "dim" : "", shield((on ? cur : ds[0]).n), p.name, () => select((on ? ds[(ds.indexOf(cur) + 1) % ds.length] : ds[0]).id)); M.push({ el: e, lat: p.lat, lon: p.lon, pr: on ? 100 : 60, must: on, lab: e.lastElementChild }); }
    for (const id of used) if (!nights[id]) { const p = place(id), d = P.find(x => x.st.includes(id)), e = el("idea" + (cur && d !== cur ? " dim" : ""), "<i></i>", p.name, () => select(d.id)); M.push({ el: e, lat: p.lat, lon: p.lon, pr: d === cur ? 90 : 40, lab: e.lastElementChild }); }
    if (cur) { let n = 0; for (const a of actsOf(cur)) if (+a.lat && +a.lon) { n++; const e = el("spot" + (a.ok ? " on" : ""), `<i>${n}</i>`, a.t, () => zoomTo(+a.lat, +a.lon)); M.push({ el: e, lat: +a.lat, lon: +a.lon, pr: 80 - n, lab: e.lastElementChild }); } }
    if (ideas) for (const id of Object.keys(PLACES)) if (!used.has(id)) { const p = place(id), e = el("idea", "<i></i>", p.name, () => idea(id)); M.push({ el: e, lat: p.lat, lon: p.lon, pr: 30, lab: e.lastElementChild }); }
    MAP.setMarks(M); profile(cur);
  }
  const zoomTo = (la, lo) => { const w = 0.05; MAP.fit([[la - w, lo - w], [la + w, lo + w]], 1.3); };
  const ptsOf = d => [...d.legs.flatMap(l => l.pts), ...d.st.map(s => [place(s).lat, place(s).lon]), ...actsOf(d).filter(a => +a.lat).map(a => [+a.lat, +a.lon])];
  function overview() { const P = plan(), pts = P.flatMap(d => d.legs.flatMap(l => l.pts)); MAP.fit(pts.length ? pts : [[34.3, 135.2], [36.4, 139.9]], 1.16, .58); }
  function select(id, keep) {
    stopRide(); sel = sel === id && !keep ? null : id; render(true); const d = plan().find(x => x.id === sel);
    if (d) { MAP.fit(ptsOf(d), 1.5); document.querySelector(".day.on")?.scrollIntoView({ block: "nearest" }); const li = document.querySelector(".day.on"), pr = $("panel").getBoundingClientRect(); if (li) $("panel").scrollTop += li.getBoundingClientRect().top - pr.top - 8; hot(); } else overview();
  }
  function idea(id) {
    const p = place(id); zoomTo(p.lat, p.lon); const b = $("pick"); b.hidden = false; b.firstElementChild.textContent = p.name + " : " + p.info; $("pickx").textContent = sel ? "Ajouter au jour " + plan().find(d => d.id === sel).n : "Fermer";
    $("pickx").onclick = () => { b.hidden = true; if (sel) addStop(id); };
  }

  // ---------- Profil et trajet ----------
  let prof = null, riding = false, auto = false;
  function profile(d) {
    const box = $("prof"); if (!d || !d.legs.some(l => !l.ferry)) { box.hidden = true; prof = null; if (!riding) MAP.setRider(null); return; }
    const key = d.legs.map(l => l.a + l.b).join() + d.id; box.hidden = false; if (prof?.key === key) return drawProf();
    const pts = d.legs.flatMap(l => l.pts), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
    const len = cum[cum.length - 1] || 1, N = 160, al = []; let j = 1;
    for (let k = 0; k <= N; k++) { const q = k / N * len; while (j < cum.length - 1 && cum[j] < q) j++; const t = (q - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1); al.push(Math.max(0, MAP.altAt(pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t))); }
    prof = { key, d, al, km: d.legs.reduce((s, l) => s + l.km, 0), f: 0 }; MAP.setRider(pts); drawProf();
  }
  function drawProf() {
    if (!prof) return; const s = $("prof").querySelector("svg"), w = s.clientWidth || 300, h = s.clientHeight || 50, max = Math.max(400, ...prof.al) * 1.08, X = k => k / (prof.al.length - 1) * w, Y = a => h - 2 - a / max * (h - 6);
    const line = prof.al.map((a, k) => (k ? "L" : "M") + X(k).toFixed(1) + " " + Y(a).toFixed(1)).join(""), k = Math.round(prof.f * (prof.al.length - 1));
    s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.innerHTML = `<path d="${line}L${w} ${h}L0 ${h}Z" fill="#0b4da2" opacity=".18"/><path d="${line}" fill="none" stroke="#0b4da2" stroke-width="2"/><path d="M${X(k)} 0V${h}" stroke="#d5301b" stroke-width="2"/><circle cx="${X(k)}" cy="${Y(prof.al[k])}" r="4.500" fill="#d5301b"/>`;
    const d = prof.d; $("prof").firstElementChild.innerHTML = `<b>Jour ${d.n} : ${esc(place(d.from).name)} – ${esc(place(d.st[d.st.length - 1]).name)}</b><span>km ${Math.round(prof.f * prof.km)} sur ${prof.km}</span><span>altitude ${Math.round(prof.al[k] / 10) * 10} m</span><span>point haut vers ${Math.round(Math.max(...prof.al) / 50) * 50} m</span>`;
  }
  const seek = e => { if (!prof) return; const r = e.currentTarget.getBoundingClientRect(); stopRide(); prof.f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); MAP.seek(prof.f); drawProf(); };
  { const s = $("prof").querySelector("svg"); s.addEventListener("pointerdown", e => { s.setPointerCapture(e.pointerId); seek(e); }); s.addEventListener("pointermove", e => { if (e.buttons) seek(e); }); const roProf = new ResizeObserver(drawProf); roProf.observe(s); }
  function stopRide() { if (riding) MAP.pause(); riding = false; auto = false; $("ride").textContent = "Rouler"; }
  function ride() {
    if (riding) return stopRide();
    const P = plan(); let d = P.find(x => x.id === sel); if (!d) auto = true;
    if (!d || !d.legs.length) d = P.find(x => x.legs.length && (!d || x.n > d.n)); if (!d) return;
    go(d);
  }
  function go(d) {
    const a = auto; if (sel !== d.id) { sel = d.id; render(true); } auto = a; riding = true; $("ride").textContent = "Pause";
    MAP.play(Math.max(9000, Math.min(20000, prof.km * 110)), f => { prof.f = f; drawProf(); }, () => { const nx = auto && plan().find(x => x.n > d.n && x.legs.length); if (nx) setTimeout(() => riding && go(nx), 900); else { stopRide(); const c = plan().find(x => x.id === sel); if (c) MAP.fit(ptsOf(c), 1.5); } });
  }

  // ---------- Actions ----------
  const D = () => S.days[sel];
  const addStop = id => change(() => { D().stops = [...stopsOf(D()), id]; }), refit = () => { const d = plan().find(x => x.id === sel); if (d) MAP.fit(ptsOf(d), 1.5); };
  function pickOn(text, cb) {
    picking = cb; $("stage").classList.add("pick"); const b = $("pick"); b.hidden = false; b.firstElementChild.textContent = text; $("pickx").textContent = "Annuler"; $("pickx").onclick = endPick;
    if (matchMedia("(max-width:860px)").matches) $("stage").scrollIntoView();
  }
  function endPick() { picking = null; $("stage").classList.remove("pick"); $("pick").hidden = true; }
  MAP.onClick((la, lo) => { if (!picking) return; const f = picking; endPick(); f(+la.toFixed(5), +lo.toFixed(5)); });
  function newPlace(name) { pickOn(name ? `Touche la carte pour placer « ${name} »` : "Touche la carte pour poser une étape", (lat, lon) => { const id = "x" + uid(); change(() => { S.places[id] = { name: name || "Nouvelle étape", lat, lon }; D().stops = [...stopsOf(D()), id]; }); }); }

  $("days").addEventListener("click", e => {
    const row = e.target.closest(".row"); if (row) return select(row.parentElement.dataset.id);
    const s = e.target.closest("[data-stop]"); if (s) { s.dataset.stop ? addStop(s.dataset.stop) : newPlace($("f-stop").value.trim()); if (s.dataset.stop) refit(); return; }
    const b = e.target.closest("[data-do]"); if (!b || !D()) return; const i = +b.dataset.i, o = days(), at = o.findIndex(d => d.id === sel);
    const swap = k => { const t = o[at + k]; if (t) { change(() => { const p = S.days[sel].pos; let q = S.days[t.id].pos; if (p === q) q += k; S.days[sel].pos = q; S.days[t.id].pos = p; }); select(sel, true); } };
    ({
      unstop: () => change(() => D().stops = stopsOf(D()).filter((_, k) => k !== i)),
      up: () => change(() => { const a = stopsOf(D());[a[i - 1], a[i]] = [a[i], a[i - 1]]; D().stops = a; }),
      pick: () => newPlace($("f-stop").value.trim()),
      unact: () => change(() => D().acts.splice(i, 1), "", { toast: "Activité supprimée" }),
      see: () => { const a = D().acts[i]; zoomTo(+a.lat, +a.lon); },
      loc: () => { const id = sel; pickOn(`Touche la carte pour placer « ${D().acts[i].t} »`, (lat, lon) => change(() => { const a = S.days[id]?.acts[i]; if (a) Object.assign(a, { lat, lon }); })); },
      earlier: () => swap(-1), later: () => swap(1),
      after: () => insert(at + 1),
      delday: () => { const id = sel; sel = null; change(() => delete S.days[id], "", { toast: "Jour supprimé" }); overview(); }
    })[b.dataset.do]?.();
  });
  function insert(at) { const o = days(), a = o[at - 1], b = o[at], pos = a ? (b ? (a.pos + b.pos) / 2 : a.pos + 10) : 10, last = a && stopsOf(a).slice(-1)[0], id = "j" + uid(); change(() => { S.days[id] = { pos, title: "Journée libre", stops: last ? [last] : [], night: a?.night || "", acts: [], note: "" }; }); select(id, true); $("f-title")?.select(); }
  $("days").addEventListener("input", e => {
    const t = e.target, d = D(); if (!d) return;
    if (t.id === "f-stop") return suggest(t.value);
    if (t.dataset.f) change(() => d[t.dataset.f] = t.value, `days/${sel}|${t.dataset.f}`);
    else if (t.dataset.a === "ok") change(() => d.acts[t.dataset.i].ok = t.checked);
    else if (t.dataset.a) change(() => d.acts[t.dataset.i][t.dataset.a] = t.value, `days/${sel}|${t.dataset.a}${t.dataset.i}`);
  });
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function suggest(q) {
    const box = document.querySelector(".sug"), n = norm(q.trim()), here = D() && stopsOf(D()).slice(-1)[0], h = here && place(here);
    const list = [...Object.keys(PLACES), ...Object.keys(S.places)].map(id => ({ id, ...place(id) })).filter(p => p.id !== here && (!n || norm(p.name + " " + p.info).includes(n))).sort((a, b) => h ? hav([h.lat, h.lon], [a.lat, a.lon]) - hav([h.lat, h.lon], [b.lat, b.lon]) : 0).slice(0, 8);
    box.innerHTML = list.map(p => `<button data-stop="${esc(p.id)}"><b>${esc(p.name)}</b><span>${esc(p.info)}</span></button>`).join("") + (q.trim() ? `<button data-stop=""><b>Placer « ${esc(q.trim())} » sur la carte</b></button>` : ""); box.hidden = !box.innerHTML;
  }
  $("days").addEventListener("focusin", e => { if (e.target.id === "f-stop") suggest(e.target.value); else if (!e.target.closest(".sug")) { const b = document.querySelector(".sug"); if (b) b.hidden = true; } });
  $("days").addEventListener("focusout", () => setTimeout(() => { if (stale && !$("days").contains(document.activeElement)) render(true); }, 150));
  $("days").addEventListener("submit", e => { e.preventDefault(); const v = $("f-act").value.trim(); if (!v) return; $("f-act").value = ""; change(() => { D().acts = [...actsOf(D()), { t: v, d: "", ok: false }]; }); $("f-act").focus(); });
  $("title").addEventListener("input", e => change(() => S.meta = { ...S.meta, title: e.target.value }, "trip/meta|title"));
  $("start").addEventListener("change", e => change(() => S.meta = { ...S.meta, start: e.target.value }));
  $("undo").onclick = undo; $("toast").lastElementChild.onclick = undo; $("add").onclick = () => insert(days().length);
  $("mod").onclick = () => { if ($("tpl").hidden) templates(); else { $("tpl").hidden = true; $("mod").setAttribute("aria-expanded", false); } };
  $("tpl").onclick = e => { const b = e.target.closest("[data-k]"); if (b) useTemplate(b.dataset.k); };
  const view = f => { MAP.setFlat(f); $("v2").setAttribute("aria-pressed", f); $("v3").setAttribute("aria-pressed", !f); try { localStorage.setItem("roadtrip-vue", f ? "2" : "3"); } catch (e) { } };
  const frame = () => { const d = plan().find(x => x.id === sel); d ? MAP.fit(ptsOf(d), 1.5) : overview(); };
  $("v3").onclick = () => { stopRide(); view(false); frame(); }; $("v2").onclick = () => { stopRide(); view(true); frame(); };
  $("all").onclick = () => { stopRide(); sel = null; render(true); overview(); hot(); };
  $("ride").onclick = ride; $("ideas").onclick = () => { ideas = !ideas; $("ideas").setAttribute("aria-pressed", ideas); $("pick").hidden = true; drawMap(); };
  $("zi").onclick = () => MAP.zoom(.6); $("zo").onclick = () => MAP.zoom(1.6); $("rl").onclick = () => MAP.turn(-.5); $("rr").onclick = () => MAP.turn(.5);
  addEventListener("keydown", e => { if (e.key === "Escape") { endPick(); const b = document.querySelector(".sug"); if (b) b.hidden = true; } if ((e.ctrlKey || e.metaKey) && e.key === "z" && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); undo(); } });

  // Une nouvelle version de la page recharge tout : on retrouve le jour ouvert et les champs en cours.
  let kept = window.claude?.hot?.data || {};
  const hot = () => window.claude?.hot?.snapshot?.(() => ({ sel, stop: $("f-stop")?.value || "", act: $("f-act")?.value || "" }));
  function restore() { hot(); if (kept.sel && S.days[kept.sel]) { select(kept.sel, true); if ($("f-stop")) $("f-stop").value = kept.stop || ""; if ($("f-act")) $("f-act").value = kept.act || ""; } else overview(); kept = {}; }

  let v = "3"; try { v = localStorage.getItem("roadtrip-vue") || "3"; } catch (e) { }
  view(v === "2");
  const start = () => { MAP.load(p => $("load").lastElementChild.style.setProperty("--p", p)).then(() => { $("load").hidden = true; prof = null; drawMap(); }, () => { $("load").textContent = "Le relief n'a pas pu se charger. Le programme reste modifiable."; }); boot(); };
  if (window.claude?.hot?.ready) window.claude.hot.ready(d => { kept = d || {}; start(); }); else start();
}
