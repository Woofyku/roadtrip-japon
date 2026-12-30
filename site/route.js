// Pour la route : essence (stations, pleins conseillés, longs tronçons sans pompe) et fichiers GPS. Logique pure, testée dans tests/unit.
(function (root, make) { typeof module !== "undefined" ? module.exports = make(require("./core.js")) : root.ROUTE = make(root.CORE); })(this, C => {
  const PRES = .35, TROU = 45, RESERVE = .2, vues = new WeakMap();   // km : écart à la route, tronçon à signaler ; part du réservoir gardée
  const autonomie = v => { const n = typeof v === "number" || typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) ? Math.max(80, Math.min(600, Math.round(n))) : 250; };
  // Stations d'un tronçon et leur place dessus (0 à 1) ; les tracés sont partagés, le calcul n'est fait qu'une fois
  function auBord(pts, S) {
    const c = vues.get(pts); if (c?.S === S) return c; const t = C.track(pts), r = { S, len: t?.len || 0, l: [] }; let a = 90, b = -90, u = 180, v = -180; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); u = Math.min(u, p[1]); v = Math.max(v, p[1]); }
    if (t) for (const s of S) if (s[0] > a - .005 && s[0] < b + .005 && s[1] > u - .005 && s[1] < v + .005) { const q = t.nearest(s); if (q.km <= PRES) r.l.push({ s, f: q.f }); } r.l.sort((x, y) => x.f - y.f); vues.set(pts, r); return r;
  }
  // Pour chaque jour : { stations, pleins, trous }. km = depuis le départ du jour, sans le ferry ; f = place sur la route du jour.
  function essence(P, S, autonomie) {
    const out = new Map(), L = [], jours = []; let abs = 0;
    for (const d of P) {
      const o = { stations: [], pleins: [], trous: [] }, B = d.legs.map(l => auBord(l.pts, S)), tot = B.reduce((s, b) => s + b.len, 0) || 1; out.set(d.id, o); if (!d.legs.length) continue; let km = 0, len = 0;
      d.legs.forEach((l, i) => { if (!l.ferry) for (const { s, f } of B[i].l) { const x = { s, km: km + f * l.km, f: (len + f * B[i].len) / tot }, p = o.stations[o.stations.length - 1]; if (p?.s !== s || x.km - p.km > 1) { o.stations.push(x); L.push({ ...x, o, abs: abs + x.km }); } } km += l.ferry ? 0 : l.km; len += B[i].len; });
      jours.push({ d, o, de: abs, a: abs += km });
    }
    if (!jours.length) return out;
    // Pleins : la moto part pleine, on va jusqu'à la dernière station avant la réserve
    const utile = autonomie * (1 - RESERVE); let plein = 0;
    while (abs - plein > utile) { const n = L.filter(x => x.abs > plein + .01), x = n.filter(x => x.abs <= plein + utile + 1e-6).pop() || n[0]; if (!x) break; x.o.pleins.push({ s: x.s, km: x.km, f: x.f, panne: x.abs - plein > autonomie, retour: false }); plein = x.abs; }
    for (const j of jours) if (j.d.acts.some(a => /^rendre la moto/i.test(a.t))) { const x = j.o.stations[j.o.stations.length - 1], p = j.o.pleins[j.o.pleins.length - 1]; if (p && p.s === x?.s) p.retour = true; else if (x) j.o.pleins.push({ s: x.s, km: x.km, f: x.f, panne: false, retour: true }); }
    // Trous : rangés dans le jour où se roule la plus grande part
    const bouts = [{ abs: 0 }, ...L, { abs }];
    for (let i = 1; i < bouts.length; i++) {
      const u = bouts[i - 1], v = bouts[i], long = v.abs - u.abs; if (long < TROU) continue; const part = j => Math.min(j.a, v.abs) - Math.max(j.de, u.abs), j = jours.reduce((a, b) => part(b) > part(a) ? b : a), veille = u.abs < j.de || !u.s && i === 1;
      j.o.trous.push({ s: veille ? null : u.s, km: Math.max(0, u.abs - j.de), f: veille ? 0 : u.f, long, fin: Math.min(v.abs, j.a) - j.de, veille, grave: long > utile });
    }
    return out;
  }
  const marque = s => s[2] || "Station-service";

  // ---------- Fichiers ----------
  const xml = s => C.esc(String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "")), at = p => `lat="${(+p[0]).toFixed(5)}" lon="${(+p[1]).toFixed(5)}"`;
  const fichier = d => ["jour", String(d.n).padStart(2, "0"), ...String(d.title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)].join("-").slice(0, 60);
  // GPX 1.1 : repères, puis tracé à suivre. Un tronçon à vol d'oiseau devient un itinéraire, que le GPS recalcule.
  function gpx(d, place, { pleins = [] } = {}) {
    const titre = xml(`Jour ${d.n}${d.title ? ", " + d.title : ""}`), W = [], wpt = (p, nom, type, desc = "") => W.push(`<wpt ${at(p)}><name>${xml(nom)}</name>${desc ? `<desc>${xml(desc)}</desc>` : ""}<type>${type}</type></wpt>`);
    for (const id of new Set([d.legs.length ? d.from ?? d.legs[0].a : null, ...d.st])) { const p = id && place(id); if (p) wpt([p.lat, p.lon], p.name, "Étape"); }
    for (const a of d.acts) if ("lat" in a) wpt([a.lat, a.lon], a.t, "Visite", a.d); for (const p of pleins) wpt(p.s, "Plein : " + marque(p.s), "Essence", p.s[3]);
    const segs = []; let s = null; const rtes = []; for (const l of d.legs) { if (l.ferry) { s = null; continue; } if (l.crow) { s = null; rtes.push(l.pts); continue; } if (s) s.push(...l.pts.slice(1)); else segs.push(s = [...l.pts]); }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Roadtrip moto Japon" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${titre}</name><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>\n${W.join("\n")}\n${rtes.map(r => `<rte><name>${titre}</name>${r.map(p => `<rtept ${at(p)}/>`).join("")}</rte>\n`).join("")}${segs.length ? `<trk><name>${titre}</name>${segs.map(s => `<trkseg>\n${s.map(p => `<trkpt ${at(p)}/>`).join("\n")}\n</trkseg>`).join("")}</trk>\n` : ""}</gpx>\n`;
  }
  // Zip sans compression : la page Claude n'enregistre pas de .gpx, mais accepte un .zip
  const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(fichiers) {
    const enc = new TextEncoder(), blocs = [], index = []; let pos = 0; const bloc = (n, champs) => { const v = new DataView(new ArrayBuffer(n)); let i = 0; for (const [t, x] of champs) { t === 4 ? v.setUint32(i, x, true) : v.setUint16(i, x, true); i += t; } return new Uint8Array(v.buffer); };
    for (const [nom, texte] of fichiers) { const n = enc.encode(nom), d = enc.encode(texte), tete = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]]; blocs.push(bloc(30, [[4, 0x04034b50], ...tete]), n, d); index.push(bloc(46, [[4, 0x02014b50], [2, 20], ...tete, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n); pos += 30 + n.length + d.length; }
    const taille = index.reduce((s, b) => s + b.length, 0), tout = [...blocs, ...index, bloc(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, fichiers.length], [2, fichiers.length], [4, taille], [4, pos], [2, 0]])], z = new Uint8Array(pos + taille + 22); let i = 0; for (const b of tout) { z.set(b, i); i += b.length; } return z;
  }
  return { autonomie, essence, marque, fichier, gpx, zip };
});
