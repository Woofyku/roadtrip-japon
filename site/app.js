// Interface : programme en lecture ou en modification, liaison avec la carte et le magasin.
{
  const $ = i => document.getElementById(i), C = CORE, esc = C.esc, uid = () => Math.random().toString(36).slice(2, 10);
  // Sans WebGL, le programme reste utilisable : une carte muette prend la place de l'autre.
  let mapDead = false, MAP; try { MAP = makeMap(); } catch (e) { mapDead = true; MAP = new Proxy({}, { get: (_, k) => k === "load" ? () => Promise.reject(e) : k === "view" ? {} : k === "altAt" ? () => 0 : () => { } }); }
  let store0 = null; try { store0 = localStorage; } catch (e) { /* stockage interdit */ }
  const say = t => { $("msg").textContent = t; $("msg").hidden = !t; };
  const st = createStore({ onChange: changed, say, storage: store0 });
  const place = C.places(PLACES, () => st.S.places), leg = C.router(LEGS, place), plan = () => C.plan(st.S.days, place, leg);
  let sel = null, edit = false, ideas = false, picking = null, P = [], started = false, seen = "";
  const narrow = matchMedia("(max-width:780px)"), cur = () => P.find(d => d.id === sel), D = () => st.S.days[sel];
  const dshort = i => C.dateAt(st.S.meta.start, i)?.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) || "Jour " + (i + 1);
  const last = d => d.st.length ? place(d.st[d.st.length - 1]).name : "";
  const km = n => n.toLocaleString("fr-FR") + " km";

  // ---------- Panneau : liste ----------
  function summary() {
    const s = st.S.meta, a = C.dateAt(s.start, 0), b = C.dateAt(s.start, P.length - 1), f = (d, o) => d.toLocaleDateString("fr-FR", o);
    if (document.activeElement !== $("title")) $("title").value = s.title || "Roadtrip moto Japon"; if (document.activeElement !== $("start")) $("start").value = s.start || "";
    $("sum").textContent = P.length ? [P.length + (P.length > 1 ? " jours" : " jour"), km(P.reduce((t, d) => t + d.km, 0)), a && (a.getMonth() === b.getMonth() ? f(a, { day: "numeric" }) : f(a, { day: "numeric", month: "short" })) + " – " + f(b, { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", ") : "";
    $("srcroad").textContent = P.some(d => d.est) ? "Certains tracés sont estimés à vol d'oiseau." : "Routes OSRM, © contributeurs OpenStreetMap."; $("undo").disabled = !st.canUndo; for (const i of ["add", "mod", "start", "title"]) $(i).disabled = !st.ready;
  }
  const rowHtml = d => `${shield(d.n)}<span><b>${esc(d.title || "Sans titre")}</b><small>${esc([dshort(d.n - 1), last(d)].filter(Boolean).join(", "))}</small></span><em>${d.legs.length ? (d.est ? "≈ " : "") + km(d.km) : "à pied"}</em>`;
  const listHtml = () => { $("days").innerHTML = P.map(d => `<li><button class="row" data-id="${esc(d.id)}">${rowHtml(d)}</button></li>`).join(""); };
  function templates(first) {
    $("tpl").hidden = false; $("tpl").innerHTML = `<p>${first ? "Choisis un point de départ, tout se modifie ensuite" : "Un modèle remplace le programme actuel. Tu peux annuler juste après."}</p>` + Object.entries(TEMPLATES).map(([k, t]) => `<button class="opt" data-k="${k}"><b>${esc(t.name)}</b><span>${esc(t.info)}</span></button>`).join("");
  }

  // ---------- Panneau : un jour ----------
  const bar = d => `<div class="dh"><button class="back" data-do="back">${icon("chevron-left")}Programme</button><button class="ib" data-do="prev" aria-label="Jour précédent" ${d.n === 1 ? "disabled" : ""}>${icon("chevron-left")}</button><button class="ib" data-do="next" aria-label="Jour suivant" ${d.n === P.length ? "disabled" : ""}>${icon("chevron-right")}</button></div>`;
  function readHtml(d) {
    let n = 0; const way = d.legs.length ? [{ id: d.from }, ...d.legs.map(l => ({ id: l.b, l }))] : [], url = C.mapsUrl(d, place);
    return `${bar(d)}<div class="dt">${shield(d.n)}<div><h2 tabindex="-1">${esc(d.title || "Sans titre")}</h2><p>${esc(dshort(d.n - 1))}${d.legs.length ? `, ${d.est ? "environ " : ""}${km(d.km)}, ${C.hm(d.min)}` : ", à pied"}</p></div></div>
     ${way.length ? `<div class="sec"><h3>Route</h3><ol class="way">${way.map(w => `<li><button data-go="${esc(w.id)}">${esc(place(w.id).name)}</button>${w.l ? `<span>${w.l.ferry ? "ferry, " + C.hm(w.l.min) : (w.l.est ? "≈ " : "") + km(w.l.km)}</span>` : ""}</li>`).join("")}</ol></div>` : ""}
     ${d.acts.length ? `<div class="sec"><h3>À faire</h3>${d.acts.map((a, i) => `<div class="act${a.ok ? " ok" : ""}"><input type="checkbox" id="k-${i}" data-ok="${i}" ${a.ok ? "checked" : ""} aria-label="Fait : ${esc(a.t)}"><div>${"lat" in a ? `<button class="t" data-see="${i}">${esc(a.t)}</button>` : `<b class="t">${esc(a.t)}</b>`}${a.d ? `<p>${esc(a.d)}</p>` : ""}</div>${"lat" in a ? `<span class="n" aria-hidden="true">${++n}</span>` : ""}</div>`).join("")}</div>` : ""}
     ${d.night || d.note ? `<div class="sec"><h3>Nuit et notes</h3>${d.night ? `<div class="night">${icon("moon")}<p>${esc(d.night)}</p></div>` : ""}${d.note ? `<div class="memo">${icon("notebook-pen")}<p>${esc(d.note)}</p></div>` : ""}</div>` : ""}
     <div class="foot"><button class="btn pri" data-do="edit">${icon("pencil")}Modifier</button>${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon("external-link")}Google Maps</a>` : ""}</div>`;
  }
  const editHtml = d => `${bar(d)}<div class="ed">
     <div class="sec"><h3><label for="f-title">Titre</label></h3><input class="in" id="f-title" data-f="title" maxlength="200" value="${esc(d.title)}"></div>
     <div class="sec"><h3>Étapes, la dernière est la nuit</h3><ol class="chips">${d.st.map((s, i) => { const t = esc(place(s).name); return `<li><span>${t}</span>${i ? `<button class="ib" data-do="up" data-i="${i}" aria-label="Avancer ${t}">${icon("arrow-up")}</button>` : ""}<button class="ib" data-do="unstop" data-i="${i}" aria-label="Retirer ${t}">${icon("x")}</button></li>`; }).join("")}</ol>
      <div class="two"><input class="in" id="f-stop" placeholder="Ajouter une étape" autocomplete="off" aria-label="Ajouter une étape"><button class="btn" data-do="pick" aria-label="Poser une étape sur la carte">${icon("map-pin-plus")}</button><div class="sug" hidden></div></div></div>
     <div class="sec"><h3>Activités</h3><div>${d.acts.map((a, i) => `<div class="ea"><input class="in" id="t-${i}" data-a="t" data-i="${i}" value="${esc(a.t)}" aria-label="Activité"><div class="tools"><button class="ib" data-do="loc" data-i="${i}" aria-label="${"lat" in a ? "Déplacer" : "Placer"} sur la carte : ${esc(a.t)}">${icon("map-pin")}</button><button class="ib" data-do="unact" data-i="${i}" aria-label="Supprimer ${esc(a.t)}">${icon("trash-2")}</button></div><input class="in d" id="d-${i}" data-a="d" data-i="${i}" value="${esc(a.d)}" placeholder="Détail" aria-label="Détail"></div>`).join("")}</div>
      <form class="two"><input class="in" id="f-act" placeholder="Ajouter une activité" aria-label="Ajouter une activité"><button class="btn" aria-label="Ajouter l'activité">${icon("plus")}</button></form></div>
     <div class="sec"><h3><label for="f-night">Où dormir</label></h3><input class="in" id="f-night" data-f="night" value="${esc(d.night)}"></div>
     <div class="sec"><h3><label for="f-note">Notes</label></h3><textarea class="in" id="f-note" data-f="note">${esc(d.note)}</textarea></div></div>
     <div class="foot"><button class="btn pri" data-do="done">${icon("check")}Terminé</button><button class="btn" data-do="earlier" aria-label="Avancer ce jour" ${d.n === 1 ? "disabled" : ""}>${icon("arrow-up")}</button><button class="btn" data-do="later" aria-label="Reculer ce jour" ${d.n === P.length ? "disabled" : ""}>${icon("arrow-down")}</button><button class="btn" data-do="after">${icon("plus")}Jour après</button><button class="btn del" data-do="delday">${icon("trash-2")}Supprimer ce jour</button></div>`;

  // Ne reconstruit pas un champ en cours de frappe, sauf demande explicite
  let stale = false;
  function panel(force) {
    const d = cur(), a = document.activeElement, typing = $("day").contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "checkbox";
    summary(); if (!st.ready && !P.length) { $("tpl").hidden = true; } else if (!P.length) templates(true);
    $("home").hidden = !!d; $("day").hidden = !d; if (!d) return listHtml();
    if (typing && !force) { stale = true; return; } stale = false; const id = $("day").contains(a) ? a.id : "", top = $("day").scrollTop;
    $("day").innerHTML = edit ? editHtml(d) : readHtml(d); $("day").scrollTop = top; if (id) $(id)?.focus({ preventScroll: true });
  }
  function changed(kind) {
    P = plan(); if (sel && !cur()) { sel = null; edit = false; }
    if (kind === "typing") { summary(); drawMap(); return; }
    if (kind === "ready" && !started && P.length) { started = true; panel(true); drawMap(); if (!restore()) overview(0); if (!st.local) say(""); return; }
    if (kind === "ready" && !st.local) say(""); panel(kind === "local"); drawMap(); hot();
  }
  const change = (fn, key) => st.change(fn, key);
  const swap = (el, cls) => { el.classList.remove("in-r", "in-l"); void el.offsetWidth; el.classList.add(cls); };

  function select(id, { from = sel, keepEdit = false } = {}) {
    stopRide(); const old = P.find(d => d.id === from), d = P.find(x => x.id === id); if (!d) return home();
    sel = id; edit = keepEdit && edit; endPick(); $("menu").hidden = true; $("more").setAttribute("aria-expanded", false); panel(true); $("day").scrollTop = 0; swap($("day"), old && old.n > d.n ? "in-l" : "in-r"); drawMap(true);
    const near = !old || Math.abs(old.n - d.n) === 1, road = d.legs.flatMap(l => l.pts); view(d, { tour: old && near && road.length ? (old.n < d.n ? road : [...road].reverse()) : null }); $("day").querySelector("h2")?.focus({ preventScroll: true }); hot();
  }
  function home() { stopRide(); const was = sel; sel = null; edit = false; endPick(); panel(true); swap($("home"), "in-l"); drawMap(); overview(); if (was) [...document.querySelectorAll(".row")].find(r => r.dataset.id === was)?.focus({ preventScroll: false }); hot(); }
  const step = k => { const d = cur(), n = P[d ? d.n - 1 + k : k > 0 ? 0 : P.length - 1]; if (n) select(n.id); };

  // ---------- Carte ----------
  const GEO = [["Mont Fuji, 3 776 m", 35.36, 138.73, 0, 70], ["Alpes du Nord", 36.42, 137.66, 0, 150], ["Alpes du Sud", 35.62, 138.2, 0, 90], ["Mont Haku", 36.155, 136.77, 0, 60], ["Lac Biwa", 35.33, 136.13, 0, 90], ["Péninsule d'Izu", 34.86, 138.95, 0, 110], ["Péninsule de Kii", 34.02, 135.9, 0, 190], ["Mer du Japon", 36.35, 135.4, 1, 0], ["Océan Pacifique", 33.75, 137.9, 1, 0], ["Nagoya", 35.17, 136.91, 0, 120], ["Baie de Tokyo", 35.42, 139.83, 1, 70]];
  const pin = (cls, html, lab, f) => { const b = document.createElement("button"); b.className = "pin " + cls; b.innerHTML = html + `<b>${esc(lab)}</b>`; b.setAttribute("aria-label", lab); b.tabIndex = -1; if (f) b.addEventListener("click", f); return b; };
  function drawMap(reveal) {
    const c = cur(); MAP.setLines(P.flatMap(d => d.legs.map(l => ({ pts: l.pts, day: d.id, on: d === c, ferry: l.ferry, crow: l.crow }))), reveal);
    const M = [], put = (el, p, pr, o = {}) => M.push({ el, lat: p.lat, lon: p.lon, pr, ...o }), nights = new Map(), used = new Set(P.flatMap(d => d.st));
    for (const d of P) if (d.st.length) { const k = d.st[d.st.length - 1]; nights.has(k) ? nights.get(k).push(d) : nights.set(k, [d]); }
    for (const [id, ds] of nights) { const on = ds.includes(c), p = place(id); put(pin(c ? (on ? "on" : "dim") : "", shield((on ? c : ds[0]).n), p.name, () => select(ds[(ds.indexOf(c) + 1) % ds.length].id)), p, on ? 100 : 60, { must: on }); }
    for (const id of used) if (!nights.has(id)) { const p = place(id), d = P.find(x => x.st.includes(id)); put(pin("stop" + (c ? (d === c ? " on" : " dim") : ""), "<i></i>", p.name, () => d === c ? MAP.goTo(p.lat, p.lon) : select(d.id)), p, d === c ? 90 : 40); }
    if (c) { let n = 0; c.acts.forEach((a, i) => { if ("lat" in a) { n++; const e = pin("spot" + (a.ok ? " done" : ""), `<i>${n}</i>`, a.t, () => see(i)); e.dataset.act = i; put(e, a, 80 - n); } }); }
    if (ideas) for (const id of Object.keys(PLACES)) if (!used.has(id)) { const p = place(id); put(pin("idea", "<i></i>", p.name, () => idea(id)), p, 30); }
    for (const [t, lat, lon, sea, max] of GEO) put(pin("geo" + (sea ? " sea" : ""), "", t), { lat, lon }, 5, { geo: true, max: max || 0 });
    MAP.setMarks(M); dock();
  }
  const ptsOf = d => [...d.legs.flatMap(l => l.pts), ...d.st.map(s => [place(s).lat, place(s).lon]), ...d.acts.filter(a => "lat" in a).map(a => [a.lat, a.lon])];
  const view = (d, o) => MAP.fit(ptsOf(d), { zoom: d.legs.length ? 1.4 : 1.8, ...o });
  function overview(ms) { const pts = P.flatMap(d => d.legs.flatMap(l => l.pts)); MAP.fit(pts.length ? pts : [[34.3, 135.2], [36.4, 139.9]], { zoom: 1.16, pol: .5, ms }); }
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
  let run = null, riding = false, speed = 1;
  function dock() {
    const c = cur(), src = c ? [c] : P, legs = src.flatMap(d => d.legs), key = JSON.stringify([c?.id || "", legs.map(l => [l.a, l.b, l.km, l.pts.length])]); if (run?.key === key) { run.ev = C.events(legs, c?.acts, place); return paint(); }
    if (riding) stopRide(); const t = C.track(legs.flatMap(l => l.pts)); $("dock").hidden = !t || mapDead; if (!t) { run = null; MAP.setRider(null); return layout(); }
    const N = 200, al = Array.from({ length: N + 1 }, (_, i) => { const q = t.at(i / N); return Math.max(0, MAP.altAt(q.lat, q.lon)); }), total = legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), ends = []; let n = -1; for (const d of src) if (d.legs.length) { n += d.legs.reduce((s, l) => s + l.pts.length, 0); ends.push([t.cum[n] / t.len, d]); }
    run = { key, t, al, km: total, f: 0, ev: C.events(legs, c?.acts, place), ends, name: c ? `${place(c.from).name} – ${last(c)}` : "Tout le trajet", top: Math.max(...al) }; MAP.setRider(c || riding ? t : null); paint(); layout();
  }
  function paint() {
    if (!run) return; const s = $("prof"), w = s.clientWidth || 300, h = s.clientHeight || 44, max = Math.max(500, run.top) * 1.1, N = run.al.length - 1, X = f => f * w, Y = a => h - 3 - a / max * (h - 10), k = Math.round(run.f * N), path = a => a.map((v, i) => (i ? "L" : "M") + X(i / N).toFixed(1) + " " + Y(v).toFixed(1)).join("");
    s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.innerHTML = `<path class="a" d="${path(run.al)}L${w} ${h}L0 ${h}Z"/>${run.ev.filter(e => e.stop && e.f < .995).map(e => `<path class="t" d="M${X(e.f).toFixed(1)} 0V${h}"/>`).join("")}<path class="l" d="${path(run.al)}"/>${k ? `<path class="g" d="${path(run.al.slice(0, k + 1))}"/>` : ""}<circle class="c" cx="${Math.max(5, Math.min(w - 5, X(run.f))).toFixed(1)}" cy="${Y(run.al[k]).toFixed(1)}" r="5"/>`;
    const at = Math.round(run.f * run.km), e = C.nextEvent(run.ev, run.f), away = e && Math.max(1, Math.round(e.f * run.km) - at), day = !sel && run.f && run.ends.find(x => x[0] >= run.f - 1e-6)?.[1];
    $("where").firstElementChild.textContent = run.f && e && run.f < 1 ? `${e.name} dans ${away} km` : run.f >= 1 ? "Arrivée à " + run.ev.filter(x => x.stop).pop().name : run.name;
    $("where").lastElementChild.textContent = run.f ? `${day ? "Jour " + day.n + ", " : ""}km ${at.toLocaleString("fr-FR")} sur ${run.km.toLocaleString("fr-FR")}, ${Math.round(run.al[k] / 10) * 10} m d'altitude` : `${km(run.km)}, point haut vers ${(Math.round(run.top / 50) * 50).toLocaleString("fr-FR")} m`;
    s.setAttribute("aria-valuenow", Math.round(run.f * 100)); s.setAttribute("aria-valuetext", `km ${at} sur ${run.km}`); if (e && !e.stop && away <= 8) light(e.name); else if (run.f) light(null);
    if (!sel) for (const r of document.querySelectorAll(".row")) r.classList.toggle("now", day?.id === r.dataset.id);
  }
  const scrub = f => { if (!run) return; if (!riding) MAP.setRider(run.t); run.f = Math.max(0, Math.min(1, f)); MAP.seek(run.f); paint(); };
  const mark = () => { $("ride").innerHTML = icon(riding ? "pause" : "play"); $("ride").setAttribute("aria-label", riding ? "Pause" : "Rouler"); };
  function stopRide() { if (!riding) return; riding = false; MAP.pause(); mark(); }
  function ride() {
    if (!run) return; if (riding) return stopRide(); riding = true; mark(); const f = run.f >= 1 ? 0 : run.f; MAP.setRider(run.t); MAP.seek(f); run.f = f;
    MAP.play(Math.max(10000, run.km * 130) / speed, f => { run.f = f; paint(); }, () => { stopRide(); setTimeout(() => !riding && reframe(), 900); });
  }
  { const s = $("prof"), at = e => { const r = s.getBoundingClientRect(); stopRide(); scrub((e.clientX - r.left) / r.width); }; s.addEventListener("pointerdown", e => { s.setPointerCapture(e.pointerId); at(e); }); s.addEventListener("pointermove", e => e.buttons && at(e)); s.addEventListener("keydown", e => { const k = { ArrowLeft: -.02, ArrowRight: .02, Home: -1, End: 1 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); stopRide(); scrub(run.f + k); } }); const roProf = new ResizeObserver(paint); roProf.observe(s); }

  // ---------- Panneau flottant et volet mobile ----------
  let open = true, sheetAt = "half", pads = "";
  const heights = () => ({ peek: 124, half: Math.round(innerHeight * .46), full: Math.round(innerHeight * .88) });
  function sheet(to, px) { const h = px ?? heights()[to]; if (to) sheetAt = to; $("app").style.setProperty("--sheet", h + "px"); if (to) layout(); }
  function layout(now) {
    const dockH = $("dock").hidden ? 0 : $("dock").offsetHeight + 8, p = narrow.matches ? { l: 0, r: 52, t: 32, b: heights()[sheetAt] + dockH } : { l: open ? 384 : 0, r: 60, t: 0, b: dockH ? dockH + 8 : 0 };
    $("app").style.setProperty("--pl", narrow.matches || !open ? "16px" : "384px"); const k = JSON.stringify(p); const rects = [...(narrow.matches || open ? ["panel"] : ["open"]), "dock", "ctl", "where-am-i", "pick"].map(i => $(i)).filter(e => !e.hidden).map(e => { const r = e.getBoundingClientRect(); return e.id === "panel" && !narrow.matches ? [0, 0, 376, innerHeight] : [r.left, r.top, r.right, r.bottom]; });
    if (now || k + rects !== pads) { pads = k + rects; MAP.setPad(p, now, rects); }
  }
  function fold(o) { open = o; $("panel").classList.toggle("shut", !o); $("panel").inert = !o && !narrow.matches; $("open").hidden = o; layout(); reframe(); (o ? $("fold") : $("open")).focus({ preventScroll: true }); }
  { const g = $("grip"); let y0, h0, moved; g.addEventListener("pointerdown", e => { g.setPointerCapture(e.pointerId); y0 = e.clientY; h0 = $("panel").offsetHeight; moved = false; });
    g.addEventListener("pointermove", e => { if (y0 == null) return; const d = y0 - e.clientY; if (Math.abs(d) > 4) moved = true; if (moved) sheet(null, Math.max(80, Math.min(innerHeight * .92, h0 + d))); });
    const up = () => { if (y0 == null) return; y0 = null; if (!moved) return; const h = $("panel").offsetHeight, H = heights(); sheet(Object.keys(H).reduce((a, b) => Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a)); reframe(); }; g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    g.addEventListener("click", () => { if (moved) return; sheet(sheetAt === "half" ? "full" : "half"); if (sheetAt === "half") reframe(); }); }
  const relayout = () => { $("panel").inert = !open && !narrow.matches; if (narrow.matches) sheet(sheetAt); else layout(true); }; addEventListener("resize", relayout);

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
    back: home, prev: () => step(-1), next: () => step(1), edit: () => { edit = true; panel(true); $("day").scrollTop = 0; hot(); }, done: () => { edit = false; panel(true); $("day").scrollTop = 0; hot(); },
    unstop: i => { change(() => D().stops = cur().st.filter((_, k) => k !== i)); reframe(); }, up: i => { change(() => { const a = [...cur().st];[a[i - 1], a[i]] = [a[i], a[i - 1]]; D().stops = a; }); reframe(); },
    pick: () => newPlace($("f-stop").value.trim()), unact: i => { change(() => D().acts.splice(i, 1)); toast("Activité supprimée"); },
    loc: i => { const id = sel; pickOn(D().acts[i].t || "Activité", (lat, lon) => change(() => { const a = st.S.days[id]?.acts[i]; if (a) Object.assign(a, { lat, lon }); })); },
    earlier: () => move(-1), later: () => move(1), after: () => insert(cur().n), delday: () => { const id = sel; home(); change(() => delete st.S.days[id]); toast("Jour supprimé"); overview(); }
  };
  $("days").addEventListener("click", e => { const r = e.target.closest(".row"); if (r) select(r.dataset.id); });
  $("days").addEventListener("pointerover", e => MAP.hover(e.target.closest(".row")?.dataset.id || null)); $("days").addEventListener("pointerleave", () => MAP.hover(null));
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
  $("more").onclick = () => { const m = $("menu"); m.hidden = !m.hidden; $("more").setAttribute("aria-expanded", !m.hidden); if (m.hidden && P.length) $("tpl").hidden = true; };
  $("mod").onclick = () => $("tpl").hidden ? templates() : $("tpl").hidden = true; $("add").onclick = () => insert(P.length); $("undo").onclick = undo; $("toast").lastElementChild.onclick = undo;
  $("fold").onclick = () => fold(false); $("open").onclick = () => fold(true); $("pickx").onclick = endPick;
  function setFlat(f) { stopRide(); MAP.setFlat(f); $("flat").setAttribute("aria-pressed", f); reframe(); try { store0?.setItem("roadtrip-vue", f ? "2" : "3"); } catch (e) { /* préférence non gardée */ } }
  $("flat").onclick = () => setFlat($("flat").getAttribute("aria-pressed") !== "true"); $("all").onclick = () => { stopRide(); sel ? home() : overview(); }; $("compass").onclick = () => { stopRide(); MAP.north(); };
  $("zi").onclick = () => MAP.zoom(.6); $("zo").onclick = () => MAP.zoom(1.65); $("ideas").onclick = () => { ideas = !ideas; $("ideas").setAttribute("aria-pressed", ideas); if (!picking) $("pick").hidden = true; drawMap(); };
  $("ride").onclick = ride; $("speed").onclick = () => { speed = { 1: 2, 2: 4, 4: 1 }[speed]; $("speed").textContent = speed + "×"; if (riding) { stopRide(); ride(); } };
  addEventListener("keydown", e => {
    const field = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName); if (e.key === "Escape") { const b = document.querySelector(".sug"); if (b && !b.hidden) b.hidden = true; else if (!$("pick").hidden) endPick(); else if (sel && !field) edit ? act.done() : home(); return; }
    if (field) return; if (e.ctrlKey || e.metaKey) { if (e.key === "z") { e.preventDefault(); undo(); } return; }
    if (e.key === "[") step(-1); else if (e.key === "]") step(1); else if (e.target !== $("stage")) return;
    else { const f = { ArrowUp: () => MAP.pan(0, -1), ArrowDown: () => MAP.pan(0, 1), ArrowLeft: () => MAP.pan(-1, 0), ArrowRight: () => MAP.pan(1, 0), "+": () => MAP.zoom(.6), "=": () => MAP.zoom(.6), "-": () => MAP.zoom(1.65), q: () => MAP.turn(-.4), e: () => MAP.turn(.4), n: MAP.north, " ": ride }[e.key]; if (f) { e.preventDefault(); f(); } }
  });
  addEventListener("pagehide", st.flush);

  // Une nouvelle version de la page recharge tout : on retrouve le jour ouvert et les champs en cours.
  let kept = {}; function hot() { window.claude?.hot?.snapshot?.(() => ({ sel, edit, stop: $("f-stop")?.value || "", act: $("f-act")?.value || "" })); }
  function restore() { hot(); const k = kept; kept = {}; if (!k.sel || !P.some(d => d.id === k.sel)) return false; select(k.sel); if (k.edit) { edit = true; panel(true); $("f-stop").value = k.stop || ""; $("f-act").value = k.act || ""; } return true; }

  // ---------- Démarrage ----------
  for (const [i, n, t] of [["more", "ellipsis"], ["fold", "panel-left-close"], ["open", "panel-left-open", "Programme"], ["zi", "plus"], ["zo", "minus"], ["flat", "layers"], ["all", "maximize"], ["ideas", "lightbulb"], ["pickx", "x"], ["add", "plus", "Ajouter un jour"], ["undo", "undo-2", "Annuler la dernière modification"], ["mod", "calendar", "Repartir d'un modèle"]]) $(i).innerHTML = icon(n) + (t ? esc(t) : "");
  for (const b of document.querySelectorAll("#ctl button")) b.title = b.getAttribute("aria-label"); mark(); relayout();
  let f2 = false; try { f2 = store0?.getItem("roadtrip-vue") === "2"; } catch (e) { /* 3D par défaut */ } if (f2) { MAP.setFlat(true); $("flat").setAttribute("aria-pressed", true); }
  async function boot() {
    const local = () => { st.goLocal(); say("Modifications gardées dans ce navigateur seulement"); }; if (!window.claude?.use) return local();
    const slow = setTimeout(() => { if (!st.ready) say("Le programme met du temps à répondre. La carte reste utilisable en attendant."); }, 10000), db = await window.claude.use("db"); if (!db) { clearTimeout(slow); return local(); } st.connect(db);
  }
  const start = () => { MAP.load(p => $("load").lastElementChild.style.setProperty("--p", p)).then(() => { $("load").hidden = true; run = null; drawMap(); }, () => { $("load").textContent = "La carte 3D n'est pas disponible ici, le programme reste modifiable"; }); boot(); };
  if (window.claude?.hot?.ready) window.claude.hot.ready(d => { kept = d || {}; start(); }); else start();
  window.ROADTRIP = { map: MAP, store: st, get plan() { return P; } };   // pour les tests
}
