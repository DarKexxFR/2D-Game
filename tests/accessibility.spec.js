// Accessibilité (services/accessibility.js, Options > Accessibilité) : moins de flashs, secousses réglables,
// filtre daltonien sur le canvas du jeu, contour des tirs ennemis ; réglages retenus après rechargement.
import { expect, game, killPlayer, startGame, test } from "./fixtures.js";

test("les réglages d'accessibilité s'appliquent et restent après rechargement", async ({ page }) => {
  await page.goto("/");
  await page.locator("#btnOptions").click();
  await page.locator("#optReduceFlashes").click();
  await expect(page.locator("#optReduceFlashes")).toHaveText("ACTIVÉ");
  await page.locator("#optShotOutline").click();
  await page.locator('#optColorblind [data-cb="deuteranopia"]').click();
  await page.locator("#optShake").fill("30");
  await expect(page.locator("#optShakeValue")).toHaveText("30%");
  await expect(page.locator("body")).toHaveClass(/cb-deuteranopia/);
  const filter = await page.locator("#gameCanvas").evaluate((c) => getComputedStyle(c).filter);
  expect(filter).toContain("cb-deuteranopia");

  await page.reload();
  await expect(page.locator("body")).toHaveClass(/cb-deuteranopia/);
  const r = await page.evaluate(async () => {
    const a = await import("/src/services/accessibility.js");
    return {
      shake: a.shakeScale(),
      flash: a.flashScale(),
      reduce: a.reduceFlashes(),
      outline: a.outlineEnemyShots(),
    };
  });
  expect(r).toEqual({ shake: 0.3, flash: 0.2, reduce: true, outline: true });

  // En partie : tirs ennemis cerclés dessinés sans erreur
  await startGame(page);
  await game(page, async ({ state }) => {
    const { fireEnemyProjectile } = await import("/src/systems/bosses/kit.js");
    fireEnemyProjectile(state.player.worldX + 200, state.player.worldY, Math.PI, 0.5, {
      size: 6,
      damage: 0,
      color: "#ff0000",
    });
  });
  await page.waitForTimeout(200);
  await killPlayer(page);

  await page.evaluate(async () => {
    const { updateSettings } = await import("/src/services/settings.js");
    updateSettings({ colorblind: "off" });
  });
  await expect(page.locator("body")).not.toHaveClass(/cb-/);
});
