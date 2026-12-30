// Bout en bout : ce que fait vraiment la personne qui prépare son voyage.
const { test, expect } = require("../helpers/page.js");
test("lire une journée complète", async ({ app, page }) => {
  await app.open(); await app.day(6); await expect(page.locator(".plan .depart")).toContainText(/8:00Matsumoto/); await expect(page.locator(".plan .fin")).toContainText("Shin-Hotaka"); await expect(page.locator(".act")).toHaveCount(3); await expect(page.locator(".nuit")).toContainText("Okuhida");
  await expect(page.getByRole("link", { name: "Google Maps" })).toHaveAttribute("href", /google\.com\/maps\/dir.*origin=36\.237,137\.9695&destination=36\.284,137\.575$/);
});
const lignes = page => page.locator(".plan > li").evaluateAll(l => l.map(e => [e.className.split(" ")[0], e.querySelector("time")?.textContent || "", (e.querySelector(".t")?.textContent || "").replaceAll("\u00a0", " "), (e.querySelector(".du")?.textContent || "").replaceAll("\u00a0", " ").trim()]));
test("la journée se lit comme un plan : quand, quoi, combien de temps", async ({ app, page }) => {
  await app.open(); await app.day(4); expect(await lignes(page)).toEqual([["depart", "8:30", "Hakone", "départ"], ["route", "", expect.stringMatching(/^10 km/), "15 min"], ["act", "8:45", "Route de crête au-dessus du lac Ashi", "30 min"], ["route", "", expect.stringMatching(/^49 km/), "1 h 05"], ["act", "10:20", "Pagode Chureito", "1 h 15"], ["repas", "11:35", "Déjeuner", "1 h"], ["route", "", "4 km", "5 min"],
    ["etape", "12:40", "Kawaguchiko", ""], ["route", "", "21 km", "25 min"], ["etape", "13:05", "Lac Motosu", "arrivée"], ["act", "13:15", "Rive nord-ouest du lac Motosu", "45 min"], ["libre", "14:00", "Libre jusqu'au coucher du soleil", expect.stringMatching(/^4 h/)], ["soir", expect.stringMatching(/^18:4\d$/), "Coucher du soleil", ""], ["nuit", "", "Camping ou cabane au bord du lac Motosu", ""]]);
  await expect(page.locator(".repas p")).toContainText("hoto"); await expect(page.locator(".nuit p")).toHaveText(/Demain : soleil levé à 4:\d\d, départ à 8:00/); await expect(page.locator(".st")).toContainText(/84.km1 h 50 de route2 h 30sur place13:05à l'arrivée/); await expect(page.locator(".vue img")).toHaveCount(1); await expect(page.locator(".vue img")).toHaveAttribute("src", "photos/chureito.webp"); await expect(page.locator(".vig img")).toHaveCount(2);
  await expect(page.locator("#day .src").filter({ hasText: "Photos recadrées" })).toContainText(/Wikimedia Commons : .+ \((CC|Domaine public)/);
});
test("photos d'une journée : agrandir, passer à la suivante, voir l'auteur, retrouver l'endroit", async ({ app, page }) => {
  await app.open(); await app.day(4); const d = page.locator("#photo"), titre = d.locator("h2"); await expect(d).toBeHidden(); await page.getByRole("button", { name: "Agrandir la photo : Pagode Chureito" }).click(); await expect(d).toBeVisible(); await expect(titre).toHaveText("Pagode Chureito");
  await expect(d.locator("img")).toHaveJSProperty("naturalWidth", 960); await expect(d.locator("p a").first()).toHaveAttribute("href", /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); await expect(d.locator("p a").first()).toHaveAttribute("rel", "noopener noreferrer");
  await d.getByRole("button", { name: "Photo suivante" }).click(); await expect(titre).toHaveText("Rive nord-ouest du lac Motosu"); await page.keyboard.press("ArrowRight"); await expect(titre).toHaveText("Route de crête au-dessus du lac Ashi"); await page.keyboard.press("ArrowLeft"); await expect(titre).toHaveText("Rive nord-ouest du lac Motosu");
  await page.keyboard.press("Escape"); await expect(d).toBeHidden(); await expect(page.locator("#day h2")).toBeVisible(); await expect(page.getByRole("button", { name: "Agrandir la photo : Pagode Chureito" })).toBeFocused();
  await page.getByRole("button", { name: "Agrandir la photo : Rive nord-ouest du lac Motosu" }).click(); await d.getByRole("button", { name: "Voir sur la carte" }).click(); await expect(d).toBeHidden(); await app.still(); const v = await app.view(); expect(v.lat).toBeCloseTo(35.47, 1); expect(v.lon).toBeCloseTo(138.57, 1); expect(v.dist).toBeLessThan(60);
});
test("chaque jour du voyage montre sa photo", async ({ app, page }) => {
  await app.open(); const src = await page.locator(".row .im img").evaluateAll(l => l.map(i => i.getAttribute("src"))); expect(src.length).toBe(13); expect(new Set(src).size).toBe(13); for (const s of src) expect(s).toMatch(/^photos\/p\/[\w-]+\.webp$/);
});
test("changer l'heure de départ décale toute la journée", async ({ app, page }) => {
  await app.open(); await app.day(4); await page.getByRole("button", { name: "Changer l'heure de départ" }).click(); await expect(page.locator("#f-go")).toBeFocused(); await expect(page.locator("#f-go")).toHaveValue("08:30"); await page.locator("#f-go").fill("10:00"); await page.getByRole("button", { name: "Terminé" }).click();
  await expect.poll(async () => (await app.doc(4)).go).toBe("10:00"); const l = await lignes(page); expect(l[0][1]).toBe("10:00"); expect(l.find(x => x[0] === "etape" && x[3] === "arrivée")[1]).toBe("14:35"); await page.reload(); await app.day(4); await expect(page.locator(".plan time").first()).toHaveText("10:00");
});
test("régler la durée et l'heure fixe d'une activité", async ({ app, page }) => {
  await app.open(); await app.edit(4); await page.locator("#m-1").selectOption("120"); await page.locator("#h-2").fill("17:00"); await page.getByRole("button", { name: "Terminé" }).click(); await expect.poll(async () => { const a = (await app.doc(4)).acts; return [a[1].min, a[2].h]; }).toEqual([120, "17:00"]);
  const l = await lignes(page); expect(l.find(x => /Chureito/.test(x[2]))[3]).toBe("2 h"); expect(l.find(x => /Motosu/.test(x[2]) && x[0] === "act")[1]).toBe("17:00"); await expect(page.locator(".plan time.fx")).toHaveText("17:00");
});
test("enlever une heure fixe proposée", async ({ app, page }) => {
  await app.open(); await app.edit(12); await expect(page.locator("#h-2")).toHaveValue("19:00"); await page.locator("#h-2").fill(""); await page.getByRole("button", { name: "Terminé" }).click(); await expect.poll(async () => (await app.doc(12)).acts[2].h).toBe(""); expect((await lignes(page)).find(x => /Dotonbori/.test(x[2]))[1]).not.toBe("19:00");
});
test("partir trop tard se voit : lieu fermé, arrivée de nuit", async ({ app, page }) => {
  await app.open(); await app.day(5); await expect(page.locator(".act .al, .st .al")).toHaveCount(0); await page.getByRole("button", { name: "Changer l'heure de départ" }).click(); await page.locator("#f-go").fill("13:00"); await page.getByRole("button", { name: "Terminé" }).click(); await expect(page.locator(".act .al")).toHaveText("Trop tard : arriver avant 16:30"); await expect(page.locator(".st .al")).toContainText("arrivée de nuit");
});
test("cliquer un moment de la frise amène à sa ligne", async ({ app, page }) => {
  await page.setViewportSize({ width: 1280, height: 720 }); await app.open(); await app.day(5); const but = page.locator(".act", { hasText: "Rue Nakamachi" }), vu = () => but.evaluate(e => { const r = e.getBoundingClientRect(), p = document.getElementById("day").getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom; }); expect(await vu()).toBe(false); await page.locator(".bande .v", { hasText: "4" }).click(); await expect.poll(vu).toBe(true);
});
test("modifier titre, nuit et notes, puis recharger", async ({ app, page }) => {
  await app.open(); await app.edit(4); await page.locator("#f-title").fill("Autour du Fuji"); await page.locator("#f-night").fill("Cabane 3"); await page.locator("#f-note").fill("Lampe frontale"); await page.getByRole("button", { name: "Terminé" }).click();
  await expect.poll(async () => (await app.doc(4)).note).toBe("Lampe frontale"); await page.reload(); await expect(app.row(4)).toContainText("Autour du Fuji"); expect((await app.doc(4)).night).toBe("Cabane 3");
});
test("ajouter, cocher et supprimer une activité, puis annuler", async ({ app, page }) => {
  await app.open(); await app.edit(7); await page.locator("#f-act").fill("Brasserie de saké"); await page.keyboard.press("Enter"); await expect(page.locator("#f-act")).toBeFocused(); await expect.poll(async () => (await app.doc(7)).acts.at(-1).t).toBe("Brasserie de saké");
  await page.getByRole("button", { name: "Supprimer Brasserie de saké" }).click(); await expect.poll(async () => (await app.doc(7)).acts.length).toBe(3); await page.locator("#toast button").click(); await expect.poll(async () => (await app.doc(7)).acts.length).toBe(4);
  await page.getByRole("button", { name: "Terminé" }).click(); await page.locator("#k-3").check(); await expect.poll(async () => (await app.doc(7)).acts[3].ok).toBe(true);
});
test("ajouter une étape du catalogue et la remonter", async ({ app, page }) => {
  await app.open(); await app.edit(7); await page.locator("#f-stop").fill("kanaz"); await page.locator(".sug button").first().click(); await expect.poll(async () => (await app.doc(7)).stops).toEqual(["takayama", "kanazawa"]);
  await page.getByRole("button", { name: "Avancer Kanazawa" }).click(); await expect.poll(async () => (await app.doc(7)).stops).toEqual(["kanazawa", "takayama"]); await page.getByRole("button", { name: "Terminé" }).click(); await expect(page.locator(".plan .depart,.plan .etape")).toHaveCount(3);
});
test("poser une étape à soi sur la carte", async ({ app, page }) => {
  await app.open(); await app.edit(7); await page.locator("#f-stop").fill("Café Momo"); await page.locator(".sug button", { hasText: "Placer" }).click(); await expect(page.locator("#pick")).toContainText("Café Momo"); await app.still(); await page.mouse.click(800, 380);
  await expect.poll(async () => Object.entries(await app.docs()).find(([k]) => k.startsWith("places/"))?.[1].name).toBe("Café Momo"); await expect(page.locator(".chips li").last()).toContainText("Café Momo");
});
test("déplacer, insérer et supprimer un jour", async ({ app, page }) => {
  await app.open(); await app.edit(5); await page.getByRole("button", { name: "Reculer ce jour" }).click(); await expect(page.locator("#day .dh p")).toContainText("jour 6 sur 13"); await page.getByRole("button", { name: "Jour après" }).click(); await expect(page.locator("#f-title")).toHaveValue("Journée libre");
  await page.getByRole("button", { name: "Supprimer ce jour" }).click(); await expect(page.locator(".row")).toHaveCount(13); await expect(app.row(6)).toContainText("La grande route de crête");
});
test("changer la date et repartir d'un modèle, puis annuler", async ({ app, page }) => {
  await app.open(); await page.locator("#more").click(); await page.locator("#start").fill("2027-10-02"); await expect(app.row(1)).toContainText("2 oct."); await page.locator("#mod").click(); await page.locator(".opt").nth(1).click(); await expect(page.locator(".row")).toHaveCount(18);
  await page.locator("#toast button").click(); await expect(page.locator(".row")).toHaveCount(13);
});
test("passer d'un jour à l'autre fait voyager la caméra", async ({ app, page }) => {
  await app.open(); await app.day(8); const a = await app.view(); await page.evaluate(() => { window.vole = 0; (function f() { if (ROADTRIP.map.view.moving) vole++; requestAnimationFrame(f); })(); }); await page.getByRole("button", { name: "Jour suivant" }).click(); await expect(page.locator("#day h2")).toHaveText("Le lac Biwa, puis Kyoto"); await expect.poll(() => page.evaluate(() => vole)).toBeGreaterThan(1); await app.still(); const b = await app.view(); expect(b.lon).toBeLessThan(a.lon - .1);
  const vus = await page.evaluate(() => { const p = document.getElementById("panel").getBoundingClientRect(), d = document.getElementById("dock").getBoundingClientRect(); return ["hikone", "kyoto"].map(k => ROADTRIP.map.screen(PLACES[k].lat ?? PLACES[k][1], PLACES[k].lon ?? PLACES[k][2])).every(([x, y]) => x > 0 && x < p.left && y > 0 && y < d.top); }); expect(vus).toBe(true); await expect(page.locator("#compass")).toHaveAttribute("aria-label", /vue vers/);
  await page.keyboard.press("["); await expect(page.locator("#day h2")).toHaveText("Toits de chaume et rivières");
});
test("le zoom vise le curseur", async ({ app, page }) => {
  await app.open(); const p = [900, 300], before = await page.evaluate(p => ROADTRIP.map.at(...p), p), d = (await app.view()).dist; await page.mouse.move(...p); for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -300); await expect.poll(async () => (await app.view()).dist).toBeLessThan(d * .4); await app.still();
  const s = await page.evaluate(q => ROADTRIP.map.screen(...q), before); expect(Math.hypot(s[0] - p[0], s[1] - p[1])).toBeLessThan(45);
});
test("boussole, mini-carte, échelle et vue à plat", async ({ app, page }) => {
  await app.open(); const label = await page.locator("#scale span").textContent(); await page.locator("#stage").focus(); await page.keyboard.press("e"); await app.still(); await page.keyboard.press("e"); await app.still(); expect(Math.abs((await app.view()).az)).toBeGreaterThan(.6); await expect(page.locator("#compass")).toHaveAttribute("aria-label", /nord-ouest|nord-est/);
  await page.locator("#compass").click(); await app.still(); expect(Math.abs((await app.view()).az)).toBeLessThan(.01);
  await page.locator("#mini").click({ position: { x: 120, y: 40 } }); await app.still(); const v = await app.view(); expect(v.lon).toBeGreaterThan(138.8); await page.locator("#zi").click(); await app.still(); await page.locator("#zi").click(); await app.still(); await expect(page.locator("#scale span")).not.toHaveText(label);
  await page.locator("#flat").click(); await app.still(); expect((await app.view()).pol).toBeLessThan(.01); await page.locator("#flat").click(); await app.still(); expect((await app.view()).pol).toBeGreaterThan(.4);
});
test("rouler : la caméra suit et annonce ce qui vient", async ({ app, page }) => {
  await app.open(); await app.day(5); await page.getByRole("button", { name: "Rouler cette journée" }).click(); await expect(page.locator("#prochain p span")).toHaveText(/^dans \d+\skm, vers 10:15$/, { timeout: 12000 }); await expect(page.locator("#signe > *")).toBeVisible(); const v = await app.view(); expect(v.riding).toBe(true); expect(v.vue).toBe("moto");
  await page.locator("#prof").click({ position: { x: 5, y: 20 } }); expect((await app.view()).riding).toBe(false); await page.locator("#prof").focus(); await page.keyboard.press("End"); await expect(page.locator("#prochain")).toContainText(/Arrivée.*Matsumoto/); await page.keyboard.press("Escape"); await expect(page.locator("#day h2")).toHaveText("La grande route de crête");
});
test("rouler : trois points de vue", async ({ app, page }) => {
  await app.open(); await app.day(4); await page.getByRole("button", { name: "Rouler cette journée" }).click(); await page.locator("#ride").click(); await app.still(); const a = await app.view(); expect(a.dist).toBeLessThan(.5);
  await page.getByRole("button", { name: "Vue large" }).click(); await app.still(); const b = await app.view(); expect(b.dist).toBeGreaterThan(3); await page.getByRole("button", { name: "Carte", exact: true }).click(); await app.still(); const c = await app.view(); expect(c.pol).toBeLessThan(.7); expect(Math.abs(c.az)).toBeLessThan(.01);
});
test("rouler tout le voyage, puis ouvrir le jour traversé", async ({ app, page }) => {
  await app.open(); await page.getByRole("button", { name: "Rouler", exact: true }).first().click(); await expect(page.locator("#app")).toHaveAttribute("data-mode", "rouler"); await page.locator("#prof").focus(); await page.keyboard.press("End"); await page.keyboard.press("ArrowLeft"); await expect(page.locator("#where span")).toHaveText(/sur 1.145/);
  await expect(page.locator("#prochain small")).toContainText("Jour 12"); await expect(page.locator("#signe .panneau")).toHaveText("12"); await page.getByRole("button", { name: "Jour", exact: true }).click(); await expect(page.locator("#day h2")).toHaveText("Descendre sur Osaka");
});
test("chaque journée a son image, lue de droite à gauche", async ({ app, page }) => {
  await app.open(); const r = await page.locator(".row img").evaluateAll(l => l.map(i => [i.getAttribute("src"), i.getBoundingClientRect().left])); expect(r).toHaveLength(13); expect(new Set(r.map(x => x[0])).size).toBe(13); for (let i = 1; i < r.length; i++) expect(r[i][1]).toBeLessThan(r[i - 1][1]); await expect(app.row(4)).toContainText("4. Lac Motosu");
  await app.row(4).hover(); await expect(page.locator("#sum")).toHaveText(/Tourner autour du Fuji, mar. 18 mai, 84.km/); await page.mouse.move(600, 300); await expect(page.locator("#sum")).toHaveText(/13 jours/);
});
test("le panneau porte le numéro du jour, les activités les mêmes numéros que la carte", async ({ app, page }) => {
  await app.open(); await app.day(4); await expect(page.locator(".dt .panneau")).toHaveText("4"); const carte = await page.locator(".pin.spot").evaluateAll(l => l.map(e => [e.querySelector(".pt").textContent, e.getAttribute("aria-label")]).sort()), liste = await page.locator(".act:not(.nu)").evaluateAll(l => l.map(e => [e.querySelector(".num").textContent, e.querySelector(".t").textContent.replaceAll("\u00a0", " ")]).sort()); expect(liste.length).toBe(3); expect(liste).toEqual(carte);
});
test("une idée s'ajoute au bon jour", async ({ app, page }) => {
  await app.open(); await page.locator("#ideas").click(); await page.locator(".pin.idea[aria-label='Kamakura']").dispatchEvent("click"); await expect(page.locator("#pick button.btn")).toHaveText("Ajouter au jour 3"); await page.locator("#pick button.btn").click(); await expect.poll(async () => (await app.doc(3)).stops).toEqual(["enoshima", "kamakura", "hakone"]);
});
test("replier le programme agrandit la carte", async ({ app, page }) => {
  await app.open(); await page.locator("#plier").click(); await expect(page.locator("#panel")).toBeHidden(); await page.locator("#open").click(); await expect(page.locator(".row").first()).toBeVisible();
  await app.day(4); await page.locator("#fold").click(); await expect(page.locator("#panel")).toBeHidden(); await page.locator("#open").click(); await expect(page.locator("#day h2")).toBeVisible();
});
test("première visite : base vide, choix d'un modèle", async ({ app, page }) => { await app.open({ seed: {} }); await expect(page.locator(".opt")).toHaveCount(2); expect(Object.keys(await app.docs())).toHaveLength(0); await page.locator(".opt").first().click(); await expect(page.locator(".row")).toHaveCount(13); });
test("sans base partagée : gardé dans le navigateur", async ({ app, page }) => { await app.open({ local: true }); await page.locator(".opt").first().click(); await app.row(1).click(); await page.getByRole("button", { name: "Modifier" }).click(); await page.locator("#f-title").fill("Hors ligne"); await page.waitForTimeout(800); await page.reload(); await expect(app.row(1)).toContainText("Hors ligne"); });
test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  test("le volet se tire et la route reste visible au-dessus", async ({ app, page }) => {
    await app.open(); await app.row(3).tap(); await expect(page.locator("#day h2")).toHaveText("Sortir par l'océan"); await app.still(); const h = () => page.locator("#panel").evaluate(e => e.offsetHeight), a = await h();
    const panel = await page.locator("#panel").boundingBox(), bas = await page.locator("#cadran").boundingBox(), s = await page.evaluate(() => ROADTRIP.map.screen(35.2015, 139.032)); expect(bas.y + bas.height).toBeLessThanOrEqual(panel.y); expect(s[1]).toBeLessThan(panel.y);
    await page.locator("#grip").tap(); await expect.poll(h).toBeGreaterThan(a + 200); await page.locator("#grip").tap(); await expect.poll(h).toBe(a); await page.locator("#retour").tap(); await expect(app.row(1)).toBeVisible();
  });
  test("rouler sur téléphone : prochain arrêt en haut, lecture en bas", async ({ app, page }) => {
    await app.open(); await app.row(4).tap(); await page.getByRole("button", { name: "Rouler cette journée" }).tap(); await expect(page.locator("#prochain")).toBeVisible(); await page.locator("#ride").tap(); const n = await page.locator("#prochain").boundingBox(), d = await page.locator("#dock").boundingBox(); expect(n.y + n.height).toBeLessThan(d.y); expect(d.y + d.height).toBeLessThanOrEqual(780);
    await app.still(); const v = await page.locator("#vues").boundingBox(), moto = await page.evaluate(() => { const v = ROADTRIP.map.view; return ROADTRIP.map.screen(v.lat, v.lon)[1]; }); expect(moto, "la moto passe au-dessus des commandes").toBeLessThan(v.y - 8); expect(moto).toBeGreaterThan(n.y + n.height + 60); await page.locator("#retour").tap(); await expect(page.locator("#day h2")).toBeVisible();
  });
});
test("la carte et le plan se répondent", async ({ app, page }) => {
  await app.open(); await app.day(6); const lignes = page.locator(".plan .act:not(.nu)"), pins = page.locator(".pin.spot"); expect(await lignes.count()).toBe(await pins.count());
  await lignes.first().hover(); await expect(page.locator(".pin.spot.lit")).toHaveCount(1); await expect(page.locator(".pin.spot.lit")).toHaveAttribute("aria-label", await lignes.first().getAttribute("data-nom"));
  await page.mouse.move(5, 400); await pins.last().evaluate(e => e.click()); await expect(page.locator(".plan .act.vu")).toHaveAttribute("data-nom", await pins.last().getAttribute("aria-label")); await expect(page.locator(".plan .act.vu")).toBeInViewport();
});
