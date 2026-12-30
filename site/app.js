// Interface : voyage, jour, lecture et modification ; liaison avec la carte et le magasin.
{
  const $ = i => document.getElementById(i), C = CORE, esc = C.esc, uid = () => Math.random().toString(36).slice(2, 10);
  // Sans WebGL, le programme reste utilisable : une carte muette prend la place de l'autre.
  let mapDead = false, MAP; try { MAP = makeMap(); } catch (e) { mapDead = true; MAP = new Proxy({}, { get: (_, k) => k === "load" ? () => Promise.reject(e) : k === "view" ? {} : k === "altAt" || k === "allure" ? () => 0 : () => { } }); }
  let store0 = null; try { store0 = localStorage; } catch (e) { /* stockage interdit */ }
  const say = t => { $("msg").textContent = t; $("msg").hidden = !t; };
  const st = createStore({ onChange: changed, say, storage: store0 });
  const place = C.places(PLACES, () => st.S.places), leg = C.router(LEGS, place), plan = () => C.plan(st.S.days, place, leg);
  let sel = null, edit = false, ideas = false, picking = null, P = [], started = false, seen = "", mode = "voyage", connu = null, tirages = {};
  const narrow = matchMedia("(max-width:780px)"), cur = () => P.find(d => d.id === sel), D = () => st.S.days[sel];
  const dshort = i => C.dateAt(st.S.meta.start, i)?.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) || "Jour " + (i + 1);
  const last = d => d.st.length ? place(d.st[d.st.length - 1]).name : "";
  const nb = (n, d = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }), km = n => nb(n) + "\u00a0km";
  const kanjiDe = id => Object.hasOwn(KANJI, id) ? KANJI[id] : null, but = d => d.st[d.st.length - 1], nom = d => kanjiDe(but(d)) || C.kanji(d.n), jourJa = d => C.kanji(d.n) + "日目";
  const cart = t => `<span class="cart" lang="ja" aria-hidden="true">${esc(t)}</span>`, sceau = t => `<span class="sceau" lang="ja" aria-hidden="true" data-n="${t.length}"><span>${esc(t)}</span></span>`;
  const estampe = k => k ? `<img src="estampes/${k}.webp" alt="" loading="lazy" decoding="async" width="264" height="264">` : `<span class="vide"></span>`;

  // ---------- Panneau : liste ----------
  function summary() {
    const s = st.S.meta, a = C.dateAt(s.start, 0), b = C.dateAt(s.start, P.length - 1), f = (d, o) => d.toLocaleDateString("fr-FR", o);
    if (document.activeElement !== $("title")) $("title").value = s.title || "Roadtrip moto Japon"; if (document.activeElement !== $("start")) $("start").value = s.start || "";
    fil(); $("debut").textContent = P.length ? `${last(P[0])}, jour 1` : ""; $("bout").textContent = P.length > 1 ? `${last(P[P.length - 1])}, jour ${P.length}` : "";
    $("srcroad").textContent = P.some(d => d.est) ? "Certains tracés sont estimés à vol d'oiseau." : "Routes OSRM, © contributeurs OpenStreetMap."; $("undo").disabled = !st.canUndo; for (const i of ["add", "mod", "start", "title"]) $(i).disabled = !st.ready; for (const b of $("modes").children) b.disabled = !P.length;
  }
  // La ligne au-dessus des estampes : le voyage, ou le jour survolé
  function fil(d) {
    const s = st.S.meta, a = C.dateAt(s.start, 0), b = C.dateAt(s.start, P.length - 1), f = (d, o) => d.toLocaleDateString("fr-FR", o);
    $("sum").textContent = d ? [d.title || "Sans titre", dshort(d.n - 1), d.legs.length ? km(d.km) : "à pied"].join(", ") : P.length ? [P.length + (P.length > 1 ? " jours" : " jour"), km(P.reduce((t, d) => t + d.km, 0)), a && (a.getMonth() === b.getMonth() ? f(a, { day: "numeric" }) : f(a, { day: "numeric", month: "short" })) + " – " + f(b, { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", ") : "";
  }
  const rowHtml = d => `<span class="im">${estampe(tirages[d.id])}${cart(nom(d))}</span><b>${d.n}. ${esc(last(d) || "Libre")}</b><em>${d.legs.length ? (d.est ? "≈ " : "") + km(d.km) : "à pied"}</em><span class="vh">${esc(d.title || "Sans titre")}, ${esc(dshort(d.n - 1))}</span>`;
  const listHtml = () => { $("days").innerHTML = P.map(d => `<li><button class="row" data-id="${esc(d.id)}">${rowHtml(d)}</button></li>`).join(""); };
  function templates(first) {
    $("tpl").hidden = false; $("tpl").innerHTML = `<h2>${first ? "Par où commencer" : "Repartir d'un modèle"}</h2><p>${first ? "Choisis un point de départ, tout se modifie ensuite" : "Un modèle remplace le programme actuel. Tu peux annuler juste après."}</p>` + Object.entries(TEMPLATES).map(([k, t]) => `<button class="opt" data-k="${k}"><b>${esc(t.name)}</b><span>${esc(t.info)}</span></button>`).join("");
  }

  // ---------- Panneau : un jour ----------
  const bar = d => `<div class="dh"><p>${esc(C.dateAt(st.S.meta.start, 0) ? `${dshort(d.n - 1)}, jour ${d.n} sur ${P.length}` : `Jour ${d.n} sur ${P.length}`)}</p><button class="ib" data-do="prev" aria-label="Jour précédent" ${d.n === 1 ? "disabled" : ""}>${icon("chevron-left")}</button><button class="ib" data-do="next" aria-label="Jour suivant" ${d.n === P.length ? "disabled" : ""}>${icon("chevron-right")}</button><button class="ib" id="fold" data-do="fold" aria-label="Replier le programme">${icon("panel-left-close")}</button></div>`;
  function readHtml(d) {
    const way = d.legs.length ? [{ id: d.from }, ...d.legs.map(l => ({ id: l.b, l }))] : [], url = C.mapsUrl(d, place), ev = C.events(d.legs, d.acts, place), top = sommet(d); let n = 0;
    const stats = d.legs.length ? [[(d.est ? "≈ " : "") + km(d.km), `${place(d.from).name} – ${last(d)}`], [C.hm(d.min), "de route"], ...(top ? [[nb(top) + "\u00a0m", "au plus haut"]] : [])] : [["À pied", last(d)]];
    return `${bar(d)}<div class="dt"><h2 tabindex="-1">${esc(d.title || "Sans titre")}</h2>${sceau(nom(d))}</div>
     <div class="st">${stats.map(([a, b]) => `<p><b>${esc(a)}</b><span>${esc(b)}</span></p>`).join("")}</div>
     ${way.length ? `<ol class="way" aria-label="Route">${way.map(w => `<li><button data-go="${esc(w.id)}">${esc(place(w.id).name)}</button>${w.l ? `<span>${w.l.ferry ? "ferry, " + C.hm(w.l.min) : (w.l.est ? "≈ " : "") + km(w.l.km)}</span>` : ""}</li>`).join("")}</ol>` : ""}
     ${d.acts.length ? `<div class="sec acts">${d.acts.map((a, i) => { const ici = "lat" in a, e = ici && ev.find(e => !e.stop && e.name === a.t); if (ici) n++; return `<div class="act${a.ok ? " ok" : ""}${ici ? "" : " nu"}">${ici ? `<div class="im">${estampe(C.proche(ESTAMPES, a.lat, a.lon, 4))}${cart(C.kanji(n))}</div>` : ""}<div>${ici ? `<button class="t" data-see="${i}">${esc(C.lie(a.t))}</button>` : `<b class="t">${esc(C.lie(a.t))}</b>`}${a.d ? `<p>${esc(C.lie(a.d))}</p>` : ""}</div><div class="fin"><input type="checkbox" id="k-${i}" data-ok="${i}" ${a.ok ? "checked" : ""} aria-label="Fait : ${esc(a.t)}">${e ? `<span>km ${nb(e.km)}</span>` : ""}</div></div>`; }).join("")}</div>` : ""}
     ${d.night || d.note ? `<div class="sec">${d.night ? `<div class="night">${icon(/camping|tente|bivouac|cabane/i.test(d.night) ? "tent" : "moon")}<p>${esc(C.lie(d.night))}</p></div>` : ""}${d.note ? `<div class="memo">${icon("notebook-pen")}<p>${esc(C.lie(d.note))}</p></div>` : ""}</div>` : ""}
     <div class="foot">${d.legs.length && !mapDead ? `<button class="btn pri" data-do="ride">${icon("play")}Rouler cette journée</button><button class="btn carre" data-do="edit" aria-label="Modifier" title="Modifier">${icon("pencil")}</button>` : `<button class="btn pri" data-do="edit">${icon("pencil")}Modifier</button>`}${url ? `<a class="btn carre" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Google Maps" title="Ouvrir dans Google Maps">${icon("external-link")}</a>` : ""}</div>`;
  }
  const hauts = new Map(); function sommet(d) {   // point haut de la route, une fois le relief chargé
    if (!d.legs.length) return 0; const k = d.legs.map(l => l.a + ">" + l.b + l.km).join(); if (hauts.has(k)) return hauts.get(k); let m = 0; for (const l of d.legs) for (let i = 0; i < l.pts.length; i += 3) m = Math.max(m, MAP.altAt(...l.pts[i])); m = Math.round(m / 10) * 10; if (m) hauts.set(k, m); return m;
  }
  const editHtml = d => `${bar(d)}<div class="ed">
     <div class="sec"><h3><label for="f-title">Titre</label></h3><input class="in" id="f-title" data-f="title" maxlength="200" value="${esc(d.title)}"></div>
     <div class="sec"><h3>Étapes, la dernière est la nuit</h3><ol class="chips">${d.st.map((s, i) => { const t = esc(place(s).name); return `<li><span>${t}</span>${i ? `<button class="ib" data-do="up" data-i="${i}" aria-label="Avancer ${t}">${icon("arrow-up")}</button>` : ""}<button class="ib" data-do="unstop" data-i="${i}" aria-label="Retirer ${t}">${icon("x")}</button></li>`; }).join("")}</ol>
      <div class="two"><input class="in" id="f-stop" placeholder="Ajouter une étape" autocomplete="off" aria-label="Ajouter une étape"><button class="btn" data-do="pick" aria-label="Poser une étape sur la carte">${icon("map-pin-plus")}</button><div class="sug" hidden></div></div></div>
     <div class="sec"><h3>Activités</h3><div>${d.acts.map((a, i) => `<div class="ea"><input class="in" id="t-${i}" data-a="t" data-i="${i}" value="${esc(a.t)}" aria-label="Activité"><div class="tools"><button class="ib" data-do="loc" data-i="${i}" aria-label="${"lat" in a ? "Déplacer" : "Placer"} sur la carte : ${esc(a.t)}">${icon("map-pin")}</button><button class="ib" data-do="unact" data-i="${i}" aria-label="Supprimer ${esc(a.t)}">${icon("trash-2")}</button></div><input class="in d" id="d-${i}" data-a="d" data-i="${i}" value="${esc(a.d)}" placeholder="Détail" aria-label="Détail"></div>`).join("")}</div>
      <form class="two"><input class="in" id="f-act" placeholder="Ajouter une activité" aria-label="Ajouter une activité"><button class="btn" aria-label="Ajouter l'activité">${icon("plus")}</button></form></div>
     <div class="sec"><h3><label for="f-night">Où dormir</label></h3><input class="in" id="f-night" data-f="night" value="${esc(d.night)}"></div>
     <div class="sec"><h3><label for="f-note">Notes</label></h3><textarea class="in" id="f-note" data-f="note">${esc(d.note)}</textarea></div></div>
     <div class="foot"><button class="btn pri" data-do="done">${icon("check")}Terminé</button><button class="btn carre" data-do="earlier" aria-label="Avancer ce jour" ${d.n === 1 ? "disabled" : ""}>${icon("arrow-up")}</button><button class="btn carre" data-do="later" aria-label="Reculer ce jour" ${d.n === P.length ? "disabled" : ""}>${icon("arrow-down")}</button><button class="btn" data-do="after">${icon("plus")}Jour après</button><button class="btn del" data-do="delday">${icon("trash-2")}Supprimer ce jour</button></div>`;

  // Ne reconstruit pas un champ en cours de frappe, sauf demande explicite
  let stale = false;
  function panel(force) {
    const d = cur(), a = document.activeElement, typing = $("day").contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "checkbox";
    tirages = C.affiches(P, ESTAMPES, place, 5, REPERES); summary(); if (!st.ready && !P.length) { $("tpl").hidden = true; } else if (!P.length) templates(true);
    $("home").hidden = !!d || !P.length; $("day").hidden = !d; enseigne(); if (!d) { listHtml(); return layout(); }
    if (typing && !force) { stale = true; return; } stale = false; const id = $("day").contains(a) ? a.id : "", top = $("day").scrollTop;
    $("day").innerHTML = edit ? editHtml(d) : readHtml(d); $("day").scrollTop = top; if (id) $(id)?.focus({ preventScroll: true }); layout();
  }
  function changed(kind) {
    P = plan(); if (sel && !cur()) { sel = null; edit = false; stopRide(); setMode("voyage"); }
    if (kind === "typing") { summary(); drawMap(); return; }
    if (kind === "ready" && !started && P.length) { started = true; panel(true); drawMap(); if (!restore()) overview(0); if (!st.local) say(""); return; }
    if (kind === "ready" && !st.local) say(""); panel(kind === "local"); drawMap(); hot();
  }
  const change = (fn, key) => st.change(fn, key);
  const swap = (el, cls) => { el.classList.remove("in-r", "in-l"); void el.offsetWidth; el.classList.add(cls); };

  function setMode(m) { if (mode === "rouler" && m !== "rouler") MAP.quitter(); mode = m; $("app").dataset.mode = m; for (const b of $("modes").children) b.setAttribute("aria-current", b.dataset.mode === m); $("menu").hidden = true; $("more").setAttribute("aria-expanded", false); $("prochain").hidden = m !== "rouler"; $("open").hidden = open || m === "rouler"; enseigne(); }
  function enseigne(d = cur()) { const e = $("enseigne"); e.hidden = !d || (mode === "voyage"); if (d) { e.firstElementChild.textContent = nom(d); e.lastElementChild.textContent = jourJa(d); } }
  function select(id, { from = sel, keepEdit = false } = {}) {
    stopRide(); const old = P.find(d => d.id === from), d = P.find(x => x.id === id); if (!d) return home();
    sel = connu = id; edit = keepEdit && edit; endPick(); setMode("jour"); panel(true); $("day").scrollTop = 0; swap($("day"), old && old.n > d.n ? "in-l" : "in-r"); drawMap(true);
    const near = !old || Math.abs(old.n - d.n) === 1, road = d.legs.flatMap(l => l.pts); view(d, { tour: old && near && road.length ? (old.n < d.n ? road : [...road].reverse()) : null }); $("day").querySelector("h2")?.focus({ preventScroll: true }); hot();
  }
  function home() { stopRide(); const was = sel; sel = null; edit = false; endPick(); setMode("voyage"); panel(true); drawMap(); overview(); if (was) [...document.querySelectorAll(".row")].find(r => r.dataset.id === was)?.focus({ preventScroll: false }); fil(); hot(); }
  const step = k => { const d = cur(), n = P[d ? d.n - 1 + k : k > 0 ? 0 : P.length - 1]; if (n) select(n.id); };

  // ---------- Carte ----------
  const GEO = [["Alpes du Nord", "北アルプス", 36.42, 137.66, 0, 150], ["Alpes du Sud", "南アルプス", 35.62, 138.2, 0, 90], ["Lac Biwa", "琵琶湖", 35.33, 136.13, 0, 90], ["Péninsule d'Izu", "伊豆半島", 34.86, 138.95, 0, 110], ["Péninsule de Kii", "紀伊半島", 34.02, 135.9, 0, 190], ["Mer du Japon", "日本海", 36.35, 135.4, 1, 0], ["Océan Pacifique", "太平洋", 33.75, 137.9, 1, 0], ["Nagoya", "名古屋", 35.17, 136.91, 0, 120], ["Baie de Tokyo", "東京湾", 35.42, 139.83, 1, 70]];
  const MONTS = [["Mont Fuji, 3 776 m", "富士山", 35.3606, 138.7274, 90], ["Mont Haku, 2 702 m", "白山", 36.155, 136.7713, 60], ["Hotaka, 3 190 m", "穂高岳", 36.2893, 137.6480, 30], ["Mont Ontake, 3 067 m", "御嶽山", 35.8929, 137.4804, 40]];
  function pin(cls, lab, f, { kan = "", num = "" } = {}) { const b = document.createElement("button"); b.className = "pin " + cls; b.innerHTML = (cls === "geo" || cls === "geo sea" ? `<b><i lang="ja">${kan}</i>${esc(lab)}</b>` : `<i class="pt" lang="ja">${num}</i>${kan ? cart(kan) : ""}<b>${esc(lab)}</b>`); b.setAttribute("aria-label", lab); b.tabIndex = -1; if (f) b.addEventListener("click", f); return b; }
  const objet = p => REPERES.find(r => C.hav([r[1], r[2]], [p.lat, p.lon]) < 2.5)?.[0];
  function drawMap(reveal) {
    const c = cur(); MAP.setLines(P.flatMap(d => d.legs.map(l => ({ pts: l.pts, day: d.id, on: d === c, ferry: l.ferry, crow: l.crow }))), reveal);
    const M = [], put = (el, p, pr, o = {}) => M.push({ el, lat: p.lat, lon: p.lon, pr, ...o }), nights = new Map(), used = new Set(P.flatMap(d => d.st));
    for (const d of P) if (d.st.length) { const k = d.st[d.st.length - 1]; nights.has(k) ? nights.get(k).push(d) : nights.set(k, [d]); }
    const seul = c && mode === "rouler", haut = (id, d) => ({ kan: true, objet: objet(place(id)) });
    for (const [id, ds] of nights) { const on = ds.includes(c), p = place(id); if (seul && !on && id !== c.from) continue; put(pin(c ? (on ? "on" : "dim") : "", p.name, () => select(ds[(ds.indexOf(c) + 1) % ds.length].id), { kan: kanjiDe(id) || C.kanji(ds[0].n) }), p, on ? 100 : 60, { must: on, ...haut(id) }); }
    for (const id of used) if (!nights.has(id)) { const p = place(id), d = P.find(x => x.st.includes(id)), k = d === c && kanjiDe(id); if (seul && d !== c) continue; put(pin("stop" + (c ? (d === c ? " on" : " dim") : ""), p.name, () => d === c ? MAP.goTo(p.lat, p.lon) : select(d.id), { kan: k || "" }), p, d === c ? 90 : 40, k ? haut(id) : {}); }
    if (c) { let n = 0; c.acts.forEach((a, i) => { if ("lat" in a) { n++; const e = pin("spot" + (a.ok ? " done" : ""), a.t, () => see(i), { num: C.kanji(n) }); e.dataset.act = i; put(e, a, 80 - n); } }); }
    if (ideas) for (const id of Object.keys(PLACES)) if (!used.has(id)) { const p = place(id); put(pin("idea", p.name, () => idea(id)), p, 30); }
    for (const [t, k, lat, lon, max] of MONTS) put(pin("mont", t, null, { kan: k }), { lat, lon }, 35, { kan: true, max });
    if (!seul) for (const [t, k, lat, lon, sea, max] of GEO) put(pin("geo" + (sea ? " sea" : ""), t, null, { kan: k }), { lat, lon }, 5, { geo: true, max: max || 0 });
    MAP.setMarks(M); dock();
  }
  const ptsOf = d => [...d.legs.flatMap(l => l.pts), ...d.st.map(s => [place(s).lat, place(s).lon]), ...d.acts.filter(a => "lat" in a).map(a => [a.lat, a.lon])];
  const view = (d, o) => MAP.fit(ptsOf(d), { zoom: d.legs.length ? 1.2 : 1.5, az: "beau", ...o });
  function overview(ms) { const pts = P.flatMap(d => d.legs.flatMap(l => l.pts)); MAP.fit(pts.length ? pts : [[34.3, 135.2], [36.4, 139.9]], { zoom: 1.08, pol: innerWidth < innerHeight ? .55 : 1, ms }); }
  const reframe = () => { const d = cur(); d ? view(d) : overview(); };
  function see(i) { stopRide(); const a = cur()?.acts[i]; if (a) { MAP.goTo(a.lat, a.lon, 5); light(a.t); } }
  const light = t => { for (const e of document.querySelectorAll(".pin.spot")) e.classList.toggle("lit", e.getAttribute("aria-label") === t); };
  function idea(id) {   // propose de l'ajouter au jour ouvert, sinon au jour dont la route passe le plus près
    const p = place(id); let best = cur(), d0 = 1e9; if (!best) for (const d of P) for (const q of d.legs.flatMap(l => l.pts).filter((_, i) => !(i % 6))) { const h = C.hav(q, [p.lat, p.lon]); if (h < d0) { d0 = h; best = d; } }
    MAP.goTo(p.lat, p.lon, 14); banner(p.name, p.info, best && st.ready ? `Ajouter au jour ${best.n}` : "", () => { endPick(); change(() => { const d = st.S.days[best.id], s = d.stops.filter(place); d.stops = s.length > 1 || best.from !== s[0] ? [...s.slice(0, -1), id, ...s.slice(-1)] : [...s, id]; }); select(best.id); });
  }
  function banner(t, s, act, f) { const b = $("pick"), k = b.querySelector(".btn"); b.querySelector("b").textContent = t; b.querySelector("span").textContent = s; k.hidden = !act; k.textContent = act; k.onclick = f || null; b.hidden = false; layout(); }
  function pickOn(name, cb) { picking = cb; $("stage").classList.add("pick"); if (narrow.matches) sheet("peek"); banner(name, "Touche la carte pour choisir l'endroit"); }
  function endPick() { if (picking && narrow.matches) sheet("half"); picking = null; $("stage").classList.remove("pick"); $("pick").hidden = true; }
  MAP.onClick((lat, lon) => { if (!picking) return; const f = picking; endPick(); f(+lat.toFixed(5), +lon.toFixed(5)); });
  const newPlace = name => pickOn(name || "Nouvelle étape", (lat, lon) => { const id = "x" + uid(); change(() => { st.S.places[id] = { name: name || "Nouvelle étape", lat, lon }; D().stops = [...cur().st, id]; }); reframe(); });
  MAP.onView(v => { $("compass").firstElementChild.style.transform = `rotate(${v.az}rad)`; $("compass").setAttribute("aria-label", "Remettre le nord en haut, vue vers le " + C.compass(-v.az * 180 / Math.PI)); const s = C.scaleBar(v.kmPerPx, narrow.matches ? 72 : 100); if (s) { $("scale").firstElementChild.style.width = s.px + "px"; if (seen !== s.label) $("scale").lastElementChild.textContent = seen = s.label; } });

  // ---------- Profil et lecture ----------
  let run = null, riding = false, speed = 1, vue = "moto";
  function dock() {
    const c = cur(), src = c ? [c] : P, legs = src.flatMap(d => d.legs), key = JSON.stringify([c?.id || "", legs.map(l => [l.a, l.b, l.km, l.pts.length])]); if (run?.key === key) { run.ev = C.events(legs, c?.acts, place); return paint(); }
    if (riding) stopRide(); const t = C.track(legs.flatMap(l => l.pts)); $("dock").hidden = !t || mapDead; if (!t) { run = null; MAP.setRider(null); return layout(); }
    const N = 240, al = Array.from({ length: N + 1 }, (_, i) => { const q = t.at(i / N); return Math.max(0, MAP.altAt(q.lat, q.lon)); }), total = legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), ends = []; let n = -1; for (const d of src) if (d.legs.length) { n += d.legs.reduce((s, l) => s + l.pts.length, 0); ends.push([t.cum[n] / t.len, d]); }
    run = { key, t, al, km: total, f: 0, ev: C.events(legs, c?.acts, place), ends, legs, from: place(legs[0].a).name, top: Math.max(...al) }; MAP.setRider(t); paint(); layout();
  }
  function paint() {
    if (!run) return; const s = $("prof"), w = s.clientWidth || 300, h = s.clientHeight || 60, max = Math.max(500, run.top) * 1.02, N = run.al.length - 1, X = f => f * w, Y = a => h - 2 - a / max * (h - 12), k = Math.round(run.f * N), path = a => a.map((v, i) => (i ? "L" : "M") + X(i / N).toFixed(1) + " " + Y(v).toFixed(1)).join(""), alt = f => run.al[Math.round(f * N)], roule = mode === "rouler", x = X(run.f).toFixed(1), y = Y(run.al[k]).toFixed(1);
    s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.innerHTML = `<path class="a" d="${path(run.al)}L${w} ${h}L0 ${h}Z"/>${k ? `<path class="p" d="${path(run.al.slice(0, k + 1))}L${x} ${h}L0 ${h}Z"/>` : ""}<path class="l" d="${path(run.al)}"/>${run.ev.filter(e => e.f < .995 && (sel || e.stop)).map(e => sel ? `<path class="t" d="M${X(e.f).toFixed(1)} ${Y(alt(e.f)).toFixed(1)}V${h}"/><circle class="o" cx="${X(e.f).toFixed(1)}" cy="${Y(alt(e.f)).toFixed(1)}" r="4"/>` : "").join("")}${roule || run.f ? `<path class="f" d="M${x} ${y}V${h}"/><circle class="c" cx="${x}" cy="${y}" r="7"/>` : ""}`;
    if (mode === "jour") bornes(w, alt);
    const at = run.f * run.km, e = C.nextEvent(run.ev, run.f), away = e && Math.max(1, Math.round(e.f * run.km - at)), day = sel ? cur() : (run.ends.find(x => x[0] >= run.f - 1e-6) || run.ends[run.ends.length - 1])?.[1];
    $("where").firstElementChild.textContent = "km " + nb(sel ? Math.floor(at * 10) / 10 : Math.floor(at), sel ? 1 : 0); $("where").lastElementChild.textContent = `sur ${nb(run.km)}, à ${nb(Math.round(run.al[k] / 10) * 10)} m`;
    if (roule && day) {
      const fini = run.f >= 1 || !e, stop = fini ? run.ev.filter(x => x.stop).pop() : e, id = stop.stop && run.legs.find(l => place(l.b).name === stop.name)?.b, num = stop.stop ? 0 : 1 + day.acts.filter(a => "lat" in a).findIndex(a => a.t === stop.name), k = (stop.stop ? kanjiDe(id) : num > 0 && C.kanji(num)) || C.kanji(day.n), q = $("prochain").lastElementChild.children, cle = k + stop.name + fini;
      if ($("sceau").dataset.k !== k) { $("sceau").dataset.k = k; $("sceau").innerHTML = sceau(k); } if (q[1].dataset.k !== cle) { q[1].dataset.k = cle; q[0].textContent = fini ? "Arrivée" : stop.stop ? "Prochain arrêt" : "À voir"; q[1].textContent = stop.name; } q[2].textContent = fini ? km(run.km) : `dans ${away} km`; if (!sel) enseigne(day);
    }
    s.setAttribute("aria-valuenow", Math.round(run.f * 100)); s.setAttribute("aria-valuetext", `km ${Math.round(at)} sur ${run.km}`); if (e && !e.stop && away <= 8) light(e.name); else if (run.f) light(null);
  }
  // Noms sous le profil : départ et arrivée d'abord, puis ce qui tient entre les deux
  function bornes(w, alt) {
    const L = [], pris = [], pose = (t, f, a) => { const l = t.length * 6.9 + 8, x = a === "l" ? 0 : a === "r" ? w - l : Math.max(0, Math.min(w - l, f * w - l / 2)); if (pris.some(([a, b]) => x < b + 8 && x + l > a - 8)) return; pris.push([x, x + l]); L.push(`<span style="${a === "r" ? "right:0" : `left:${x.toFixed(0)}px`}">${esc(t)}</span>`); };
    const m = f => { const v = Math.round(alt(f) / 10) * 10; return v ? `, ${nb(v)} m` : ""; }; pose(run.from + m(0), 0, "l"); pose(last(cur()) + m(1), 1, "r"); for (const e of [...run.ev].filter(e => e.f < .98 && e.f > .02).sort((a, b) => b.stop - a.stop)) pose(e.name, e.f); $("bornes").innerHTML = L.join("");
  }
  const scrub = f => { if (!run) return; run.f = Math.max(0, Math.min(1, f)); MAP.seek(run.f); paint(); };
  const mark = () => { $("ride").innerHTML = icon(riding ? "pause" : "play"); $("ride").setAttribute("aria-label", riding ? "Pause" : "Rouler"); };
  function stopRide() { if (!riding) return; riding = false; MAP.pause(); mark(); }
  function ride() {
    if (!run) return; if (riding) return stopRide(); if (mode !== "rouler") entrer(); riding = true; mark(); if (run.f >= 1) scrub(0);
    MAP.play(Math.max(10000, run.km * MAP.allure()) / speed, f => { run.f = f; paint(); }, () => { stopRide(); paint(); });
  }
  function entrer() { edit = false; endPick(); setMode("rouler"); setVue(sel ? "moto" : "large", false); drawMap(); layout(); paint(); }
  function setVue(v, go = true) { vue = v; $("app").dataset.vue = v; for (const b of $("vues").children) b.setAttribute("aria-pressed", b.dataset.vue === v); MAP.vue(v); if (!go) return; if (riding) { stopRide(); ride(); } MAP.follow(); }
  // Les trois vues : revenir de la lecture au jour qu'on traversait
  function aller(m) {
    if (!P.length || m === mode && m !== "voyage") return; if (m === "voyage") return home(); if (m === "rouler") { if (!run) { const d = P.find(x => x.legs.length); if (!d) return; select(d.id); } return ride(); }
    if (mode === "rouler") { stopRide(); if (sel) { setMode("jour"); panel(true); drawMap(); return view(cur()); } const d = run.ends.find(x => x[0] >= run.f - 1e-6)?.[1]; return select((d || P[0]).id); } select(P.some(d => d.id === connu) ? connu : P[0].id);
  }
  { const s = $("prof"), at = e => { const r = s.getBoundingClientRect(); stopRide(); scrub((e.clientX - r.left) / r.width); }; s.addEventListener("pointerdown", e => { s.setPointerCapture(e.pointerId); at(e); }); s.addEventListener("pointermove", e => e.buttons && at(e)); s.addEventListener("keydown", e => { const k = { ArrowLeft: -.02, ArrowRight: .02, Home: -1, End: 1 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); stopRide(); scrub(run.f + k); } }); const roProf = new ResizeObserver(paint); roProf.observe(s); }

  // ---------- Panneau flottant et volet mobile ----------
  let open = true, sheetAt = "half", pads = "";
  const heights = () => ({ peek: 124, half: Math.round(innerHeight * .46), full: Math.round(innerHeight * .86) }), haut = i => $(i).hidden ? 0 : $(i).offsetHeight;
  function sheet(to, px) { const h = px ?? heights()[to]; if (to) sheetAt = to; $("app").style.setProperty("--volet", h + "px"); if (to) layout(); }
  function layout(now) {
    const A = $("app"), tel = narrow.matches, m = mode, bande = m === "voyage" && open || tel && m === "voyage" ? $("panel").offsetHeight : 0, dockH = m === "voyage" ? 0 : haut("dock"), feuille = innerWidth <= 1180 ? 352 : 392, r = m === "jour" && open && !tel ? feuille + 40 : tel ? 12 : 24, pied = tel ? (m === "voyage" ? bande : m === "jour" ? heights()[sheetAt] : dockH + 12) + 8 : m === "voyage" ? bande + 16 : dockH ? dockH + 40 : 24;
    A.style.setProperty("--droite", r + "px"); A.style.setProperty("--pied", pied + "px"); A.style.setProperty("--bande", bande + "px");
    const p = tel ? { voyage: { l: 20, r: 20, t: 176, b: bande + 112 }, jour: { l: 16, r: 16, t: 64, b: heights()[sheetAt] + 104 }, rouler: { l: 0, r: 0, t: 120, b: dockH + 28 + $("bas").offsetHeight } }[m] : { voyage: { l: 48, r: 48, t: 148, b: bande + 8 }, jour: { l: 32, r: r + 8, t: 104, b: pied }, rouler: { l: 0, r: 0, t: 0, b: dockH + 24 } }[m];
    const rects = ["panel", "open", "dock", "cadran", "scale", "vues", "marque", "modes", "enseigne", "prochain", "pick"].map(i => $(i)).filter(e => !e.hidden && e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }).filter(r => r[2] > r[0]);
    const k = JSON.stringify([p, rects]); if (now || k !== pads) { pads = k; MAP.setPad(p, now, rects); }
  }
  function fold(o) { open = o; $("panel").classList.toggle("shut", !o); $("panel").inert = !o && !narrow.matches; $("open").hidden = o || mode === "rouler"; layout(); reframe(); (o ? (sel ? $("fold") : $("plier")) : $("open"))?.focus({ preventScroll: true }); }
  { const g = $("grip"); let y0, h0, moved; g.addEventListener("pointerdown", e => { g.setPointerCapture(e.pointerId); y0 = e.clientY; h0 = $("panel").offsetHeight; moved = false; });
    g.addEventListener("pointermove", e => { if (y0 == null) return; const d = y0 - e.clientY; if (Math.abs(d) > 4) moved = true; if (moved) sheet(null, Math.max(80, Math.min(innerHeight * .92, h0 + d))); });
    const up = () => { if (y0 == null) return; y0 = null; if (!moved) return; const h = $("panel").offsetHeight, H = heights(); sheet(Object.keys(H).reduce((a, b) => Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a)); reframe(); }; g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    g.addEventListener("click", () => { if (moved) return; sheet(sheetAt === "half" ? "full" : "half"); if (sheetAt === "half") reframe(); }); }
  const relayout = () => { $("panel").inert = !open && !narrow.matches; sheet(sheetAt); layout(true); }; addEventListener("resize", relayout); new ResizeObserver(() => layout()).observe($("panel")); $("bas").addEventListener("transitionend", e => { if (e.target === $("bas")) layout(); });   // les commandes ont glissé : leur place à éviter a changé

  // ---------- Actions ----------
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function suggest(q) {
    const box = document.querySelector(".sug"), n = norm(q.trim()), here = cur()?.st.slice(-1)[0], h = here && place(here);
    const L = [...Object.keys(PLACES), ...Object.keys(st.S.places)].map(id => ({ id, ...place(id) })).filter(p => p.name && p.id !== here && (!n || norm(p.name + " " + p.info).includes(n))).sort((a, b) => h ? C.hav([h.lat, h.lon], [a.lat, a.lon]) - C.hav([h.lat, h.lon], [b.lat, b.lon]) : 0).slice(0, 8);
    box.innerHTML = L.map(p => `<button data-stop="${esc(p.id)}"><b>${esc(p.name)}</b><span>${esc(p.info)}</span></button>`).join("") + (q.trim() ? `<button data-stop=""><b>Placer « ${esc(q.trim())} » sur la carte</b></button>` : ""); box.hidden = !box.innerHTML;
  }
  function insert(at) { const a = P[at - 1], b = P[at], id = "j" + uid(), l = a?.st.slice(-1)[0]; change(() => st.S.days[id] = { pos: a ? (b ? (a.pos + b.pos) / 2 : a.pos + 10) : 10, title: "Journée libre", stops: l ? [l] : [], night: a?.night || "", acts: [], note: "" }); select(id); edit = true; panel(true); $("f-title").select(); }
  const move = k => { const d = cur(), t = P[d.n - 1 + k]; if (t) { change(() => { const p = d.pos; let q = t.pos; if (p === q) q += k; st.S.days[sel].pos = q; st.S.days[t.id].pos = p; }); view(cur()); } };
  const act = {
    fold: () => fold(false), ride, prev: () => step(-1), next: () => step(1), edit: () => { edit = true; panel(true); $("day").scrollTop = 0; hot(); }, done: () => { edit = false; panel(true); $("day").scrollTop = 0; hot(); },
    unstop: i => { change(() => D().stops = cur().st.filter((_, k) => k !== i)); reframe(); }, up: i => { change(() => { const a = [...cur().st];[a[i - 1], a[i]] = [a[i], a[i - 1]]; D().stops = a; }); reframe(); },
    pick: () => newPlace($("f-stop").value.trim()), unact: i => { change(() => D().acts.splice(i, 1)); toast("Activité supprimée"); },
    loc: i => { const id = sel; pickOn(D().acts[i].t || "Activité", (lat, lon) => change(() => { const a = st.S.days[id]?.acts[i]; if (a) Object.assign(a, { lat, lon }); })); },
    earlier: () => move(-1), later: () => move(1), after: () => insert(cur().n), delday: () => { const id = sel; home(); change(() => delete st.S.days[id]); toast("Jour supprimé"); overview(); }
  };
  $("days").addEventListener("click", e => { const r = e.target.closest(".row"); if (r) select(r.dataset.id); });
  { const montre = e => { const id = e.target.closest(".row")?.dataset.id || null; MAP.hover(id); fil(P.find(d => d.id === id)); }, rien = () => { MAP.hover(null); fil(); }; $("days").addEventListener("pointerover", montre); $("days").addEventListener("focusin", montre); $("days").addEventListener("pointerleave", rien); $("days").addEventListener("focusout", rien); }
  $("days").addEventListener("wheel", e => { const d = $("days"); if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && d.scrollWidth > d.clientWidth) { e.preventDefault(); d.scrollLeft -= e.deltaY; } }, { passive: false });
  $("day").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const q = b.dataset;
    if ("go" in q) { const p = place(q.go); stopRide(); MAP.goTo(p.lat, p.lon, 7); } else if ("see" in q) see(+q.see); else if ("stop" in q) { if (q.stop) { change(() => D().stops = [...cur().st, q.stop]); reframe(); } else newPlace($("f-stop").value.trim()); } else if (q.do) act[q.do](+q.i);
  });
  $("day").addEventListener("input", e => {
    const t = e.target, q = t.dataset; if (!D()) return; if (t.id === "f-stop") return suggest(t.value); if (t.id === "f-act") return hot();
    if (q.ok) change(() => D().acts[q.ok].ok = t.checked); else if (q.f) change(() => D()[q.f] = t.value, `days/${sel}|${q.f}`); else if (q.a) change(() => D().acts[q.i][q.a] = t.value, `days/${sel}|${q.a}${q.i}`);
  });
  $("day").addEventListener("focusin", e => { if (e.target.id === "f-stop") suggest(e.target.value); else if (!e.target.closest(".sug")) { const b = document.querySelector(".sug"); if (b) b.hidden = true; } });
  $("day").addEventListener("focusout", () => setTimeout(() => { if (stale && !$("day").contains(document.activeElement)) panel(true); }, 150));
  $("day").addEventListener("submit", e => { e.preventDefault(); const v = $("f-act").value.trim(); if (!v) return; $("f-act").value = ""; change(() => D().acts.push({ t: v, d: "", ok: false })); $("f-act").focus(); });
  let toastT; function toast(t) { $("toast").hidden = false; $("toast").firstElementChild.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $("toast").hidden = true, 7000); }
  const undo = () => { st.undo(); $("toast").hidden = true; };
  $("title").addEventListener("input", e => change(() => st.S.meta = { ...st.S.meta, title: e.target.value }, "trip/meta|title")); $("start").addEventListener("change", e => change(() => st.S.meta = { ...st.S.meta, start: e.target.value }));
  const nextMay = () => { const n = new Date(); return (n.getMonth() > 3 ? n.getFullYear() + 1 : n.getFullYear()) + "-05-15"; };
  $("tpl").onclick = e => { const b = e.target.closest("[data-k]"); if (!b || !st.ready) return; const t = TEMPLATES[b.dataset.k], had = P.length; started = true; $("tpl").hidden = true; change(() => { st.S.days = {}; t.days.forEach((d, i) => st.S.days["j" + String(i + 1).padStart(2, "0") + uid().slice(0, 4)] = { pos: (i + 1) * 10, ...JSON.parse(JSON.stringify(d)) }); st.S.meta = { ...st.S.meta, title: t.title, start: st.S.meta.start || nextMay() }; }); if (had) toast("Programme remplacé par le modèle"); overview(); };
  const menu = o => { $("menu").hidden = !o; $("more").setAttribute("aria-expanded", o); if (!o && P.length) $("tpl").hidden = true; }; $("more").onclick = () => menu($("menu").hidden);
  addEventListener("pointerdown", e => { if (!e.target.closest("#menu,#more,#tpl,#toast")) { if (!$("menu").hidden || !$("tpl").hidden && P.length) menu(false); } });
  $("modes").onclick = e => { const b = e.target.closest("button"); if (b) aller(b.dataset.mode); }; $("vues").onclick = e => { const b = e.target.closest("button"); if (b) setVue(b.dataset.vue); }; $("retour").onclick = () => mode === "rouler" && sel ? aller("jour") : home();
  $("mod").onclick = () => { $("menu").hidden = true; $("more").setAttribute("aria-expanded", false); templates(); }; $("add").onclick = () => insert(P.length); $("undo").onclick = undo; $("toast").lastElementChild.onclick = undo;
  $("open").onclick = () => fold(true); $("plier").onclick = () => fold(false); $("pickx").onclick = endPick;
  function setFlat(f) { stopRide(); MAP.setFlat(f); $("flat").setAttribute("aria-pressed", f); mode === "rouler" ? MAP.follow() : reframe(); try { store0?.setItem("roadtrip-vue", f ? "2" : "3"); } catch (e) { /* préférence non gardée */ } }
  $("flat").onclick = () => setFlat($("flat").getAttribute("aria-pressed") !== "true"); $("all").onclick = () => { stopRide(); sel || mode !== "voyage" ? home() : overview(); }; $("compass").onclick = () => { stopRide(); MAP.north(); };
  $("zi").onclick = () => MAP.zoom(.6); $("zo").onclick = () => MAP.zoom(1.65); $("ideas").onclick = () => { ideas = !ideas; $("ideas").setAttribute("aria-pressed", ideas); if (!picking) $("pick").hidden = true; drawMap(); };
  $("ride").onclick = ride; $("speed").onclick = () => { speed = { 1: 2, 2: 4, 4: 1 }[speed]; $("speed").textContent = "× " + speed; if (riding) { stopRide(); ride(); } };
  addEventListener("keydown", e => {
    const field = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName); if (e.key === "Escape") { const b = document.querySelector(".sug"); if (b && !b.hidden) b.hidden = true; else if (!$("menu").hidden || !$("tpl").hidden && P.length) menu(false); else if (!$("pick").hidden) endPick(); else if (mode === "rouler") aller(sel ? "jour" : "voyage"); else if (sel && !field) edit ? act.done() : home(); return; }
    if (field) return; if (e.ctrlKey || e.metaKey) { if (e.key === "z") { e.preventDefault(); undo(); } return; }
    if (e.key === "[") step(-1); else if (e.key === "]") step(1); else if (e.target !== $("stage")) return;
    else { const f = { ArrowUp: () => MAP.pan(0, -1), ArrowDown: () => MAP.pan(0, 1), ArrowLeft: () => MAP.pan(-1, 0), ArrowRight: () => MAP.pan(1, 0), "+": () => MAP.zoom(.6), "=": () => MAP.zoom(.6), "-": () => MAP.zoom(1.65), q: () => MAP.turn(-.4), e: () => MAP.turn(.4), n: MAP.north, " ": ride }[e.key]; if (f) { e.preventDefault(); f(); } }
  });
  addEventListener("pagehide", st.flush);

  // Une nouvelle version de la page recharge tout : on retrouve le jour ouvert et les champs en cours.
  let kept = {}; function hot() { window.claude?.hot?.snapshot?.(() => ({ sel, edit, stop: $("f-stop")?.value || "", act: $("f-act")?.value || "" })); }
  function restore() { hot(); const k = kept; kept = {}; if (!k.sel || !P.some(d => d.id === k.sel)) return false; select(k.sel); if (k.edit) { edit = true; panel(true); $("f-stop").value = k.stop || ""; $("f-act").value = k.act || ""; } return true; }

  // ---------- Démarrage ----------
  for (const [i, n, t] of [["more", "ellipsis"], ["retour", "chevron-left"], ["plier", "arrow-down"], ["open", "panel-left-open", "Programme"], ["zi", "plus"], ["zo", "minus"], ["flat", "layers"], ["all", "maximize"], ["ideas", "lightbulb"], ["pickx", "x"], ["add", "plus", "Ajouter un jour"], ["undo", "undo-2", "Annuler la dernière modification"], ["mod", "calendar", "Repartir d'un modèle"]]) $(i).innerHTML = icon(n) + (t ? esc(t) : "");
  for (const b of document.querySelectorAll("#ctl button")) b.title = b.getAttribute("aria-label"); mark(); setMode("voyage"); setVue("moto", false); relayout(); MAP.setReperes(REPERES.map(([type, lat, lon, ry]) => ({ type, lat, lon, ry }))); document.fonts?.addEventListener("loadingdone", () => { MAP.mesurer(); layout(); });
  let f2 = false; try { f2 = store0?.getItem("roadtrip-vue") === "2"; } catch (e) { /* 3D par défaut */ } if (f2) { MAP.setFlat(true); $("flat").setAttribute("aria-pressed", true); }
  async function boot() {
    const local = () => { st.goLocal(); say("Modifications gardées dans ce navigateur seulement"); }; if (!window.claude?.use) return local();
    const slow = setTimeout(() => { if (!st.ready) say("Le programme met du temps à répondre. La carte reste utilisable en attendant."); }, 10000), db = await window.claude.use("db"); if (!db) { clearTimeout(slow); return local(); } st.connect(db);
  }
  const start = () => { MAP.load(p => $("load").lastElementChild.style.setProperty("--p", p)).then(() => { $("load").hidden = true; run = null; panel(); drawMap(); if (mode === "voyage") overview(0); }, () => { $("load").textContent = "La carte en relief n'est pas disponible ici, le programme reste modifiable"; }); boot(); };
  if (window.claude?.hot?.ready) window.claude.hot.ready(d => { kept = d || {}; start(); }); else start();
  window.ROADTRIP = { map: MAP, store: st, get plan() { return P; } };   // pour les tests
}
