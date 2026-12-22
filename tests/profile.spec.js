// Profil du joueur (ui/profileMenu.js, #modal=profil) : ouvert en touchant le niveau de l'accueil, records,
// carrière (temps de jeu cumulé), collection et favoris.
import { expect, game, killPlayer, startGame, test, withSave } from "./fixtures.js";

test("le niveau de l'accueil ouvre le profil, avec records, collection et favoris", async ({ page }) => {
  await withSave(page, {
    level: 12,
    achievementStats: {
      kills: 4321,
      bosses: 7,
      runs: 0,
      bestWave: 23,
      bestLevel: 31,
      playSeconds: 3 * 3600 + 720,
    },
    bestiary: { normal: 900, fast: 40 },
    mastery: { heroes: { titan: { xp: 2500, trials: [], awaken: true } }, weapons: {} },
  });
  await page.goto("/");
  await page.locator("#btnProfile").click();
  await expect(page.locator("#profileMenu")).toBeVisible();
  await expect(page).toHaveURL(/#modal=profil$/);
  await expect(page.locator("#profileLevel")).toHaveText("12");
  await expect(page.locator("#profileRecords")).toContainText("23");
  await expect(page.locator("#profileCareer")).toContainText("4 321");
  await expect(page.locator("#profileCareer")).toContainText("3 h 12 min");
  await expect(page.locator("#profileCollection")).toContainText("Bestiaire");
  await expect(page.locator("#profileCollection")).toContainText(/2 \/ \d+/);
  await expect(page.locator("#profileFavorites")).toContainText("Titan");
  await expect(page.locator("#profileFavorites")).toContainText("Drone-insecte");
  await page.locator("#btnProfileBack").click();
  await expect(page.locator("#mainMenu")).toBeVisible();
});

test("une partie terminée ajoute son temps de jeu au profil", async ({ page }) => {
  await page.goto("/");
  await startGame(page);
  await game(page, ({ state }) => {
    state.game.time = 125_000;
  });
  await killPlayer(page);
  const seconds = await game(page, ({ storage }) => storage.account.achievementStats.playSeconds);
  expect(seconds).toBe(125);
});
