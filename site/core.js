// Logique pure du roadtrip : aucune page, aucune carte, aucune base. Testée dans tests/unit.
(function (root, make) { const c = make(); typeof module !== "undefined" ? module.exports = c : root.CORE = c; })(this, () => {
  const R = Math.PI / 180, text = (v, n = 2000) => typeof v === "string" ? v.slice(0, n) : typeof v === "number" ? String(v) : "";
  const num = v => v === null || v === "" || typeof v === "boolean" || typeof v === "object" ? NaN : Number(v);
  const lie = s => String(s ?? "").replace(/(\d) (?=\d{3}(?!\d)|(?:km|m|h|min)(?![a-zà-ÿ0-9]))/g, "$1\u00a0");   // « 2 000 m » reste sur une ligne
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
    if (Object.hasOwn(catalog, id)) { const [name, lat, lon, info] = catalog[id]; return { name, lat, lon, info }; }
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
      const ls = path.slice(1).map((n, i) => known(path[i], n)); return { km: ls.reduce((s, l) => s + l.km, 0), min: ls.reduce((s, l) => s + l.min, 0), pts: ls.flatMap(l => l.pts), ferry: false, est: ls.some(l => l.est) };
    }
    return (a, b) => {
      const A = place(a), B = place(b), key = [a, b, A.lat, A.lon, B.lat, B.lon].join(); if (cache.has(key)) return cache.get(key);
      const h = hav([A.lat, A.lon], [B.lat, B.lon]); let r = known(a, b) || chain(a, b, h * 1.9 + 15);
      if (!r) { const km = Math.round(h * 1.4); r = { km, min: Math.round(km / 42 * 60), pts: [[A.lat, A.lon], [B.lat, B.lon]], ferry: false, est: true, crow: true }; }
      cache.set(key, r); return r;
    };
  }

  // ---------- Programme ----------
  function cleanDay(d) {
    d = d && typeof d === "object" ? d : {};
    return {
      pos: Number.isFinite(d.pos) ? d.pos : 0, title: text(d.title), night: text(d.night), note: text(d.note, 20000),
      stops: Array.isArray(d.stops) ? d.stops.filter(s => typeof s === "string").slice(0, 40) : [],
      acts: Array.isArray(d.acts) ? d.acts.filter(a => a && typeof a === "object").slice(0, 200).map(a => ({ t: text(a.t), d: text(a.d), ...latlon(a.lat, a.lon), ok: !!a.ok })) : []
    };
  }
  function plan(days, place, leg) {   // chaque jour avec son départ, ses tronçons et ses totaux
    let prev = null;
    return Object.entries(days).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1)).map((d, i) => {
      const st = (Array.isArray(d.stops) ? d.stops : []).filter(place), way = prev && st.length ? [prev, ...st] : st, legs = [];
      for (let k = 1; k < way.length; k++) if (way[k] !== way[k - 1]) legs.push({ a: way[k - 1], b: way[k], ...leg(way[k - 1], way[k]) });
      const o = { ...d, n: i + 1, from: prev, st, legs, km: legs.reduce((s, l) => s + (l.ferry ? 0 : l.km), 0), min: legs.reduce((s, l) => s + l.min, 0), est: legs.some(l => l.est) };
      if (st.length) prev = st[st.length - 1]; return o;
    });
  }
  const mapsUrl = (d, place) => {
    const way = d.legs.length ? [d.from ?? d.legs[0].a, ...d.st] : d.st, f = id => { const p = place(id); return p.lat + "," + p.lon; }; if (!way.length) return "";
    if (way.length === 1) return "https://www.google.com/maps/search/?api=1&query=" + f(way[0]);
    return "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + f(way[0]) + "&destination=" + f(way[way.length - 1]) + (way.length > 2 ? "&waypoints=" + way.slice(1, -1).map(f).join("%7C") : "");
  };

  // ---------- Affichage ----------
  const hm = m => { m = Math.round(m / 5) * 5; return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); };
  const dateAt = (start, i) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(start || ""); if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null; return new Date(+m[1], m[2] - 1, +m[3] + i); };

  // ---------- Estampes ----------
  const kanji = n => { if (!Number.isInteger(n) || n < 1 || n > 999) return String(n); const c = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"], u = (v, k) => v ? (v > 1 ? c[v] : "") + k : ""; return u(Math.floor(n / 100), "百") + u(Math.floor(n % 100 / 10), "十") + c[n % 10]; };
  function proche(dict, lat, lon, max) { let k = null, d = max; for (const [id, p] of Object.entries(dict || {})) { const h = hav(p, [lat, lon]); if (h <= d) { d = h; k = id; } } return k; }
  // Une image par jour : la destination, sinon une activité, sans répéter ni l'image ni le monument d'un jour précédent
  function affiches(P, dict, place, max, reperes = []) {
    const o = {}, used = new Set(), vus = new Set(), monument = k => { const i = proche(reperes.map(r => [r[1], r[2]]), ...dict[k], 2); return i === null ? null : "m" + i; }; for (const d of P) { const p = d.st.length ? place(d.st[d.st.length - 1]) : null, c = [p, ...d.acts.filter(a => "lat" in a)].filter(Boolean).map(q => proche(dict, q.lat, q.lon, max)).filter(Boolean); const libre = c.filter(k => !used.has(k)), k = libre.find(k => !vus.has(monument(k)) && (k === c[0] || monument(k))) || libre[0] || c[0] || null; o[d.id] = k; if (k) { used.add(k); if (monument(k)) vus.add(monument(k)); } }
    return o;
  }

  return { kanji, proche, affiches, lie, esc, text, latlon, hav, bearing, compass, decode, scaleBar, zoomAt, frame, track, events, nextEvent, places, router, cleanDay, plan, mapsUrl, hm, dateAt };
});
