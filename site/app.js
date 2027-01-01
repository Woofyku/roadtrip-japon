// Interface : voyage, jour, lecture et modification ; liaison avec la carte et le magasin.
{
  const $ = i => document.getElementById(i), C = CORE, R = ROUTE, B = BUDGET, esc = C.esc, uid = () => Math.random().toString(36).slice(2, 10);
  // Sans WebGL, le programme reste utilisable : une carte muette prend la place de l'autre.
  let mapDead = false, MAP; try { MAP = makeMap(); } catch (e) { mapDead = true; MAP = new Proxy({}, { get: (_, k) => k === "load" ? () => Promise.reject(e) : k === "view" ? {} : k === "altAt" || k === "allure" ? () => 0 : () => { } }); }
  let store0 = null; try { store0 = localStorage; } catch (e) { /* stockage interdit */ }
  const say = t => { $("msg").textContent = t; $("msg").hidden = !t; };
  const st = createStore({ onChange: changed, say, storage: store0 });
  const place = C.places(PLACES, () => st.S.places), routes = C.router(LEGS, place), leg = (a, b, d) => DETOUR.troncon(d, a, b, VIRAGES) || routes(a, b), tri = days => C.plan(days, place, leg);
  // Un jour en plan B est remplacé par sa version à l'abri partout, sauf pendant qu'on le modifie : là, on touche au vrai programme
  // Le plan affiché : chaque jour avec sa variante ou son plan B pluie, sauf celui qu'on modifie. offres garde les variantes possibles de chaque jour.
  let vuPour = "", offres = new Map(); const enCours = () => edit ? sel : "", plan = () => { vuPour = enCours(); const L = tri(st.S.days), quand = d => C.dateAt(st.S.meta.start, d.n - 1); offres = new Map(L.map(d => [d.id, DETOUR.offres(d, VIRAGES, quand(d))]));
    const B = L.filter(d => (d.pluie || d.virage) && d.id !== vuPour); return B.length ? tri({ ...st.S.days, ...Object.fromEntries(B.map(d => [d.id, d.pluie ? PLUIE.jour(st.S.days[d.id], ABRIS, quand(d)) : DETOUR.jour(st.S.days[d.id], offres.get(d.id), VIRAGES)])) }) : L; }, frais = () => { if (vuPour !== enCours()) P = plan(); };
  let sel = null, edit = false, ideas = false, picking = null, P = [], started = false, seen = "", mode = "voyage", connu = null, affiches = {};
  const narrow = matchMedia("(max-width:780px)"), cur = () => P.find(d => d.id === sel), D = () => st.S.days[sel];
  const dshort = i => C.dateAt(st.S.meta.start, i)?.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) || "Jour " + (i + 1);
  const last = d => d.st.length ? place(d.st[d.st.length - 1]).name : "";
  const nb = (n, d = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u202f/g, "\u00a0"), km = n => nb(n) + "\u00a0km";
  // L'horaire d'un jour, recalculé quand le programme change (plan() donne alors de nouveaux objets)
  const modele = C.conseils(TEMPLATES, INFOS, FORTS), conseil = { go: modele.go, act: t => { const c = modele.act(t); return c.t ? c : { info: PLUIE.info(ABRIS, t) }; } }, soleil = (d, k = 0) => { const p = place(d.st[d.st.length - 1]) || place(d.from) || place("tokyo"); return C.soleil(p.lat, p.lon, C.dateAt(st.S.meta.start, d.n - 1 + k)); };
  const horaires = new WeakMap(), H = d => { if (!horaires.has(d)) horaires.set(d, C.horaire(d, place, conseil, soleil(d))); return horaires.get(d); };
  // Essence de tout le voyage : le réservoir se suit d'un jour à l'autre
  const portee = () => R.autonomie(st.S.meta.autonomie); let plein = {}; const essence = d => { const a = portee(); if (plein.P !== P || plein.a !== a) plein = { P, a, e: R.essence(P, ESSENCE, a) }; return plein.e.get(d.id) || { stations: [], pleins: [], trous: [] }; };
  // Budget, recalculé quand le programme ou les réglages changent
  let compte = {}; const budget = () => { const r = st.S.meta.budget; if (compte.P !== P || compte.r !== r) compte = { P, r, b: B.budget(P, place, PRIX, r) }; return compte.b; };
  const eur = y => nb(Math.round(y / budget().taux)) + "\u00a0€", yen = y => nb(y) + "\u00a0¥";
  const panneau = n => `<span class="panneau" aria-hidden="true"><svg viewBox="0 0 48 44"><path d="M9 2h30c5 0 8 5 5.5 9.3L30 37.5c-2.7 4.7-9.3 4.7-12 0L3.5 11.3C1 7 4 2 9 2z"/></svg>${n}</span>`, numero = n => `<span class="num" aria-hidden="true">${n}</span>`;
  const PH = C.photos(PHOTOS), fort = a => conseil.act(a.t).fort, image = (k, grand) => k ? `<img src="photos/${grand ? "" : "p/"}${k}.webp" alt="" loading="lazy" decoding="async" width="${grand ? 960 : 264}" height="${grand ? 640 : 264}">` : `<span class="vide"></span>`;

  // ---------- Panneau : liste ----------
  function summary() {
    const s = st.S.meta, a = C.dateAt(s.start, 0), b = C.dateAt(s.start, P.length - 1), f = (d, o) => d.toLocaleDateString("fr-FR", o);
    if (document.activeElement !== $("title")) $("title").value = s.title || "Roadtrip moto Japon"; if (document.activeElement !== $("start")) $("start").value = s.start || ""; if (document.activeElement !== $("auto")) $("auto").value = portee();
    fil(); $("debut").textContent = P.length ? `${last(P[0])}, jour 1` : ""; $("bout").textContent = P.length > 1 ? `${last(P[P.length - 1])}, jour ${P.length}` : "";
    $("srcroad").textContent = P.some(d => d.est) ? "Certains tracés sont estimés à vol d'oiseau." : "Routes OSRM, © contributeurs OpenStreetMap."; $("undo").disabled = !st.canUndo; $("cout").hidden = $("argent").hidden = !P.length; $("lire").hidden = $("lire2").hidden = !st.carnet || !P.length; if (P.length) { $("cout").textContent = `≈ ${nb(budget().euros)}\u00a0€`; $("cout").setAttribute("aria-label", `Budget : environ ${nb(budget().euros)} euros`); } if ($("budget").open) budgetHtml(); $("gpx").disabled = !P.some(d => d.legs.length); for (const i of ["add", "mod", "start", "auto", "title"]) $(i).disabled = !st.ready; for (const b of $("modes").children) b.disabled = !P.length;
  }
  // La ligne au-dessus des images : le voyage, ou le jour survolé
  function fil(d) {
    const s = st.S.meta, a = C.dateAt(s.start, 0), b = C.dateAt(s.start, P.length - 1), f = (d, o) => d.toLocaleDateString("fr-FR", o);
    $("sum").textContent = d ? [d.title || "Sans titre", dshort(d.n - 1), d.legs.length ? km(d.km) : "à pied"].join(", ") : P.length ? [P.length + (P.length > 1 ? " jours" : " jour"), km(P.reduce((t, d) => t + d.km, 0)), a && (a.getMonth() === b.getMonth() ? f(a, { day: "numeric" }) : f(a, { day: "numeric", month: "short" })) + " – " + f(b, { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", ") : "";
  }
  const rowHtml = d => `<span class="im">${mienne(d.id) || image(affiches[d.id])}</span><b>${d.n}. ${esc(last(d) || "Libre")}</b><em>${d.legs.length ? (d.est ? "≈ " : "") + km(d.km) : "à pied"}${d.abri ? icon("umbrella") : d.detour ? icon("spline") : ""}</em><span class="vh">${esc(d.title || "Sans titre")}, ${esc(dshort(d.n - 1))}${d.abri ? ", plan B pluie" : d.detour ? ", route à virages" : ""}</span>`;
  const listHtml = () => { $("days").innerHTML = P.map(d => `<li><button class="row" data-id="${esc(d.id)}">${rowHtml(d)}</button></li>`).join(""); };
  function templates(first) {
    $("tpl").hidden = false; $("tpl").innerHTML = `<h2>${first ? "Par où commencer" : "Repartir d'un modèle"}</h2><p>${first ? "Choisis un point de départ, tout se modifie ensuite" : "Un modèle remplace le programme actuel. Tu peux annuler juste après."}</p>` + Object.entries(TEMPLATES).map(([k, t]) => `<button class="opt" data-k="${k}"><b>${esc(t.name)}</b><span>${esc(t.info)}</span></button>`).join("");
  }

  // ---------- Panneau : un jour ----------
  const bar = d => `<div class="dh"><p>${esc(C.dateAt(st.S.meta.start, 0) ? `${dshort(d.n - 1)}, jour ${d.n} sur ${P.length}` : `Jour ${d.n} sur ${P.length}`)}</p><button class="ib" data-do="prev" aria-label="Jour précédent" ${d.n === 1 ? "disabled" : ""}>${icon("chevron-left")}</button><button class="ib" data-do="next" aria-label="Jour suivant" ${d.n === P.length ? "disabled" : ""}>${icon("chevron-right")}</button><button class="ib" id="fold" data-do="fold" aria-label="Replier le programme">${icon("panel-left-close")}</button></div>`;
  function readHtml(d) {
    const h = H(d), s = soleil(d), url = C.mapsUrl(d, place), roule = d.legs.length, noir = s && h.arrivee > s.coucher;
    const stats = roule ? [["r", (d.est ? "≈ " : "") + km(d.km), C.hm(h.route) + " de route"], ["v", C.hm(h.surPlace), "sur place"], ["", C.heure(h.arrivee), noir ? "arrivée de nuit" : "à l'arrivée"]] : [["", "À pied", last(d)], ["v", C.hm(h.surPlace), "sur place"], ["", C.heure(h.fin), "fin du programme"]];
    return `${bar(d)}<div class="dt"><h2 tabindex="-1">${esc(d.title || "Sans titre")}</h2>${panneau(d.n)}</div>
     <div class="st">${stats.filter(x => x[0] !== "v" || h.surPlace).map(([k, a, b]) => `<p${noir && b === "arrivée de nuit" ? ` class="al"` : ""}><b>${esc(a)}</b><span>${k ? `<i class="cle ${k}"></i>` : ""}${esc(b)}</span></p>`).join("")}</div>
     ${eau(d)}${lacets(d)}${h.items.length > 2 ? frise(d, h, s) : ""}
     ${d.note ? `<div class="memo">${icon("notebook-pen")}<p>${esc(C.lie(d.note))}</p></div>` : ""}
     <ol class="plan" aria-label="Déroulé de la journée">${deroule(d, h)}</ol>${depense(d)}${monCarnet(d)}
     <p class="src">Heures estimées, pauses comprises ; en gras, les heures fixes. Horaires d'ouverture relevés en décembre 2026 : touche-les pour les revérifier avant de partir.${roule ? ` Pleins prévus pour ${km(portee())} d'autonomie, en gardant un cinquième du réservoir. Stations relevées sur OpenStreetMap : certaines ferment le soir et le dimanche.` : ""}${credits(d)}</p>
     <div class="foot">${roule && !mapDead ? `<button class="btn pri" data-do="ride" aria-label="Rouler cette journée">${icon("play")}<span>Rouler<span class="grand"> cette journée</span></span></button><button class="btn carre" data-do="edit" aria-label="Modifier" title="Modifier">${icon("pencil")}</button>` : `<button class="btn pri" data-do="edit">${icon("pencil")}Modifier</button>`}${roule && fichiers ? `<button class="btn carre" data-do="gpx" aria-label="Fichier GPS de la journée" title="Fichier GPS de la journée">${icon("download")}</button>` : ""}${url ? `<a class="btn carre" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Google Maps" title="Ouvrir dans Google Maps">${icon("external-link")}</a>` : ""}</div>`;
  }
  // Plan B pluie : un interrupteur, puis ce qui change et le conseil de route
  const eau = d => `<div class="eau${d.abri ? " oui" : ""}"><button role="switch" id="pluie" data-do="pluie" aria-checked="${!!d.abri}" ${st.ready ? "" : "disabled"}>${icon("cloud-rain")}<span>S'il pleut</span><i></i></button>${d.abri ? `<div><p>${[d.abri.change ? `${d.abri.change} visite${d.abri.change > 1 ? "s passent" : " passe"} à l'abri` : "Même programme", d.abri.detour ? "détour évité" : "", d.legs.length ? "route comptée 20\u00a0% plus longue" : ""].filter(Boolean).join(", ")}.${d.abri.dit ? ` ${esc(C.lie(d.abri.dit))}.` : ""}</p>${d.abri.sans.map(x => `<p>Laissé de côté : ${esc(x.t)}. ${esc(C.lie(x.dit))}.</p>`).join("")}<p><a href="https://www.jma.go.jp/bosai/en_nowc/" target="_blank" rel="noopener noreferrer">Radar de pluie du Japon</a></p></div>` : ""}</div>`;
  // Routes à virages : les variantes du jour, comparées à la route normale ; une route fermée à cette date le dit
  const ecart = m => Math.abs(m) < 5 ? "même temps de route" : `${C.hm(Math.abs(m))} de ${m > 0 ? "plus" : "moins"}`;
  const lacets = d => d.abri ? "" : (offres.get(d.id) || []).map(o => { const on = d.detour?.id === o.id, v = VIRAGES[o.id]; return o.ferme ? `<div class="eau clos">${icon("spline")}<p><b>${esc(o.nom)}</b><span>Pas à cette date. ${esc(o.ferme)}</span></p></div>`
    : `<div class="eau${on ? " oui" : ""}"><button role="switch" data-do="virage" data-v="${o.id}" aria-checked="${on}" ${st.ready ? "" : "disabled"}>${icon("spline")}<span>${esc(o.nom)}<small>${o.virages} virages ${o.virages > o.avant ? `au lieu de ${o.avant}` : `en ${km(v.km)}`}, ${ecart(o.min).replace(/ /g, "\u00a0")}</small></span><i></i></button><div><p>${esc(C.lie(o.dit))}.${on && d.detour.sans.length ? ` Laissé de côté : ${esc(d.detour.sans.join(", "))}.` : ""}</p>${on ? `<p>${[o.peage ? `Péage moto ${nb(o.peage)}\u00a0¥` : "Pas de péage sur cette route", o.quand].filter(Boolean).map(esc).join(". ")}. <a href="${esc(o.src)}" target="_blank" rel="noopener noreferrer">Vérifier avant de partir</a></p>` : ""}</div></div>`; }).join("");
  // Carnet : les notes et les photos de ce jour. Les photos sont réduites ici, avant l'envoi, ce qui retire aussi leur position GPS.
  let fichesPhotos = null, envoi = ""; const page1 = id => st.S.carnet[id] || { texte: "", photos: [] }, vignette = p => `<img src="${CARNET.url(p.mini)}" data-mien alt="${esc(p.dit || "Ma photo")}" loading="lazy" decoding="async">`;
  const mienne = id => { const p = page1(id).photos[0]; return p ? `<img src="${CARNET.url(p.mini)}" data-mien alt="" loading="lazy" decoding="async">` : ""; };
  const ecrire = (id, fn, cle) => st.carnet && change(() => { const c = C.clone(page1(id)); fn(c); if (CARNET.vide(c)) delete st.S.carnet[id]; else st.S.carnet[id] = c; }, cle);
  const monCarnet = d => { if (!st.carnet) return ""; const c = page1(d.id), plein = c.photos.length >= CARNET.MAX; return `<section class="carnet" aria-labelledby="c-h"><div><h3 id="c-h">Carnet</h3>${CARNET.vide(c) ? "" : `<button data-do="lire">Lire le carnet</button>`}</div>
     <textarea class="in" id="c-texte" maxlength="20000" aria-label="Notes de la journée" placeholder="Ce que tu veux garder de cette journée" ${st.ready ? "" : "disabled"}>${esc(c.texte)}</textarea>
     <div class="mes">${c.photos.map((p, i) => `<button data-do="mienne" data-i="${i}" aria-label="Agrandir ma photo ${i + 1}${p.dit ? " : " + esc(p.dit) : ""}">${vignette(p)}</button>`).join("")}${fichesPhotos && !plein ? `<label class="plus" data-etat="${envoi ? "envoi" : ""}">${icon("image-plus")}<span>Ajouter</span><input type="file" id="c-photos" accept="image/*" multiple aria-label="Ajouter des photos" ${envoi ? "disabled" : ""}></label>` : ""}</div>
     <p class="petit" id="c-etat" role="status">${esc(envoi || (!fichesPhotos ? "Les photos s'ajoutent depuis la page ouverte dans Claude, avec ton compte" : plein ? `${CARNET.MAX} photos au plus par jour` : c.photos.length ? "" : "Photos réduites, sans leur position GPS, et visibles par ceux à qui tu partages cette page"))}</p></section>`; };
  async function reduire(file) {
    let im; try { im = await createImageBitmap(file); } catch (e) { im = new Image(); im.src = URL.createObjectURL(file); try { await im.decode(); } catch (e) { throw { code: "illisible" }; } finally { URL.revokeObjectURL(im.src); } }
    const L = im.width, h = im.height, faire = (max, q) => new Promise((ok, non) => { const c = document.createElement("canvas"), [x, y] = CARNET.taille(L, h, max); c.width = x; c.height = y; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, x, y); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, x, y); c.toBlob(b => b ? ok({ b, x, y }) : non({ code: "illisible" }), "image/jpeg", q); });
    if (!L || !h) throw { code: "illisible" }; const r = [await faire(CARNET.GRAND, .85), await faire(CARNET.MINI, .8)]; im.close?.(); return r;
  }
  async function ajouterPhotos(id, files) {
    const L = [...files], dire = t => { envoi = t; if (sel === id && !edit) panel(); }; let n = 0, souci = "";
    for (const f of L) {
      dire(L.length > 1 ? `Photo ${n + 1} sur ${L.length}` : "Envoi de la photo"); if (page1(id).photos.length >= CARNET.MAX) { souci = `${CARNET.MAX} photos au plus par jour`; break; }
      let g = null; try { const [a, b] = await reduire(f); g = await fichesPhotos.upload(a.b); const m = await fichesPhotos.upload(b.b), p = { id: g.id, mini: m.id, l: a.x, h: a.y }; if (!ecrire(id, c => c.photos.push(p))) throw { code: "" }; n++; }
      catch (e) { if (g) fichesPhotos.delete(g.id).catch(() => {}); souci = CARNET.erreur(e?.code); if (/quota|rate|auth/.test(e?.code)) break; }
    }
    dire(""); if (souci) { toast(n ? `${n} photo${n > 1 ? "s" : ""} sur ${L.length}. ${souci}` : souci, false); } if (sel === id && !edit) panel(true);
  }
  const depense = d => { const j = budget().jours.get(d.id), L = [["nuit", j.nuits], [j.compris ? "repas en plus" : "repas", j.repas], ["visites", j.visites], ["essence et péages", j.route]].filter(x => x[1]); return `<button class="depense" data-do="budget">${icon("wallet")}<span><b>Environ ${eur(j.total)}</b><span>${L.map(([n, y]) => `${n}\u00a0${nb(Math.round(y / budget().taux))}`).join(", ")}</span></span>${icon("chevron-right")}</button>`; };
  // Les photos sont libres à condition de citer leur auteur : sous le plan de chaque jour, et sous la photo agrandie
  const auteur = k => { const p = PHOTOS[k]; return `<a href="${esc(p.s)}" target="_blank" rel="noopener noreferrer">${esc(p.a)}</a> (${p.u ? `<a href="${esc(p.u)}" target="_blank" rel="noopener noreferrer">${esc(p.l)}</a>` : esc(p.l)})`; };
  const credits = d => { const L = [...new Set(d.acts.map(PH.act).filter(Boolean))]; return L.length ? ` Photos recadrées, Wikimedia Commons : ${L.map(auteur).join(", ")}.` : ""; };
  const nomDe = (d, x) => x.k === "route" ? (x.ferry ? "Ferry" : "Route, " + km(x.km)) : x.k === "act" ? d.acts[x.i].t : x.k === "repas" ? "Déjeuner" : "Trajet";
  // La journée d'un coup d'œil : la route en trait, les visites en blocs numérotés, la nuit en ombre. La liste dessous dit la même chose en toutes lettres.
  function frise(d, h, s) {
    const L = h.items, a = Math.floor((L[0].at - 5) / 60) * 60, b = Math.ceil((Math.max(h.fin, s ? s.coucher + 45 : 0) + 5) / 60) * 60, X = m => (m - a) / (b - a) * 100, pas = b - a > 600 ? 180 : 120, soir = s && X(s.coucher), h0 = [];
    for (let m = Math.ceil(a / pas) * pas; m < b; m += pas) if (X(m) > 5 && X(m) < 95) h0.push(m);
    return `<div class="frise" aria-hidden="true"><div class="bande">${h0.map(m => `<span class="h" style="left:${X(m).toFixed(2)}%"></span>`).join("")}${s ? `<span class="n" style="left:${soir.toFixed(2)}%"></span>` : ""}${L.map((x, i) => !x.min || x.k === "libre" ? "" : `<span class="${{ route: "r", trajet: "j", act: "v", repas: "m" }[x.k]}${x.ferry ? " f" : ""}${x.k === "act" && !x.n ? " nu" : ""}" style="left:${X(x.at).toFixed(2)}%;width:${(X(x.at + x.min) - X(x.at)).toFixed(2)}%" data-vers="${i}" title="${esc(`${C.heure(x.at)}, ${nomDe(d, x)}, ${C.hm(x.min)}`)}">${x.min / (b - a) < .045 ? "" : x.k === "repas" ? icon("utensils") : x.n || ""}</span>`).join("")}</div>
     <div class="heures">${h0.filter(m => !s || Math.abs(X(m) - soir) > 15).map(m => `<span style="left:${X(m).toFixed(2)}%">${C.heure(m)}</span>`).join("")}${s ? `<span class="c" style="left:${Math.min(92, soir).toFixed(2)}%">${icon("sunset")}${C.heure(s.coucher)}</span>` : ""}</div></div>`;
  }
  // Le déroulé : quand, la ligne, quoi, combien de temps
  function deroule(d, h) {
    let vu = ""; const phare = h.items.find(x => x.k === "act" && fort(d.acts[x.i])) || h.items.find(x => x.k === "act" && PH.act(d.acts[x.i])), top = sommet(d); let cimeDite = false;
    const li = (x, i, cls, noeud, quoi, combien = "") => { const t = C.heure(x.at), dit = x.k !== "route" && x.k !== "trajet"; const q = !dit ? "<span></span>" : `<time class="${t === vu ? "bis" : x.fixe ? "fx" : ""}">${t}</time>`; if (dit) vu = t; return `<li class="${cls}" id="l-${i}"${x.k === "act" ? ` data-nom="${esc(d.acts[x.i].t)}"` : ""}${x.k === "route" ? ` style="--long:${Math.round(28 + Math.min(300, x.min) * .16)}px"` : ""}>${q}<span class="no">${noeud}</span><div>${quoi}</div>${combien ? `<span class="du">${combien}</span>` : ""}</li>`; };
    const lieu = x => `<button class="t" data-go="${esc(x.id)}">${esc(x.nom)}</button>`, al = t => `<p class="al">${icon("triangle-alert")}<span>${t}</span></p>`;
    // Pleins et tronçons sans pompe, sur le morceau de route où ils tombent
    const ess = essence(d), routes = h.items.filter(x => x.k === "route" && !x.ferry), ou = f => routes.find(x => f <= x.f1 + 1e-6) || routes[routes.length - 1];
    const pompe = x => ess.pleins.filter(p => ou(p.f) === x).map(p => `<p class="ess">${icon("fuel")}<span>${p.retour ? "Rendre la moto avec le plein" : "Faire le plein"} : <button data-pompe="${ess.pleins.indexOf(p)}">${esc(R.marque(p.s))}</button>, km\u00a0${nb(p.km)}${p.s[3] ? p.s[3] === "24/7" ? ", ouvert jour et nuit" : `, ouvert ${esc(p.s[3].replace("-", " à "))}` : ""}</span></p>`).join("") + ess.trous.filter(t => ou(t.f) === x).map(t => al((t.veille ? t.fin > d.km - 1 ? `Aucune station sur la route du jour : ${d.n > 1 ? "fais le plein la veille" : "pars avec le plein"}` : `Aucune station sur les ${nb(t.fin)} premiers\u00a0km : ${d.n > 1 ? "fais le plein la veille" : "pars avec le plein"}` : `${km(t.long)} sans station après ${esc(R.marque(t.s))}, km\u00a0${nb(t.km)}`) + (t.grave ? ". Trop long pour ton autonomie : prévois un bidon ou un détour" : ""))).join("");
    return h.items.map((x, i) => {
      if (x.k === "depart") return li(x, i, "depart", `<i class="rond"></i>`, lieu(x), `départ<button class="ib" data-do="heure" aria-label="Changer l'heure de départ" title="Changer l'heure de départ">${icon("pencil")}</button>`);
      if (x.k === "etape") return li(x, i, "etape" + (x.fin ? " fin" : ""), `<i class="rond"></i>`, lieu(x), x.fin ? "arrivée" : "");
      if (x.k === "route") { const p = x.ferry || cimeDite ? 0 : cime(d, x), dire = p === top && p >= 700; cimeDite ||= dire; return li(x, i, "route" + (x.ferry ? " ferry" : ""), "", `<span class="t">${x.ferry ? "Ferry, " : ""}${km(x.km)}${dire ? `, passe à ${nb(p)}\u00a0m` : ""}${x.repas ? ", déjeuner en route compris" : ""}</span>${pompe(x)}`, C.hm(x.min)); }
      if (x.k === "trajet") return li(x, i, "trajet", "", `<span class="t">${{ pied: "À pied", metro: "Métro ou train", moto: "À moto" }[x.par]}, ${nb(x.km, 1)}\u00a0km</span>`, C.hm(x.min));
      if (x.k === "repas") { const g = place(x.id)?.gout; return li(x, i, "repas", icon("utensils"), `<span class="t">Déjeuner</span>${g ? `<p>À goûter : ${esc(C.lie(g))}</p>` : ""}`, C.hm(x.min)); }
      if (x.k === "libre") return li(x, i, "libre", `<i class="creux"></i>`, `<span class="t">${x.fin ? "Libre jusqu'au coucher du soleil" : "Temps libre"}</span>`, C.hm(x.min));
      if (x.k === "soir") return li(x, i, "soir", icon("sunset"), `<span class="t">Coucher du soleil</span>`);
      if (x.k === "nuit") { const v = P[d.n], w = v && H(v), s = soleil(d, 1), q = [s && `soleil levé à ${C.heure(s.lever)}`, w && w.items.length > 1 && `${w.items[0].k === "depart" ? "départ" : C.lie(nomDe(v, w.items[0]))} à ${C.heure(w.items[0].at)}`].filter(Boolean).join(", "); return `<li class="nuit" id="l-${i}">${icon(/camping|tente|bivouac|cabane/i.test(d.night) ? "tent" : "moon")}<div><span class="t">${esc(C.lie(d.night || "Nuit à choisir"))}</span>${q ? `<p>Demain : ${esc(q)}</p>` : ""}</div></li>`; }
      const a = d.acts[x.i], ici = !!x.n, f = conseil.act(a.t).info, img = PH.act(a);
      return li(x, i, "act" + (a.ok ? " ok" : "") + (ici ? "" : " nu"), `<label title="Marquer comme fait"><input type="checkbox" id="k-${x.i}" data-ok="${x.i}" ${a.ok ? "checked" : ""} aria-label="Fait : ${esc(a.t)}">${ici ? numero(x.n) : `<i class="case"></i>`}</label>`,
        `${ici ? `<button class="t" data-see="${x.i}">${esc(C.lie(a.t))}</button>` : `<b class="t">${esc(C.lie(a.t))}</b>`}${a.d ? `<p>${esc(C.lie(a.d))}</p>` : ""}${a.abri ? `<p class="lieu">${icon("umbrella")}<span>Au lieu de : ${esc(C.lie(a.abri))}</span></p>` : ""}${f ? `<p class="inf">${icon("clock")}<a href="${esc(f.src)}" target="_blank" rel="noopener noreferrer" title="Revérifier à la source">${esc(C.lie(f.t))}</a></p>` : ""}${x.ferme === "tard" ? al(`Trop tard : arriver avant ${C.heure(C.enMin(f.a))}`) : x.ferme ? al(`Trop tôt : ouvre à ${C.heure(C.enMin(f.de))}`) : ""}${x.tard >= 10 ? al(`${C.hm(x.tard)} après l'heure fixée`) : ""}${img ? `<button class="${x === phare ? "vue" : "vig"}" data-photo="${x.i}" aria-label="Agrandir la photo : ${esc(a.t)}">${image(img, x === phare)}</button>` : ""}`, C.hm(x.min));
    }).join("");
  }
  // Point haut d'un morceau de route, et de toute la journée, une fois le relief chargé
  const hauts = new Map(); function cime(d, x) { const pts = d.legs.flatMap(l => l.pts), k = `${d.legs.map(l => l.a + ">" + l.b + l.km).join()}|${x.f0.toFixed(4)}|${x.f1.toFixed(4)}`; if (hauts.has(k)) return hauts.get(k); const t = C.track(pts); let m = 0; for (let i = 0; i <= 60; i++) { const q = t.at(x.f0 + (x.f1 - x.f0) * i / 60); m = Math.max(m, MAP.altAt(q.lat, q.lon)); } m = Math.round(m / 10) * 10; if (m) hauts.set(k, m); return m; }
  const sommet = d => Math.max(0, ...H(d).items.filter(x => x.k === "route" && !x.ferry).map(x => cime(d, x)));
  const hhmm = m => m === null ? "" : C.heure(m).padStart(5, "0"), DUREES = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 480];
  const duree = (a, i) => { const m = a.min ?? conseil.act(a.t).min ?? 45; return `<select class="in" id="m-${i}" data-a="min" data-i="${i}">${[...new Set([...DUREES, m])].sort((x, y) => x - y).map(v => `<option value="${v}"${v === m ? " selected" : ""}>${C.hm(v) || v + " min"}</option>`).join("")}</select>`; };
  const editHtml = d => `${bar(d)}<div class="ed">
     ${d.pluie ? `<p class="hint">Tu modifies le programme par beau temps. Le plan B pluie revient quand tu as terminé.</p>` : d.virage && offres.get(d.id)?.some(o => o.id === d.virage && !o.ferme) ? `<p class="hint">Tu modifies le programme par la route normale. La route à virages revient quand tu as terminé.</p>` : ""}
     <div class="sec"><h3><label for="f-title">Titre</label></h3><input class="in" id="f-title" data-f="title" maxlength="200" value="${esc(d.title)}"></div>
     <div class="sec"><h3><label for="f-go">${d.legs.length ? "Heure de départ" : "Début de la journée"}</label></h3><input class="in court" type="time" id="f-go" data-f="go" value="${hhmm(C.enMin(d.go) ?? C.enMin(conseil.go(d.title)) ?? 540)}"></div>
     <div class="sec"><h3>Étapes, la dernière est la nuit</h3><ol class="chips">${d.st.map((s, i) => { const t = esc(place(s).name); return `<li><span>${t}</span>${i ? `<button class="ib" data-do="up" data-i="${i}" aria-label="Avancer ${t}">${icon("arrow-up")}</button>` : ""}<button class="ib" data-do="unstop" data-i="${i}" aria-label="Retirer ${t}">${icon("x")}</button></li>`; }).join("")}</ol>
      <div class="two"><input class="in" id="f-stop" placeholder="Ajouter une étape" autocomplete="off" aria-label="Ajouter une étape"><button class="btn" data-do="pick" aria-label="Poser une étape sur la carte">${icon("map-pin-plus")}</button><div class="sug" hidden></div></div></div>
     <div class="sec"><h3>Activités</h3><div>${d.acts.map((a, i) => `<div class="ea"><input class="in" id="t-${i}" data-a="t" data-i="${i}" value="${esc(a.t)}" aria-label="Activité"><div class="tools"><button class="ib" data-do="loc" data-i="${i}" aria-label="${"lat" in a ? "Déplacer" : "Placer"} sur la carte : ${esc(a.t)}">${icon("map-pin")}</button><button class="ib" data-do="unact" data-i="${i}" aria-label="Supprimer ${esc(a.t)}">${icon("trash-2")}</button></div><input class="in d" id="d-${i}" data-a="d" data-i="${i}" value="${esc(a.d)}" placeholder="Détail" aria-label="Détail"><div class="mis"><label class="mi">Durée ${duree(a, i)}</label><label class="mi">Heure fixe <input class="in" type="time" id="h-${i}" data-a="h" data-i="${i}" value="${hhmm(C.enMin(a.h ?? conseil.act(a.t).h))}"></label><label class="mi">Prix <input class="in yen" type="number" inputmode="numeric" min="0" id="p-${i}" data-a="prix" data-i="${i}" value="${a.prix ?? ""}" placeholder="${B.visite({ t: a.t }, PRIX)}">¥</label></div></div>`).join("")}</div>
      <form class="two"><input class="in" id="f-act" placeholder="Ajouter une activité" aria-label="Ajouter une activité"><button class="btn" aria-label="Ajouter l'activité">${icon("plus")}</button></form></div>
     <div class="sec"><h3><label for="f-night">Où dormir</label></h3><input class="in" id="f-night" data-f="night" value="${esc(d.night)}"><label class="mi prix">Prix de la nuit <input class="in yen" type="number" inputmode="numeric" min="0" id="f-prix" data-f="prix" value="${d.prix ?? ""}" placeholder="${B.nuit({ ...d, prix: undefined }, budget().niveau, PRIX).y}">¥</label></div>
     <div class="sec"><h3><label for="f-note">Notes</label></h3><textarea class="in" id="f-note" data-f="note">${esc(d.note)}</textarea></div></div>
     <div class="foot"><button class="btn pri" data-do="done">${icon("check")}Terminé</button><button class="btn carre" data-do="earlier" aria-label="Avancer ce jour" ${d.n === 1 ? "disabled" : ""}>${icon("arrow-up")}</button><button class="btn carre" data-do="later" aria-label="Reculer ce jour" ${d.n === P.length ? "disabled" : ""}>${icon("arrow-down")}</button><button class="btn" data-do="after">${icon("plus")}Jour après</button><button class="btn del" data-do="delday">${icon("trash-2")}Supprimer ce jour</button></div>`;

  // Ne reconstruit pas un champ en cours de frappe, sauf demande explicite
  let stale = false;
  function panel(force) {
    frais();
    const d = cur(), a = document.activeElement, typing = $("day").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== "checkbox";
    affiches = PH.jours(P, place, fort); summary(); if (!st.ready && !P.length) { $("tpl").hidden = true; } else if (!P.length) templates(true);
    $("home").hidden = !!d || !P.length; $("day").hidden = !d; if (!d) { listHtml(); return layout(); }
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

  function setMode(m) { if (mode === "rouler" && m !== "rouler") MAP.quitter(); mode = m; $("app").dataset.mode = m; for (const b of $("modes").children) b.setAttribute("aria-current", b.dataset.mode === m); $("menu").hidden = true; $("more").setAttribute("aria-expanded", false); $("prochain").hidden = m !== "rouler"; $("open").hidden = open || m === "rouler"; }
  function select(id, { from = sel, keepEdit = false } = {}) {
    stopRide(); if (!P.some(x => x.id === id)) return home();
    sel = connu = id; edit = keepEdit && edit; frais(); const old = P.find(d => d.id === from), d = cur(); endPick(); setMode("jour"); panel(true); $("day").scrollTop = 0; swap($("day"), old && old.n > d.n ? "in-l" : "in-r"); drawMap(true);
    const near = !old || Math.abs(old.n - d.n) === 1, road = d.legs.flatMap(l => l.pts); view(d, { tour: old && near && road.length ? (old.n < d.n ? road : [...road].reverse()) : null }); $("day").querySelector("h2")?.focus({ preventScroll: true }); hot();
  }
  function home() { stopRide(); const was = sel; sel = null; edit = false; endPick(); setMode("voyage"); panel(true); drawMap(); overview(); if (was) [...document.querySelectorAll(".row")].find(r => r.dataset.id === was)?.focus({ preventScroll: false }); fil(); hot(); }
  const step = k => { const d = cur(), n = P[d ? d.n - 1 + k : k > 0 ? 0 : P.length - 1]; if (n) select(n.id); };

  // ---------- Carte ----------
  const GEO = [["Alpes du Nord", "北アルプス", 36.42, 137.66, 0, 150], ["Alpes du Sud", "南アルプス", 35.62, 138.2, 0, 90], ["Lac Biwa", "琵琶湖", 35.33, 136.13, 0, 90], ["Péninsule d'Izu", "伊豆半島", 34.86, 138.95, 0, 110], ["Péninsule de Kii", "紀伊半島", 34.02, 135.9, 0, 190], ["Mer du Japon", "日本海", 36.35, 135.4, 1, 0], ["Océan Pacifique", "太平洋", 33.75, 137.9, 1, 0], ["Nagoya", "名古屋", 35.17, 136.91, 0, 120], ["Baie de Tokyo", "東京湾", 35.42, 139.83, 1, 70]];
  const MONTS = [["Mont Fuji, 3 776 m", 35.3606, 138.7274, 90], ["Mont Haku, 2 702 m", 36.155, 136.7713, 60], ["Hotaka, 3 190 m", 36.2893, 137.6480, 30], ["Mont Ontake, 3 067 m", 35.8929, 137.4804, 40]];
  function pin(cls, lab, f, { ja = "", num = "", tige = false } = {}) { const b = document.createElement("button"); b.className = "pin " + cls; b.innerHTML = ja ? `<b><i lang="ja">${ja}</i>${esc(lab)}</b>` : `<i class="pt">${num}</i>${tige ? `<i class="tige"></i>` : ""}<b>${esc(lab)}</b>`; b.setAttribute("aria-label", lab); b.tabIndex = -1; if (f) b.addEventListener("click", f); return b; }
  const objet = p => REPERES.find(r => C.hav([r[1], r[2]], [p.lat, p.lon]) < 2.5)?.[0];
  function drawMap(reveal) {
    const c = cur(); MAP.setLines(P.flatMap(d => d.legs.map(l => ({ pts: l.pts, day: d.id, on: d === c, ferry: l.ferry, crow: l.crow }))), reveal);
    const M = [], put = (el, p, pr, o = {}) => M.push({ el, lat: p.lat, lon: p.lon, pr, ...o }), nights = new Map(), used = new Set(P.flatMap(d => d.st));
    for (const d of P) if (d.st.length) { const k = d.st[d.st.length - 1]; nights.has(k) ? nights.get(k).push(d) : nights.set(k, [d]); }
    const seul = c && mode === "rouler", haut = id => ({ tige: true, objet: objet(place(id)) });   // le nom flotte au-dessus de ce qui se dresse là
    for (const [id, ds] of nights) { const on = ds.includes(c) || !!c && id === c.from, p = place(id); if (seul && !on) continue; put(pin(c ? (on ? "on" : "dim") : "", p.name, () => select(ds[(ds.indexOf(c) + 1) % ds.length].id), { tige: true }), p, on ? 100 : 60, { must: on, ...haut(id) }); }
    for (const id of used) if (!nights.has(id)) { const p = place(id), d = P.find(x => x.st.includes(id)), auj = d === c; if (seul && !auj) continue; put(pin("stop" + (c ? (auj ? " on" : " dim") : ""), p.name, () => auj ? MAP.goTo(p.lat, p.lon, 6, p.name) : select(d.id), { tige: auj }), p, auj ? 90 : 40, auj ? haut(id) : {}); }
    if (c) { const N = H(c).numeros; c.acts.forEach((a, i) => { if ("lat" in a) { const n = N.get(i), e = pin("spot" + (a.ok ? " done" : ""), a.t, () => { see(i); if (narrow.matches && sheetAt === "peek") sheet("half"); versLigne(H(cur()).items.findIndex(x => x.k === "act" && x.i === i)); }, { num: n }); e.dataset.act = i; put(e, a, 80 - n); } }); }
    if (c) { const e = essence(c), V = new Map(); for (const t of e.trous) if (t.s) V.set(t.s, `Dernière station avant ${km(t.long)}`); for (const p of e.pleins) V.set(p.s, "Plein, " + R.marque(p.s)); for (const [s, t] of V) { const el = pin("pompe", t, () => MAP.goTo(s[0], s[1], 5, t), { num: icon("fuel") }); put(el, { lat: s[0], lon: s[1] }, 85); } }
    if (ideas) for (const id of Object.keys(PLACES)) if (!used.has(id)) { const p = place(id); put(pin("idea", p.name, () => idea(id)), p, 30); }
    for (const [t, lat, lon, max] of MONTS) put(pin("mont", t, () => { stopRide(); MAP.goTo(lat, lon, 26, t.split(",")[0]); }, { tige: true }), { lat, lon }, c ? 70 : 35, { tige: true, max });   // un jour ouvert : le sommet passe avant les étapes des autres jours
    if (!seul) for (const [t, ja, lat, lon, sea, max] of GEO) put(pin("geo" + (sea ? " sea" : ""), t, null, { ja }), { lat, lon }, 5, { geo: true, max: max || 0 });
    MAP.setMarks(M); dock();
  }
  const cles = d => d.st.length + d.acts.filter(a => "lat" in a).length;   // étapes et activités, à la fin de la liste : toujours dans le cadre
  const ptsOf = d => [...d.legs.flatMap(l => l.pts), ...d.st.map(s => [place(s).lat, place(s).lon]), ...d.acts.filter(a => "lat" in a).map(a => [a.lat, a.lon])];
  const view = (d, o) => MAP.fit(ptsOf(d), { zoom: d.legs.length ? 1.2 : 1.5, az: "beau", cles: cles(d), ...o });
  function overview(ms) { const pts = P.flatMap(d => d.legs.flatMap(l => l.pts)); MAP.fit(pts.length ? pts : [[34.3, 135.2], [36.4, 139.9]], { zoom: 1.08, pol: innerWidth < innerHeight ? .55 : 1, ms }); }
  const reframe = () => { if (MAP.view.autour) return; const d = cur(); d ? view(d) : overview(); };
  function see(i) { stopRide(); const a = cur()?.acts[i]; if (a) { MAP.goTo(a.lat, a.lon, 5, a.t); light(a.t); } }
  const light = t => { for (const e of document.querySelectorAll(".pin.spot")) e.classList.toggle("lit", e.getAttribute("aria-label") === t); for (const e of document.querySelectorAll(".plan .act")) e.classList.toggle("vu", e.dataset.nom === t); };   // le numéro sur la carte et sa ligne dans le plan
  function idea(id) {   // propose de l'ajouter au jour ouvert, sinon au jour dont la route passe le plus près
    const p = place(id); let best = cur(), d0 = 1e9; if (!best) for (const d of P) for (const q of d.legs.flatMap(l => l.pts).filter((_, i) => !(i % 6))) { const h = C.hav(q, [p.lat, p.lon]); if (h < d0) { d0 = h; best = d; } }
    MAP.goTo(p.lat, p.lon, 14, p.name); banner(p.name, p.info, best && st.ready ? `Ajouter au jour ${best.n}` : "", () => { endPick(); change(() => { const d = st.S.days[best.id], s = d.stops.filter(place); d.stops = s.length > 1 || best.from !== s[0] ? [...s.slice(0, -1), id, ...s.slice(-1)] : [...s, id]; }); select(best.id); });
  }
  function banner(t, s, act, f) { const b = $("pick"), k = b.querySelector(".btn"); b.querySelector("b").textContent = t; b.querySelector("span").textContent = s; k.hidden = !act; k.textContent = act; k.onclick = f || null; b.hidden = false; layout(); }
  function pickOn(name, cb) { MAP.lacher(); picking = cb; $("stage").classList.add("pick"); if (narrow.matches) sheet("peek"); banner(name, "Touche la carte pour choisir l'endroit"); }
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
      const fini = run.f >= 1 || !e, stop = fini ? run.ev.filter(x => x.stop).pop() : e, num = stop.stop ? 0 : H(day).numeros.get(day.acts.findIndex(a => a.t === stop.name)), prevu = H(day).items.filter(x => x.k === "etape" ? x.nom === stop.name : x.k === "act" && day.acts[x.i].t === stop.name)[0], quoi = fini ? "Arrivée" : stop.stop ? "Prochain arrêt" : "À voir", q = $("prochain").lastElementChild.children, cle = [day.n, num, stop.name, fini, !!sel].join();
      if (q[1].dataset.k !== cle) { q[1].dataset.k = cle; $("signe").innerHTML = num > 0 ? numero(num) : panneau(day.n); q[0].textContent = sel ? quoi : `Jour ${day.n}, ${quoi.toLowerCase()}`; q[1].textContent = stop.name; } q[2].textContent = (fini ? km(run.km) : `dans ${away}\u00a0km`) + (prevu ? `, vers ${C.heure(prevu.at)}` : "");
    }
    s.setAttribute("aria-valuenow", Math.round(run.f * 100)); s.setAttribute("aria-valuetext", `km ${Math.round(at)} sur ${run.km}`); light(run.f && e && !e.stop && away <= 8 ? e.name : null);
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
  function entrer() { edit = false; frais(); endPick(); setMode("rouler"); setVue(sel ? "moto" : "large", false); drawMap(); layout(); paint(); }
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
  function sheet(to, px) { const h = px ?? heights()[to]; if (to) $("app").dataset.volet = sheetAt = to; $("app").style.setProperty("--volet", h + "px"); if (to) layout(); }
  function layout(now) {
    const A = $("app"), tel = narrow.matches, m = mode, bande = m === "voyage" && open || tel && m === "voyage" ? $("panel").offsetHeight : 0, dockH = m === "voyage" ? 0 : haut("dock"), feuille = innerWidth <= 1180 ? 352 : 392, r = m === "jour" && open && !tel ? feuille + 40 : tel ? 12 : 24, pied = tel ? (m === "voyage" ? bande : m === "jour" ? heights()[sheetAt] : dockH + 12) + 8 : m === "voyage" ? bande + 16 : dockH ? dockH + 40 : 24;
    A.style.setProperty("--droite", r + "px"); A.style.setProperty("--pied", pied + "px"); A.style.setProperty("--bande", bande + "px");
    const p = tel ? { voyage: { l: 20, r: 20, t: 176, b: bande + 112 }, jour: { l: 16, r: 16, t: 64, b: heights()[sheetAt] + 104 }, rouler: { l: 0, r: 0, t: 120, b: dockH + 28 + $("bas").offsetHeight } }[m] : { voyage: { l: 48, r: 48, t: 148, b: bande + 8 }, jour: { l: 32, r: r + 8, t: 104, b: pied }, rouler: { l: 0, r: 0, t: 0, b: dockH + 24 } }[m];
    const rects = ["panel", "open", "dock", "cadran", "scale", "autour", "vues", "marque", "retour", "modes", "prochain", "pick"].map(i => $(i)).filter(e => !e.hidden && e.offsetParent).map(e => { const q = e.getBoundingClientRect(), b = $("bas"), z = b.getBoundingClientRect(), [dx, dy] = tel || !b.contains(e) ? [0, 0] : [innerWidth - r - z.right, innerHeight - pied - z.bottom]; return [q.left + dx, q.top + dy, q.right + dx, q.bottom + dy].map(Math.round); }).filter(r => r[2] > r[0]);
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
  // Fichiers GPS. La page Claude passe par sa propre fenêtre d'enregistrement, qui refuse le .gpx mais accepte le .zip.
  let fichiers = window.claude?.use ? null : (nom, data) => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([data])); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); };
  const gpxDe = d => [R.fichier(d) + ".gpx", R.gpx(d, place, { pleins: essence(d).pleins })];
  async function enregistrer(L, nom) {
    if (!L.length || !fichiers) return; const seul = L.length === 1 && !window.claude?.use;
    try { await fichiers(seul ? L[0][0] : nom + ".zip", seul ? L[0][1] : R.zip(L)); toast(L.length > 1 ? `${L.length} fichiers GPS prêts, un par jour` : "Fichier GPS prêt", false); }
    catch (e) { if (e?.code !== "declined") toast(e?.code === "rate_limited" ? "Une demande est déjà ouverte, réessaie dans un instant" : "L'enregistrement n'est pas possible ici. Ouvre la page dans un navigateur.", false); }
  }
  // Fenêtre Budget : le total, où va l'argent, la moto, le niveau de confort, puis chaque jour
  const POSTES = { moto: "Moto", nuits: "Nuits", repas: "Repas", visites: "Visites et sorties", route: "Essence et péages", imprevus: "Imprévus, 10 %" };
  function budgetHtml() {
    const b = budget(), box = $("compte"), a = document.activeElement, garde = box.contains(a) ? a.id : "", fige = garde && a.tagName === "INPUT" && a.type === "number", max = Math.max(...Object.values(b.postes), 1), l = b.loc, m = PRIX.motos[b.moto];
    const total = `<p class="gros">≈ ${nb(b.euros)}\u00a0€</p><p class="sous">${yen(b.total)} sur place pour ${P.length}\u00a0jours${b.vol ? `, plus ${nb(b.vol)}\u00a0€ de vol` : ", vol non compris"}</p>`, detail = l.jours ? `${l.jours}\u00a0jours de location : ${yen(l.base)}${l.aller ? `. Retour dans une autre ville : ${yen(l.aller)}` : ""}${l.retour ? `. Retour à Tokyo par l'autoroute : ${yen(l.retour)}, et un jour de plus à prévoir` : ""}` : "Aucune route au programme";
    const postes = Object.entries(POSTES).map(([k, n]) => `<li><span>${n}</span><i style="--p:${(b.postes[k] / max * 100).toFixed(1)}%"></i><b>${eur(b.postes[k])}</b></li>`).join(""), jours = P.map(d => { const j = b.jours.get(d.id); return `<li><button data-jour="${esc(d.id)}"><span>${d.n}. ${esc(d.title || "Sans titre")}</span><b>${eur(j.total)}</b></button></li>`; }).join("");
    if (fige) { $("b-total").innerHTML = total; $("b-postes").innerHTML = postes; $("b-jours").innerHTML = jours; return; }   // un nombre en cours de frappe reste en place
    const off = st.ready ? "" : "disabled";
    box.innerHTML = `<div id="b-total">${total}</div><ul class="postes" id="b-postes">${postes}</ul>
     <h3 id="b-m">La moto</h3><div role="radiogroup" aria-labelledby="b-m">${Object.entries(PRIX.motos).map(([k, x]) => `<div class="moto"><button role="radio" id="b-m-${k}" data-moto="${k}" aria-checked="${k === b.moto}" ${off}><b>${esc(x.nom)}</b><b class="px">${eur(b.motos[k].total)}</b><span>${esc(x.loueur)}. ${esc(x.permis)}.</span><span>${esc(x.dit)}</span></button><a href="${esc(x.src)}" target="_blank" rel="noopener noreferrer" aria-label="Tarifs du loueur : ${esc(x.nom)}">Tarifs du loueur</a></div>`).join("")}</div><p class="sous">${detail}</p>
     <h3 id="b-n">Nuits et repas</h3><div class="seg" role="radiogroup" aria-labelledby="b-n">${Object.entries(PRIX.niveaux).map(([k, n]) => `<button role="radio" id="b-n-${k}" data-niveau="${k}" aria-checked="${k === b.niveau}" ${off}>${n}</button>`).join("")}</div><p class="sous">${{ malin: "Dortoirs, tente et repas simples", equilibre: "Hôtels simples, auberges avec bain, un vrai repas par jour", confort: "Belles chambres, ryokans et tables choisies" }[b.niveau]}. Environ ${yen(PRIX.repas[b.niveau])} de repas par jour.</p>
     <h3>Jour par jour, hors location</h3><ol class="jours" id="b-jours">${jours}</ol>
     <div class="deux"><label for="b-vol">Vol aller-retour<span class="km"><input type="number" class="in" id="b-vol" data-r="vol" inputmode="numeric" min="0" max="20000" value="${b.vol || ""}" placeholder="0" ${off}>€</span></label><label for="b-taux">1 € vaut<span class="km"><input type="number" class="in" id="b-taux" data-r="taux" inputmode="decimal" min="50" max="500" value="${b.taux}" ${off}>¥</span></label></div>
     <p class="note">Prix relevés en décembre 2026, arrondis ; nuits et repas sont des ordres de grandeur. Remplace-les par tes vrais prix dans « Modifier », jour par jour. Demande un devis au loueur avant de réserver, surtout pour le retour à Osaka.</p>`;
    if (garde) $(garde)?.focus({ preventScroll: true });
  }
  // Le carnet à lire : tous les jours racontés, à la suite
  function livreHtml() {
    const L = CARNET.livre(P, st.S.carnet), nbp = L.reduce((s, x) => s + x.c.photos.length, 0), titre = x => x.d ? x.d.title || "Sans titre" : "Jour retiré du programme";
    $("livre").innerHTML = (L.length ? `<p class="sous">${L.length} jour${L.length > 1 ? "s" : ""} raconté${L.length > 1 ? "s" : ""}${nbp ? `, ${nbp} photo${nbp > 1 ? "s" : ""}` : ""}</p>` : `<div class="rien">${icon("book-open")}<p>Le carnet est vide. Ouvre un jour : en bas du programme, écris quelques lignes ou ajoute tes photos</p></div>`) + L.map(({ id, d, c }) => `<article><header>${d ? panneau(d.n) : ""}<div><h3>${esc(titre({ d }))}</h3>${d ? `<p>${esc([C.dateAt(st.S.meta.start, 0) ? dshort(d.n - 1) : "", d.legs.length ? km(d.km) : "à pied"].filter(Boolean).join(", "))}</p>` : ""}</div>${d ? `<button class="ib" data-c="ouvrir" data-id="${esc(id)}" aria-label="Ouvrir le jour ${d.n}">${icon("pencil")}</button>` : c.photos.length ? "" : `<button class="ib" data-c="oter" data-id="${esc(id)}" aria-label="Retirer ces notes">${icon("trash-2")}</button>`}</header>
      ${CARNET.paragraphes(c.texte).map(t => `<p class="recit">${esc(t)}</p>`).join("")}
      ${c.photos.length ? `<div class="tirages">${c.photos.map((p, i) => `<figure style="--r:${p.l / p.h}"><button data-c="photo" data-id="${esc(id)}" data-i="${i}" aria-label="Agrandir ma photo ${i + 1}"><img src="${CARNET.url(p.id)}" srcset="${CARNET.url(p.mini)} ${CARNET.taille(p.l, p.h, CARNET.MINI)[0]}w, ${CARNET.url(p.id)} ${p.l}w" sizes="${i ? "(max-width: 560px) 92vw, 360px" : "(max-width: 760px) 92vw, 672px"}" data-mien alt="${esc(p.dit || "Ma photo")}" width="${p.l}" height="${p.h}" loading="lazy" decoding="async"></button>${p.dit ? `<figcaption>${esc(p.dit)}</figcaption>` : ""}</figure>`).join("")}</div>` : ""}</article>`).join("");
  }
  const ouvrirCarnet = () => { menu(false); stopRide(); livreHtml(); $("carnet").showModal(); $("carnet").scrollTop = 0; $("carnet-t").focus(); };
  $("carnet").addEventListener("click", e => { const q = e.target.closest("button")?.dataset; if (e.target === $("carnet") || q?.c === "x") return $("carnet").close(); if (!q) return; if (q.c === "ouvrir") { $("carnet").close(); select(q.id); const t = $("c-texte"), j = $("day"); if (t) { j.scrollTop += t.getBoundingClientRect().top - j.getBoundingClientRect().top - 120; t.focus({ preventScroll: true }); } } else if (q.c === "photo") voirMienne(q.id, +q.i); else if (q.c === "oter") { change(() => delete st.S.carnet[q.id]); $("carnet").close(); toast("Notes retirées"); } });
  $("carnet").addEventListener("keydown", e => e.stopPropagation());
  document.addEventListener("error", e => { const v = e.target; if (v.dataset && "mien" in v.dataset) { const s = document.createElement("span"); s.className = "vide"; v.replaceWith(s); } }, true);   // fichier absent : un fond uni plutôt qu'une image cassée
  const regler = (o, cle) => change(() => st.S.meta = { ...st.S.meta, budget: { ...B.choix(st.S.meta.budget, PRIX), ...o } }, cle);
  const ouvrirBudget = () => { menu(false); stopRide(); budgetHtml(); $("budget").showModal(); $("budget").scrollTop = 0; $("budget-t").focus(); };
  $("budget").addEventListener("click", e => { const b = e.target.closest("button"), q = b?.dataset; if (e.target === $("budget") || q?.b === "x") return $("budget").close(); if (!q) return; if (q.moto) regler({ moto: q.moto }); else if (q.niveau) regler({ niveau: q.niveau }); else if (q.jour) { $("budget").close(); select(q.jour); } });
  $("budget").addEventListener("change", e => { const k = e.target.dataset.r; if (k) { e.target.blur(); regler({ [k]: B.choix({ [k]: e.target.value }, PRIX)[k] }); } });
  $("budget").addEventListener("keydown", e => { e.stopPropagation(); const n = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], r = n && e.target.closest("[role=radio]"); if (r) { e.preventDefault(); const L = [...r.closest("[role=radiogroup]").querySelectorAll("[role=radio]")], x = L[(L.indexOf(r) + n + L.length) % L.length]; x.focus(); x.click(); } });
  const act = {
    budget: () => ouvrirBudget(), lire: () => ouvrirCarnet(), mienne: i => voirMienne(sel, i),
    gpx: () => { const f = gpxDe(cur()); enregistrer([f], f[0].slice(0, -4)); },
    fold: () => fold(false), ride, prev: () => step(-1), next: () => step(1), edit: () => { edit = true; panel(true); if (D().pluie || D().virage) drawMap(); $("day").scrollTop = 0; hot(); }, heure: () => { act.edit(); $("f-go").focus(); }, done: () => { edit = false; panel(true); if (D().pluie || D().virage) drawMap(); $("day").scrollTop = 0; hot(); },
    virage: (_, q) => { const v = q.v, oui = D().virage !== v; change(() => { const { virage, ...d } = D(); st.S.days[sel] = oui ? { ...d, virage: v } : d; }); reframe(); },
    pluie: () => { const oui = !D().pluie; change(() => { const { pluie, ...d } = D(); st.S.days[sel] = oui ? { ...d, pluie: true } : d; }); reframe(); },
    unstop: i => { change(() => D().stops = cur().st.filter((_, k) => k !== i)); reframe(); }, up: i => { change(() => { const a = [...cur().st];[a[i - 1], a[i]] = [a[i], a[i - 1]]; D().stops = a; }); reframe(); },
    pick: () => newPlace($("f-stop").value.trim()), unact: i => { change(() => D().acts.splice(i, 1)); toast("Activité supprimée"); },
    loc: i => { const id = sel; pickOn(D().acts[i].t || "Activité", (lat, lon) => change(() => { const a = st.S.days[id]?.acts[i]; if (a) Object.assign(a, { lat, lon }); })); },
    earlier: () => move(-1), later: () => move(1), after: () => insert(cur().n), delday: () => { const id = sel; home(); change(() => delete st.S.days[id]); toast("Jour supprimé"); overview(); }
  };
  $("days").addEventListener("click", e => { const r = e.target.closest(".row"); if (r) select(r.dataset.id); });
  { const montre = e => { const id = e.target.closest(".row")?.dataset.id || null; MAP.hover(id); fil(P.find(d => d.id === id)); }, rien = () => { MAP.hover(null); fil(); }; $("days").addEventListener("pointerover", montre); $("days").addEventListener("focusin", montre); $("days").addEventListener("pointerleave", rien); $("days").addEventListener("focusout", rien); }
  $("days").addEventListener("wheel", e => { const d = $("days"); if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && d.scrollWidth > d.clientWidth) { e.preventDefault(); d.scrollLeft -= e.deltaY; } }, { passive: false });
  const versLigne = i => { const l = $("l-" + i)?.getBoundingClientRect(), j = $("day"), r = j.getBoundingClientRect(); if (l) j.scrollTo({ top: j.scrollTop + l.top - r.top - (j.clientHeight - l.height) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };   // seul le programme défile : scrollIntoView remontait toute la page sur téléphone
  { const montre = e => { const r = e.target.closest(".plan .act"); if (r) light(r.dataset.nom); }; $("day").addEventListener("pointerover", e => e.pointerType === "mouse" && montre(e)); $("day").addEventListener("focusin", montre); $("day").addEventListener("pointerleave", e => e.pointerType === "mouse" && light(null)); }
  $("day").addEventListener("click", e => {
    const v = e.target.closest("[data-vers]"); if (v) return versLigne(v.dataset.vers); const b = e.target.closest("button"); if (!b) return; const q = b.dataset;
    if ("photo" in q) return agrandir(+q.photo); if ("pompe" in q) { const s = essence(cur()).pleins[q.pompe]?.s; if (s) { if (narrow.matches && sheetAt === "full") sheet("half"); stopRide(); MAP.goTo(s[0], s[1], 5, R.marque(s)); } return; } if (narrow.matches && sheetAt === "full" && ("go" in q || "see" in q)) sheet("half"); if ("go" in q) { const p = place(q.go); stopRide(); MAP.goTo(p.lat, p.lon, 7, p.name); } else if ("see" in q) see(+q.see); else if ("stop" in q) { if (q.stop) { change(() => D().stops = [...cur().st, q.stop]); reframe(); } else newPlace($("f-stop").value.trim()); } else if (q.do) act[q.do](+q.i, q);
  });
  $("day").addEventListener("input", e => {
    const t = e.target, q = t.dataset; if (!D()) return; if (t.id === "f-stop") return suggest(t.value); if (t.id === "f-act") return hot(); if (t.id === "c-texte") return ecrire(sel, c => c.texte = t.value, `carnet/${sel}|texte`); if (t.id === "c-photos") { if (t.files.length) ajouterPhotos(sel, t.files); return; }
    if (q.ok) change(() => D().acts[cur().acts[q.ok].o ?? q.ok].ok = t.checked); else if (q.f) change(() => D()[q.f] = q.f === "prix" ? C.cleanDay({ prix: t.value }).prix : t.value, `days/${sel}|${q.f}`); else if (q.a) change(() => D().acts[q.i][q.a] = q.a === "min" ? +t.value : q.a === "prix" ? C.cleanDay({ prix: t.value }).prix : t.value, `days/${sel}|${q.a}${q.i}`);
  });
  $("day").addEventListener("focusin", e => { if (e.target.id === "f-stop") suggest(e.target.value); else if (!e.target.closest(".sug")) { const b = document.querySelector(".sug"); if (b) b.hidden = true; } });
  $("day").addEventListener("focusout", () => setTimeout(() => { if (stale && !$("day").contains(document.activeElement)) panel(true); }, 150));
  $("day").addEventListener("submit", e => { e.preventDefault(); const v = $("f-act").value.trim(); if (!v) return; $("f-act").value = ""; change(() => D().acts.push({ t: v, d: "", ok: false })); $("f-act").focus(); });
  let toastT; function toast(t, annuler = true) { $("toast").hidden = false; $("toast").lastElementChild.hidden = !annuler; $("toast").firstElementChild.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $("toast").hidden = true, 7000); }
  const undo = () => { st.undo(); $("toast").hidden = true; };
  $("title").addEventListener("input", e => change(() => st.S.meta = { ...st.S.meta, title: e.target.value }, "trip/meta|title")); $("start").addEventListener("change", e => change(() => st.S.meta = { ...st.S.meta, start: e.target.value }));
  $("auto").addEventListener("change", e => { const v = R.autonomie(e.target.value); e.target.value = v; change(() => st.S.meta = { ...st.S.meta, autonomie: v }); });
  const nextMay = () => { const n = new Date(); return (n.getMonth() > 3 ? n.getFullYear() + 1 : n.getFullYear()) + "-05-15"; };
  $("tpl").onclick = e => { const b = e.target.closest("[data-k]"); if (!b || !st.ready) return; const t = TEMPLATES[b.dataset.k], had = P.length; started = true; $("tpl").hidden = true; change(() => { st.S.days = {}; t.days.forEach((d, i) => st.S.days["j" + String(i + 1).padStart(2, "0") + uid().slice(0, 4)] = { pos: (i + 1) * 10, ...JSON.parse(JSON.stringify(d)) }); st.S.meta = { ...st.S.meta, title: t.title, start: st.S.meta.start || nextMay() }; }); if (had) toast("Programme remplacé par le modèle"); overview(); };
  const menu = o => { $("menu").hidden = !o; $("more").setAttribute("aria-expanded", o); if (!o && P.length) $("tpl").hidden = true; }; $("more").onclick = () => menu($("menu").hidden);
  addEventListener("pointerdown", e => { if (!e.target.closest("#menu,#more,#tpl,#toast")) { if (!$("menu").hidden || !$("tpl").hidden && P.length) menu(false); } });
  $("modes").onclick = e => { const b = e.target.closest("button"); if (b) aller(b.dataset.mode); }; $("vues").onclick = e => { const b = e.target.closest("button"); if (b) setVue(b.dataset.vue); }; $("retour").onclick = () => mode === "rouler" && sel ? aller("jour") : home();
  $("mod").onclick = () => { $("menu").hidden = true; $("more").setAttribute("aria-expanded", false); templates(); }; $("add").onclick = () => insert(P.length); $("undo").onclick = undo; $("argent").onclick = $("cout").onclick = ouvrirBudget; $("lire").onclick = $("lire2").onclick = ouvrirCarnet; $("carnet").querySelector("[data-c]").innerHTML = icon("x"); $("budget").querySelector("[data-b]").innerHTML = icon("x"); $("gpx").onclick = () => { menu(false); enregistrer(P.filter(d => d.legs.length).map(gpxDe), "roadtrip-moto-japon-gps"); }; $("toast").lastElementChild.onclick = undo;
  $("open").onclick = () => fold(true); $("plier").onclick = () => fold(false); $("pickx").onclick = endPick;
  function setFlat(f) { stopRide(); MAP.setFlat(f); $("flat").setAttribute("aria-pressed", f); $("app").toggleAttribute("data-plat", f); mode === "rouler" ? MAP.follow() : reframe(); try { store0?.setItem("roadtrip-vue", f ? "2" : "3"); } catch (e) { /* préférence non gardée */ } }
  // Une photo en grand, avec celles du même jour à côté
  let galerie = [], ouverte = 0; const cadre = $("photo"); for (const [g, i, t = ""] of [["-", "chevron-left"], ["+", "chevron-right"], ["x", "x"], ["carte", "map-pin", "Voir sur la carte"], ["effacer", "trash-2", "Effacer"]]) cadre.querySelector(`[data-g="${g}"]`).innerHTML = icon(i) + t;
  function agrandir(i) { galerie = H(cur()).items.filter(x => x.k === "act").map(x => ({ i: x.i, lieu: !!x.n, a: cur().acts[x.i], k: PH.act(cur().acts[x.i]) })).filter(x => x.k); ouverte = Math.max(0, galerie.findIndex(x => x.i === i)); cadre.classList.toggle("seule", galerie.length < 2); feuilleter(0); cadre.showModal(); }
  function voirMienne(id, i) { galerie = page1(id).photos.map(p => ({ id, p })); if (!galerie[i]) return; ouverte = i; cadre.classList.toggle("seule", galerie.length < 2); feuilleter(0); if (!cadre.open) cadre.showModal(); }
  async function effacer(b) {   // en deux temps, car le fichier disparaît pour de bon
    if (!b.dataset.sur) { b.dataset.sur = 1; b.lastChild.textContent = "Effacer pour de bon"; return; }
    const { id, p } = galerie[ouverte]; b.disabled = true; try { await fichesPhotos.delete(p.id); if (p.mini !== p.id) await fichesPhotos.delete(p.mini); } catch (e) { b.disabled = false; cadre.close(); return toast("La photo n'a pas pu être effacée. Réessaie dans un moment", false); }
    b.disabled = false; st.morts.add(p.id); ecrire(id, c => c.photos = c.photos.filter(x => x.id !== p.id)); cadre.close(); if ($("carnet").open) livreHtml(); toast("Photo effacée", false);
  }
  $("photo-dit").addEventListener("input", e => { const { id, p } = galerie[ouverte]; p.dit = e.target.value; ecrire(id, c => { const x = c.photos.find(x => x.id === p.id); if (x) { if (e.target.value.trim()) x.dit = e.target.value; else delete x.dit; } }, `carnet/${id}|${p.id}`); });
  cadre.addEventListener("close", () => { if ($("carnet").open) livreHtml(); else if (galerie[ouverte]?.p) panel(); });
  function feuilleter(n) { if (!galerie.length) return; ouverte = (ouverte + n + galerie.length) % galerie.length; const moi = galerie[ouverte].p, j = P.find(d => d.id === galerie[ouverte].id), b = cadre.querySelector('[data-g="effacer"]'); delete b.dataset.sur; b.lastChild.textContent = "Effacer"; b.hidden = !moi || !fichesPhotos; $("photo-dit").hidden = !moi; cadre.querySelector("h2+p").hidden = !!moi; cadre.classList.toggle("mien", !!moi);
    if (moi) { const v = cadre.querySelector("img"); v.src = CARNET.url(moi.id); v.alt = moi.dit || "Ma photo"; cadre.querySelector("h2").textContent = j ? `Jour ${j.n}, photo ${ouverte + 1} sur ${galerie.length}` : `Photo ${ouverte + 1} sur ${galerie.length}`; $("photo-dit").value = moi.dit || ""; $("photo-dit").disabled = !st.ready; cadre.querySelector('[data-g="carte"]').hidden = true; return; } const { a, k, lieu } = galerie[ouverte], v = cadre.querySelector("img"); v.src = `photos/${k}.webp`; v.alt = PHOTOS[k].d; cadre.querySelector("h2").textContent = a.t; cadre.querySelector("h2+p").innerHTML = `${esc(PHOTOS[k].d)}. Photo de ${auteur(k)}`; cadre.querySelector('[data-g="carte"]').hidden = !lieu || mapDead; }
  cadre.addEventListener("click", e => { const b = e.target.closest("[data-g]")?.dataset.g; if (b === "-" || b === "+") feuilleter(+(b + 1)); else if (b === "effacer") effacer(e.target.closest("[data-g]")); else if (b === "carte") { cadre.close(); if (narrow.matches) sheet("half"); see(galerie[ouverte].i); } else if (b || e.target === cadre) cadre.close(); });
  cadre.addEventListener("keydown", e => { e.stopPropagation(); if (e.target.id === "photo-dit") return; const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) feuilleter(n); });
  { let x0 = null; const v = cadre.querySelector("img"); v.addEventListener("pointerdown", e => x0 = e.clientX); v.addEventListener("pointerup", e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) feuilleter(e.clientX < x0 ? 1 : -1); x0 = null; }); }
  // Tourner autour d'un point : le lieu touché, ou le milieu de l'écran. L'aide disparaît après le premier essai réussi.
  let appris = false; try { appris = !!store0?.getItem("roadtrip-tour"); } catch (e) { /* aide montrée à chaque visite */ }
  function pivot(c) { const b = $("autour"), aide = c && !appris; b.setAttribute("aria-pressed", !!c); b.innerHTML = icon("rotate-3d") + (c ? `<span><b>${esc(c.nom)}</b>${aide ? "<small>Glisse pour tourner autour</small>" : ""}</span>` + icon("x") : "<b>Tourner autour</b>"); b.setAttribute("aria-label", c ? `Arrêter de tourner autour : ${c.nom}` : "Tourner autour du point au centre"); b.title = c ? "Arrêter de tourner autour" : ""; layout(); }
  MAP.onAutour(pivot); $("autour").onclick = () => { if (MAP.view.autour) return MAP.lacher(); stopRide(); MAP.tournerIci(); }; $("stage").addEventListener("pointerup", () => { if (appris || !MAP.view.autour) return; appris = true; try { store0?.setItem("roadtrip-tour", "1"); } catch (e) { /* aide montrée à chaque visite */ } });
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
  for (const [i, n, t] of [["more", "ellipsis"], ["retour", "chevron-left"], ["plier", "arrow-down"], ["open", "panel-left-open", "Programme"], ["zi", "plus"], ["zo", "minus"], ["flat", "layers"], ["all", "maximize"], ["ideas", "lightbulb"], ["pickx", "x"], ["add", "plus", "Ajouter un jour"], ["argent", "wallet", "Budget"], ["lire", "book-open"], ["lire2", "book-open", "Carnet de voyage"], ["undo", "undo-2", "Annuler la dernière modification"], ["mod", "calendar", "Repartir d'un modèle"], ["gpx", "download", "Fichiers GPS du voyage"]]) $(i).innerHTML = icon(n) + (t ? esc(t) : "");
  for (const b of document.querySelectorAll("#ctl button")) b.title = b.getAttribute("aria-label"); mark(); pivot(null); setMode("voyage"); setVue("moto", false); relayout(); MAP.setReperes(REPERES.map(([type, lat, lon, ry]) => ({ type, lat, lon, ry }))); document.fonts?.addEventListener("loadingdone", () => { MAP.mesurer(); layout(); });
  let f2 = false; try { f2 = store0?.getItem("roadtrip-vue") === "2"; } catch (e) { /* 3D par défaut */ } if (f2) { MAP.setFlat(true); $("flat").setAttribute("aria-pressed", true); $("app").toggleAttribute("data-plat", true); }
  $("gpx").hidden = !fichiers;
  window.claude?.use?.("downloads").then(d => { if (!d) return; fichiers = (filename, data) => d.save({ filename, data }); $("gpx").hidden = false; if (sel && !edit) panel(); }, () => { /* pas d'enregistrement dans cette vue : le bouton reste caché */ });
  window.claude?.use?.("assets").then(a => { if (!a) return; fichesPhotos = a; if (sel && !edit) panel(); }, () => { /* photos en lecture seule dans cette vue */ });
  async function boot() {
    const local = () => { st.goLocal(); say("Modifications gardées dans ce navigateur seulement"); }; if (!window.claude?.use) return local();
    const slow = setTimeout(() => { if (!st.ready) say("Le programme met du temps à répondre. La carte reste utilisable en attendant."); }, 10000), db = await window.claude.use("db"); if (!db) { clearTimeout(slow); return local(); } st.connect(db);
  }
  const start = () => { MAP.load(p => $("load").lastElementChild.style.setProperty("--p", p)).then(() => { $("load").hidden = true; run = null; panel(); drawMap(); if (mode === "voyage") overview(0); }, () => { $("load").textContent = "La carte en relief n'est pas disponible ici, le programme reste modifiable"; }); boot(); };
  if (window.claude?.hot?.ready) window.claude.hot.ready(d => { kept = d || {}; start(); }); else start();
  window.ROADTRIP = { map: MAP, store: st, get plan() { return P; } };   // pour les tests
}
