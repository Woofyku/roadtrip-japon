// Logique pure du roadtrip : aucune page, aucune carte, aucune base. Testée dans tests/unit.
(function (root, make) { const c = make(); typeof module !== "undefined" ? module.exports = c : root.CORE = c; })(this, () => {
  const R = Math.PI / 180, text = (v, n = 2000) => typeof v === "string" ? v.slice(0, n) : typeof v === "number" ? String(v) : "";
  const num = v => v === null || v === "" || typeof v === "boolean" || typeof v === "object" ? NaN : Number(v);
  const lie = s => String(s ?? "").replace(/(\d) (?=\d{3}(?!\d)|(?:km|m|h|min)(?![a-zà-ÿ0-9]))/g, "$1\u00a0").replace(/\bmi-(?=[a-zà-ÿ])/g, "mi-\u2060");   // « 2 000 m » et « mi-avril » restent sur une ligne
  const latlon = (a, b) => { const lat = num(a), lon = num(b); return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null; };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

  // ---------- Géographie ----------
  const hav = (a, b) => { const d = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(d)); };
  const bearing = (a, b) => { const l = (b[1] - a[1]) * R, y = Math.sin(l) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos(l); return (Math.atan2(y, x) / R + 360) % 360; };
  const compass = d => ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"][Math.round(((d % 360) + 360) % 360 / 45) % 8];
  const decode = s => { const o = []; let i = 0, a = 0, b = 0; const nx = () => { let r = 0, sh = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << sh; sh += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += nx(); b += nx(); o.push([a / 1e5, b / 1e5]); } return o; };
  function scaleBar(kmPerPx, max) {
    if (!(kmPerPx > 0) || !isFinite(kmPerPx)) return null;
    const top = kmPerPx * max, p = 10 ** Math.floor(Math.log10(top) + 1e-9), km = [5, 2, 1].map(m => m * p).find(v => v <= top * (1 + 1e-9));
    return { km, px: Math.round(km / kmPerPx), label: km >= 1 ? km + " km" : Math.round(km * 1000) + " m" };
  }
  const zoomAt = (target, point, f) => target.map((v, i) => point[i] + (v - point[i]) * f);
  // Zone libre d'un écran w × h une fois les panneaux retirés, avec son centre
  const frame = (w, h, p) => { const fw = Math.max(160, w - p.l - p.r), fh = Math.max(120, h - p.t - p.b); return { w: fw, h: fh, cx: Math.min(w, p.l + (w - p.l - p.r) / 2), cy: Math.max(fh / 2, p.t + (h - p.t - p.b) / 2) }; };

  // ---------- Piste : une position le long d'une route ----------
  function track(pts) {
    if (!pts || pts.length < 2) return null;
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
    const len = cum[cum.length - 1]; if (!len) return null;
    const seg = d => { let a = 1, b = cum.length - 1; while (a < b) { const m = (a + b) >> 1; cum[m] < d ? a = m + 1 : b = m; } return a; };
    const pos = f => { const d = Math.max(0, Math.min(1, f)) * len, i = seg(d), k = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
    return {
      cum, len, pts,
      at(f) { const [lat, lon] = pos(f), w = Math.min(.02, 1.5 / len), a = pos(Math.min(f, 1 - w)), b = pos(Math.min(f, 1 - w) + w); return { lat, lon, heading: bearing(a, b) }; },
      nearest(p) {
        let best = { km: Infinity, f: 0 }; const c = Math.cos(p[0] * R);
        for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = (b[1] - a[1]) * c, dy = b[0] - a[0], n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, ((p[1] - a[1]) * c * dx + (p[0] - a[0]) * dy) / n)) : 0, km = hav(p, [a[0] + dy * t, a[1] + (b[1] - a[1]) * t]); if (km < best.km) best = { km, f: (cum[i - 1] + (cum[i] - cum[i - 1]) * t) / len }; }
        return best;
      }
    };
  }
  // Ce qu'on croise en roulant : fins de tronçon et activités à moins de 6 km de la route
  function events(legs, acts, place) {
    const t = track(legs.flatMap(l => l.pts)); if (!t) return [];
    const total = legs.reduce((s, l) => s + l.km, 0) || 1; let km = 0;
    const o = []; let n = -1;
    for (const l of legs) { n += l.pts.length; km += l.km; o.push({ name: place(l.b)?.name || "", f: t.cum[n] / t.len, stop: true }); }
    for (const a of acts || []) { const p = latlon(a?.lat, a?.lon); if (!p) continue; const q = t.nearest([p.lat, p.lon]); if (q.km <= 6) o.push({ name: a.t, f: q.f, stop: false }); }
    return o.sort((a, b) => a.f - b.f).map(e => ({ ...e, km: Math.round(e.f * total) }));
  }
  const nextEvent = (ev, f) => ev.find(e => e.f > f + 1e-6) || null;

  // ---------- Lieux et tronçons ----------
  const places = (catalog, custom) => id => {
    if (typeof id !== "string") return null; const mine = custom();
    if (Object.hasOwn(mine, id)) { const c = mine[id], p = latlon(c?.lat, c?.lon); return p && { name: text(c.name, 200) || "Sans nom", ...p, info: "Lieu ajouté" }; }
    if (Object.hasOwn(catalog, id)) { const [name, lat, lon, info, gout = ""] = catalog[id]; return { name, lat, lon, info, gout }; }
    return null;
  };
  function router(LEGS, place) {
    const net = new Map(), cache = new Map(), add = (a, x) => net.has(a) ? net.get(a).push(x) : net.set(a, [x]);
    for (const [k, l] of Object.entries(LEGS)) { const [a, b] = k.split(">"); add(a, [b, false, l]); add(b, [a, true, l]); }
    const known = (a, b) => { for (const [n, rev, l] of net.get(a) || []) if (n === b) { const p = decode(l.p); return { km: l.km, min: l.min, pts: rev ? p.reverse() : p, ferry: !!l.f, est: !!l.e }; } };
    function chain(a, b, max) {   // plus court enchaînement de tronçons connus, sans ferry
      const dist = new Map([[a, 0]]), from = new Map(), todo = new Set([a]);
      while (todo.size) { let u = null; for (const x of todo) if (u === null || dist.get(x) < dist.get(u)) u = x; todo.delete(u); if (u === b) break; for (const [n, , l] of net.get(u) || []) if (!l.f && dist.get(u) + l.km < (dist.get(n) ?? Infinity)) { dist.set(n, dist.get(u) + l.km); from.set(n, u); todo.add(n); } }
      if (!(dist.get(b) < max)) return; const path = [b]; while (path[0] !== a) path.unshift(from.get(path[0]));
      const ls = path.slice(1).map((n, i) => known(path[i], n)); return { km: ls.reduce((s, l) => s + l.km, 0), min: ls.reduce((s, l) => s + l.min, 0), pts: ls.flatMap(l => l.pts), ferry: false, est: ls.some(l => l.est), via: path };
    }
    return (a, b) => {
      const A = place(a), B = place(b), key = [a, b, A.lat, A.lon, B.lat, B.lon].join(); if (cache.has(key)) return cache.get(key);
      const h = hav([A.lat, A.lon], [B.lat, B.lon]); let r = known(a, b) || chain(a, b, h * 1.9 + 15);
      if (!r) { const km = Math.round(h * 1.4); r = { km, min: Math.round(km / 42 * 60), pts: [[A.lat, A.lon], [B.lat, B.lon]], ferry: false, est: true, crow: true }; }
      cache.set(key, r); return r;
    };
  }

  // ---------- Programme ----------
  // Facultatifs : min = durée en minutes, h = heure fixe ("" : aucune), ou = étape où se passe une activité sans position
  function temporel(a) { const m = num(a.min); return { ...(m > 0 && m <= 1440 ? { min: Math.round(m) } : {}), ...(a.h === "" || enMin(a.h) !== null ? { h: a.h } : {}), ...(typeof a.ou === "string" ? { ou: a.ou.slice(0, 60) } : {}) }; }
  const prix = v => { const n = typeof v === "number" || typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? { prix: Math.round(Math.min(n, 9999999)) } : {}; };   // en yens, facultatif
  function cleanDay(d) {
    d = d && typeof d === "object" ? d : {};
    return {
      pos: Number.isFinite(d.pos) ? d.pos : 0, title: text(d.title), night: text(d.night), note: text(d.note, 20000), ...(enMin(d.go) === null ? {} : { go: d.go }), ...prix(d.prix), ...(d.pluie === true ? { pluie: true } : {}), ...(typeof d.virage === "string" && /^[a-z]{1,20}$/.test(d.virage) ? { virage: d.virage } : {}),
      stops: Array.isArray(d.stops) ? d.stops.filter(s => typeof s === "string").slice(0, 40) : [],
      acts: Array.isArray(d.acts) ? d.acts.filter(a => a && typeof a === "object").slice(0, 200).map(a => ({ t: text(a.t), d: text(a.d), ...latlon(a.lat, a.lon), ok: !!a.ok, ...temporel(a), ...prix(a.prix) })) : []
    };
  }
  function plan(days, place, leg) {   // chaque jour avec son départ, ses tronçons et ses totaux
    let prev = null;
    return Object.entries(days).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1)).map((d, i) => {
      const st = (Array.isArray(d.stops) ? d.stops : []).filter(place), way = prev && st.length ? [prev, ...st] : st, legs = [];
      for (let k = 1; k < way.length; k++) if (way[k] !== way[k - 1]) legs.push({ a: way[k - 1], b: way[k], ...leg(way[k - 1], way[k], d) });
      const o = { ...d, n: i + 1, from: prev, st, legs, km: legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), min: legs.reduce((s, l) => s + l.min, 0), est: legs.some(l => l.est) };
      if (st.length) prev = st[st.length - 1]; return o;
    });
  }
  const mapsUrl = (d, place) => {
    const way = d.legs.length ? [d.from ?? d.legs[0].a, ...d.st] : d.st, f = id => { const p = place(id); return p.lat + "," + p.lon; }; if (!way.length) return "";
    if (way.length === 1) return "https://www.google.com/maps/search/?api=1&query=" + f(way[0]);
    const par = d.legs.length ? d.legs.flatMap((l, i) => [...(l.par || []).map(p => p.join()), ...(i < d.legs.length - 1 ? [f(l.b)] : [])]) : way.slice(1, -1).map(f);   // une variante impose ses points de passage
    return "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + f(way[0]) + "&destination=" + f(way[way.length - 1]) + (par.length ? "&waypoints=" + par.join("%7C") : "");
  };

  // ---------- Affichage ----------
  const hm = m => { m = Math.round(m / 5) * 5; return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); };
  const dateAt = (start, i) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(start || ""); if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null; return new Date(+m[1], m[2] - 1, +m[3] + i); };

  // ---------- Horaire d'une journée ----------
  // En minutes depuis minuit. Route : temps OSRM plus un tiers pour les pauses, 50 km/h de moyenne au mieux.
  const enMin = s => { const m = typeof s === "string" && /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s); return m ? m[1] * 60 + +m[2] : null; };
  const heure = m => { m = (Math.round(m) % 1440 + 1440) % 1440; return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"); };
  const cinq = m => Math.round(m / 5) * 5, temps = l => l.ferry ? l.min : Math.max(l.min * 4 / 3, l.km * 1.2);
  // Durées, heures et infos pratiques des modèles, retrouvées par titre : un voyage enregistré avant elles en profite aussi
  function conseils(T, infos = {}, forts = []) { const A = new Map(), J = new Map(); for (const t of Object.values(T)) for (const d of t.days) { J.set(d.title, d.go); for (const a of d.acts) A.set(a.t, { ...a, fort: forts.includes(a.t), info: Object.hasOwn(infos, a.t) ? infos[a.t] : null }); } return { act: t => A.get(t) || {}, go: t => J.get(t) }; }
  // Étapes k : depart, route, trajet, etape, act, repas, libre, soir (coucher du soleil), nuit. at = heure, min = durée.
  function horaire(d, place, conseil, sol) {
    const legs = d.legs || [], t = track(legs.flatMap(l => l.pts)), PRES = 3, bouts = [], items = [], numeros = new Map(), pos = id => { const p = place(id); return p && [p.lat, p.lon]; };
    if (t) { let n = -1, km = 0, min = 0; for (const l of legs) { n += l.pts.length; km += l.km; min += temps(l) * (d.pluie && !l.ferry ? 1.2 : 1); bouts.push({ f: t.cum[n] / t.len, km, min, id: l.b, ferry: l.ferry }); } }
    const total = bouts.length ? bouts[bouts.length - 1].km : 0, entre = (x, de, vers) => { let p = { f: 0, km: 0, min: 0 }; for (const b of bouts) { if (x <= b[de]) return p[vers] + (b[vers] - p[vers]) * (b[de] > p[de] ? (x - p[de]) / (b[de] - p[de]) : 1); p = b; } return p[vers]; };
    // 1. Où se passe chaque activité, en km depuis le départ ; à moins de 3 km d'une étape, c'est l'étape
    const boucle = t && hav(pos(legs[0].a), pos(legs[legs.length - 1].b)) <= 6; let avant = 0;
    const acts = (d.acts || []).map((a, i) => {
      const c = conseil?.act(a.t) || {}, p = latlon(a.lat, a.lon), o = { i, min: a.min ?? c.min ?? 45, h: enMin(a.h ?? c.h), info: c.info, abri: !!a.abri, p: p && [p.lat, p.lon], km: avant }, ou = a.ou ?? c.ou, e = ou && bouts.filter(b => b.id === ou).pop();
      if (p && t) { const q = t.nearest(o.p); if (q.km <= 6) { o.km = entre(q.f, "f", "km"); if (boucle && (o.km <= 6 || o.km >= total - 6)) o.km = avant > PRES ? total : 0; } } else if (e) o.km = e.km;
      const b = [0, ...bouts.map(b => b.km)].reduce((x, y) => Math.abs(y - o.km) < Math.abs(x - o.km) ? y : x); if (Math.abs(b - o.km) <= PRES) o.km = b;
      avant = o.km; return o;
    });
    // 2. Le déroulé, point par point
    const depart0 = enMin(d.go) ?? enMin(conseil?.go(d.title)) ?? 540; let now = depart0, repas = false, route = 0, depart = null, arrivee = null, ici = null, lieu = t ? d.from : d.st?.[d.st.length - 1] ?? null, n = 0;
    const note = (k, min = 0, o = {}) => { items.push({ k, at: cinq(now), min, ...o }); now += min; }, manger = p => { repas = true; const o = ici || p, v = lieu || !o ? null : [d.from, ...bouts.map(b => b.id)].map(id => [hav(o, pos(id)), id]).sort((a, b) => a[0] - b[0])[0]; note("repas", 60, { id: lieu || (v && v[0] <= 5 ? v[1] : null) }); };
    const trajet = a => { const km = ici && a.p ? hav(ici, a.p) : 0; return km <= 1 ? { min: 0 } : t ? { km, par: "moto", min: cinq(5 + km * 2), court: km <= 4 } : km <= 1.6 ? { km, par: "pied", min: cinq(km * 17) } : { km, par: "metro", min: cinq(15 + km * 3) }; };
    function surPlace(l) {   // les heures fixes attendent leur tour, le reste suit la liste
      const libres = l.filter(a => a.h === null), fixes = l.filter(a => a.h !== null).sort((a, b) => a.h - b.h || a.i - b.i);
      while (libres.length || fixes.length) {
        const L = libres[0], F = fixes[0]; if (!repas && now >= 690 && now <= 870 && (L || F.h - now < 120)) manger((L || F).p);
        const a = F && (!L || now + trajet(L).min + L.min > F.h) ? fixes.shift() : libres.shift(), tr = trajet(a); if (tr.court) now += tr.min; else if (tr.min) note("trajet", tr.min, { km: tr.km, par: tr.par });
        if (a.h !== null && now < a.h) { if (a.h - now >= 20) note("libre", a.h - now); now = a.h; }
        const ouvre = a.abri && a.info?.de ? enMin(a.info.de) - now : 0; if (ouvre > 0 && ouvre <= 90) { if (ouvre >= 20) note("libre", ouvre); else now += ouvre; }   // un peu en avance devant un abri : on attend l'ouverture
        const o = { i: a.i, tard: a.h !== null && now > a.h ? now - a.h : 0, fixe: a.h !== null, ferme: !a.info?.de ? "" : now < enMin(a.info.de) ? "tôt" : now > enMin(a.info.a) ? "tard" : "" }; if (a.p) numeros.set(a.i, o.n = ++n); note("act", a.min, o); ici = a.p || ici;
      }
    }
    const aLa = km => acts.filter(a => a.km === km), tot = Math.min(...aLa(0).filter(a => a.h !== null).map(a => a.h));
    if (!t) { now = Math.min(now, tot); surPlace(acts); } else {
      now = Math.min(depart0 - aLa(0).filter(a => a.h === null).reduce((s, a) => s + a.min, 0), tot); surPlace(aLa(0)); if (depart0 - now >= 20) note("libre", depart0 - now); now = depart = Math.max(now, depart0); note("depart", 0, { id: d.from, nom: place(d.from).name });
      const pts = [...new Set([0, ...bouts.map(b => b.km), ...acts.map(a => a.km)])].sort((a, b) => a - b);
      for (let j = 1; j < pts.length; j++) {
        const a = pts[j - 1], b = pts[j], min = cinq(entre(b, "km", "min") - entre(a, "km", "min")), e = bouts.filter(x => x.km === b).pop();
        if (!repas && now <= 870 && (now >= 690 || now >= 660 && now + min > 750)) manger(); const midi = !repas && now < 750 && now + min >= 810; if (midi) repas = true;   // midi tombe en pleine route
        note("route", min + (midi ? 60 : 0), { km: b - a, f0: entre(a, "km", "f"), f1: entre(b, "km", "f"), ferry: !!bouts.find(x => b <= x.km).ferry, ...(midi ? { repas: true } : {}) }); route += min; ici = null; lieu = e ? e.id : null;
        if (e) { if (b === total) arrivee = now; ici = pos(e.id); note("etape", 0, { id: e.id, nom: place(e.id).name, fin: b === total }); } surPlace(aLa(b));
      }
    }
    // 3. Le soir : ce qu'il reste de jour, le coucher du soleil, la nuit
    const fin = now; if (sol) { const c = sol.coucher; if (c - now >= 30) note("libre", c - cinq(now), { fin: true }); let q = items.length; while (q && items[q - 1].at > c) q--; items.splice(q, 0, { k: "soir", at: c, min: 0 }); now = Math.max(now, c > fin ? c : 0); }
    items.push({ k: "nuit", at: sol && sol.coucher > fin ? sol.coucher : cinq(fin), min: 0 }); return { items, numeros, depart, arrivee, fin, route, surPlace: acts.reduce((s, a) => s + a.min, 0) };
  }
  // Lever et coucher du soleil, à une ou deux minutes près, à l'heure du Japon
  function soleil(lat, lon, date, fuseau = 9) {
    if (!date) return null; const j = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) - Date.UTC(2000, 0, 1, 12)) / 864e5) - lon / 360, m = (357.5291 + .98560028 * j) * R, l = m + (1.9148 * Math.sin(m) + .02 * Math.sin(2 * m) + .0003 * Math.sin(3 * m) + 282.9372) * R;
    const midi = j + .0053 * Math.sin(m) - .0069 * Math.sin(2 * l), dec = Math.asin(Math.sin(l) * Math.sin(23.4397 * R)), w = (Math.sin(-.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec)); if (Math.abs(w) > 1) return null;
    const at = x => Math.round((((x + .5) % 1 + 1) % 1 * 1440 + fuseau * 60) % 1440), a = Math.acos(w) / R / 360; return { lever: at(midi - a), coucher: at(midi + a) };
  }

  // ---------- Photos des lieux ----------
  function proche(dict, lat, lon, max) { let k = null, d = max; for (const [id, p] of Object.entries(dict || {})) { const h = hav(p, [lat, lon]); if (h <= d) { d = h; k = id; } } return k; }
  // Photo d'une activité : par son titre, sinon par l'endroit si on l'a renommée. D'une étape : par son nom, sinon la plus proche.
  function photos(dict) {
    const titre = new Map(), etape = new Map(), lieux = {}; for (const [k, p] of Object.entries(dict || {})) { for (const t of p.t || []) titre.set(t, k); for (const e of p.e || []) etape.set(e, k); if (p.p) lieux[k] = p.p; }
    const act = a => a.abri ? titre.get(a.t) || null : titre.get(a.t) || ("lat" in a ? proche(lieux, a.lat, a.lon, .4) : null), lieu = (id, p) => etape.get(id) || (p ? proche(lieux, p.lat, p.lon, 4) : null);
    // Une par jour : le temps fort, sinon une autre activité, sinon la destination, sans répéter celle d'un autre jour
    const jours = (P, place, fort) => { const o = {}, pris = new Set(); for (const d of P) { const c = [...d.acts.filter(fort), ...d.acts.filter(a => !fort(a))].map(act).concat([...d.st].reverse().map(id => lieu(id, place(id)))).filter(Boolean), k = c.find(k => !pris.has(k)) || c[0] || null; o[d.id] = k; pris.add(k); } return o; };
    return { act, lieu, jours };
  }

  return { clone: o => JSON.parse(JSON.stringify(o)), enMin, heure, temps, conseils, horaire, soleil, proche, photos, lie, esc, text, latlon, hav, bearing, compass, decode, scaleBar, zoomAt, frame, track, events, nextEvent, places, router, cleanDay, plan, mapsUrl, hm, dateAt };
});
