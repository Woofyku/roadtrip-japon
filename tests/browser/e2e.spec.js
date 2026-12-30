// Bout en bout : ce que fait vraiment la personne qui prépare son voyage.
const { test, expect } = require("../helpers/page.js");
test("lire une journée complète", async ({ app, page }) => {
  await app.open(); await app.day(6); await expect(page.locator(".way li")).toHaveText([/Matsumoto/, /Shin-Hotaka.*67.km/]); await expect(page.locator(".act")).toHaveCount(3); await expect(page.locator(".night")).toContainText("Okuhida");
  await expect(page.getByRole("link", { name: "Google Maps" })).toHaveAttribute("href", /google\.com\/maps\/dir.*origin=36\.237,137\.9695&destination=36\.284,137\.575$/);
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
  await page.getByRole("button", { name: "Avancer Kanazawa" }).click(); await expect.poll(async () => (await app.doc(7)).stops).toEqual(["kanazawa", "takayama"]); await page.getByRole("button", { name: "Terminé" }).click(); await expect(page.locator(".way li")).toHaveCount(3);
});
test("poser une étape à soi sur la carte", async ({ app, page }) => {
  await app.open(); await app.edit(7); await page.locator("#f-stop").fill("Café Momo"); await page.locator(".sug button", { hasText: "Placer" }).click(); await expect(page.locator("#pick")).toContainText("Café Momo"); await app.still(); await page.mouse.click(800, 380);
  await expect.poll(async () => Object.entries(await app.docs()).find(([k]) => k.startsWith("places/"))?.[1].name).toBe("Café Momo"); await expect(page.locator(".chips li").last()).toContainText("Café Momo");
});
test("déplacer, insérer et supprimer un jour", async ({ app, page }) => {
  await app.open(); await app.edit(5); await page.getByRole("button", { name: "Reculer ce jour" }).click(); await expect(page.locator("#day .back")).toBeVisible(); await page.getByRole("button", { name: "Jour après" }).click(); await expect(page.locator("#f-title")).toHaveValue("Journée libre");
  await page.getByRole("button", { name: "Supprimer ce jour" }).click(); await expect(page.locator(".row")).toHaveCount(13); await expect(app.row(6)).toContainText("La grande route de crête");
});
test("changer la date et repartir d'un modèle, puis annuler", async ({ app, page }) => {
  await app.open(); await page.locator("#more").click(); await page.locator("#start").fill("2027-10-02"); await expect(app.row(1)).toContainText("2 oct."); await page.locator("#mod").click(); await page.locator(".opt").nth(1).click(); await expect(page.locator(".row")).toHaveCount(18);
  await page.locator("#toast button").click(); await expect(page.locator(".row")).toHaveCount(13);
});
test("passer d'un jour à l'autre fait voyager la caméra", async ({ app, page }) => {
  await app.open(); await app.day(8); const a = await app.view(); await page.getByRole("button", { name: "Jour suivant" }).click(); await expect(page.locator("#day h2")).toHaveText("Le lac Biwa, puis Kyoto"); expect((await app.view()).moving).toBe(true); await app.still(); const b = await app.view(); expect(b.lon).toBeLessThan(a.lon - .3); expect(Math.abs(b.az)).toBeLessThan(.01);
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
test("rouler : la caméra suit et annonce la prochaine étape", async ({ app, page }) => {
  await app.open(); await app.day(5); await page.locator("#speed").click(); await page.locator("#ride").click(); await expect(page.locator("#where b")).toHaveText(/dans \d+ km/, { timeout: 12000 }); const v = await app.view(); expect(v.riding).toBe(true); expect(v.dist).toBeLessThan(7);
  await page.locator("#prof").click({ position: { x: 5, y: 20 } }); expect((await app.view()).riding).toBe(false); await page.locator("#prof").focus(); await page.keyboard.press("End"); await expect(page.locator("#where b")).toHaveText("Arrivée à Matsumoto");
});
test("une idée s'ajoute au bon jour", async ({ app, page }) => {
  await app.open(); await page.locator("#ideas").click(); await page.locator(".pin.idea[aria-label='Kamakura']").dispatchEvent("click"); await expect(page.locator("#pick button.btn")).toHaveText("Ajouter au jour 3"); await page.locator("#pick button.btn").click(); await expect.poll(async () => (await app.doc(3)).stops).toEqual(["enoshima", "kamakura", "hakone"]);
});
test("replier le panneau agrandit la carte", async ({ app, page }) => { await app.open(); await page.locator("#fold").click(); await expect(page.locator("#panel")).toBeHidden(); await page.locator("#open").click(); await expect(page.locator(".row").first()).toBeVisible(); });
test("première visite : base vide, choix d'un modèle", async ({ app, page }) => { await app.open({ seed: {} }); await expect(page.locator(".opt")).toHaveCount(2); expect(Object.keys(await app.docs())).toHaveLength(0); await page.locator(".opt").first().click(); await expect(page.locator(".row")).toHaveCount(13); });
test("sans base partagée : gardé dans le navigateur", async ({ app, page }) => { await app.open({ local: true }); await page.locator(".opt").first().click(); await app.row(1).click(); await page.getByRole("button", { name: "Modifier" }).click(); await page.locator("#f-title").fill("Hors ligne"); await page.waitForTimeout(800); await page.reload(); await expect(app.row(1)).toContainText("Hors ligne"); });
test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  test("le volet se tire et le programme reste accessible", async ({ app, page }) => {
    await app.open(); const h = () => page.locator("#panel").evaluate(e => e.offsetHeight), a = await h(); await page.locator("#grip").tap(); await expect.poll(h).toBeGreaterThan(a + 200); await page.locator("#grip").tap(); await expect.poll(h).toBe(a); await app.row(3).tap(); await expect(page.locator("#day h2")).toHaveText("Sortir par l'océan"); await app.still();
    const dock = await page.locator("#dock").boundingBox(), panel = await page.locator("#panel").boundingBox(), s = await page.evaluate(() => ROADTRIP.map.screen(35.2015, 139.032)); expect(dock.y + dock.height).toBeLessThanOrEqual(panel.y); expect(s[1]).toBeLessThan(dock.y);
  });
});
