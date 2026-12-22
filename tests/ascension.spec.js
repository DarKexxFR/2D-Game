// Paliers d'Ascension (data/ascension.js, services/ascension.js) : ouverture des paliers, contraintes cumulées,
// sélecteur de l'accueil sous Cauchemar, partie lancée au palier choisi, palier suivant ouvert à la vague 20.
import { expect, game, killPlayer, startGame, test, withSave } from "./fixtures.js";

// runs: 0 : pas de fenêtre de série de connexion à l'arrivée
const stats = (extra) => ({ kills: 0, bosses: 0, runs: 0, bestWave: 25, bestLevel: 10, ...extra });

test("contraintes cumulées et récompenses de chaque palier", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(async () => {
    const s = await import("/src/services/ascension.js");
    const { ASCENSION } = await import("/src/data/ascension.js");
    const base = { enemyHealth: 1.6, enemyXp: 1.75, goldMult: 1.75, eliteShift: 5 };
    return {
      levels: ASCENSION.levels.length,
      a0: s.applyAscension(base, 0),
      a3: s.applyAscension(base, 3),
      a10: s.applyAscension(base, 10),
    };
  });
  expect(r.levels).toBe(10);
  expect(r.a0.enemyHealth).toBeCloseTo(1.6);
  expect(r.a3.mobCount).toBeCloseTo(1.15);
  expect(r.a3.eliteAffixes).toBe(1);
  expect(r.a3.enemyHealth).toBeCloseTo(1.6 * 1.15);
  expect(r.a3.enemyXp).toBeCloseTo(1.75 * 1.36);
  expect(r.a10.eliteAffixes).toBe(2);
  expect(r.a10.eliteShift).toBe(11);
  expect(r.a10.healMult).toBeCloseTo(0.75);
  expect(r.a10.bossHealth).toBeCloseTo(1.3);
  expect(r.a10.goldMult).toBeCloseTo(1.75 * 2.2);
});

test("le sélecteur n'apparaît qu'en Cauchemar une fois la vague 20 atteinte", async ({ page }) => {
  await withSave(page, { difficulty: "nightmare", achievementStats: stats({ nightmareWave: 12 }) });
  await page.goto("/");
  await expect(page.locator("#ascensionPicker")).toBeHidden();
  await expect(page.locator("#difficultyHint")).toBeVisible();
  await game(page, async ({ storage }) => {
    storage.account.achievementStats.nightmareWave = 20;
    storage.account.achievementStats.ascensionCleared = 2;
    const menu = await import("/src/ui/mainMenu.js");
    menu.refreshAccountUI();
  });
  await expect(page.locator("#ascensionPicker")).toBeVisible();
  await expect(page.locator("#ascensionLevel")).toHaveText("ASCENSION 0");
  await expect(page.locator("#ascensionRule")).toContainText("Palier III");
  for (let i = 0; i < 3; i++) await page.locator("#btnAscUp").click();
  await expect(page.locator("#ascensionLevel")).toContainText("ASCENSION III");
  await expect(page.locator("#ascensionRule")).toContainText("Chairs d'acier");
  await expect(page.locator("#btnAscUp")).toBeDisabled();
  await page.locator("#btnAscDown").click();
  await expect(page.locator("#ascensionLevel")).toContainText("ASCENSION II ");
  // Normal choisi : plus de sélecteur
  await page.locator('.diff-btn[data-diff="normal"]').click();
  await expect(page.locator("#ascensionPicker")).toBeHidden();
  const saved = await game(page, ({ storage }) => storage.account.ascension);
  expect(saved).toBe(2);
});

test("une partie au palier choisi : contraintes appliquées, palier suivant ouvert à la vague 20", async ({
  page,
}) => {
  await withSave(page, {
    difficulty: "nightmare",
    ascension: 2,
    achievementStats: stats({ nightmareWave: 22, ascensionCleared: 1 }),
  });
  await page.goto("/");
  await startGame(page);
  const r = await game(page, ({ state }) => ({
    ascension: state.game.ascension,
    affixes: state.game.modifier.eliteAffixes,
    mobs: state.game.modifier.mobCount,
  }));
  expect(r).toEqual({ ascension: 2, affixes: 1, mobs: 1.15 });
  await game(page, ({ state, spawner }) => {
    state.game.wave = 20;
    spawner.spawnWave();
  });
  await expect(page.locator("#ui")).toBeVisible();
  const cleared = await game(page, ({ storage }) => storage.account.achievementStats.ascensionCleared);
  expect(cleared).toBe(2);
  await killPlayer(page);
  await expect(page.locator("#gameOver")).toContainText("Ascension II");
});

test("Ascension ignorée hors survie normale en Cauchemar", async ({ page }) => {
  await withSave(page, {
    difficulty: "normal",
    ascension: 3,
    achievementStats: stats({ nightmareWave: 30, ascensionCleared: 5 }),
  });
  await page.goto("/");
  await startGame(page);
  const r = await game(page, ({ state }) => [state.game.ascension, state.game.modifier.eliteAffixes]);
  expect(r).toEqual([0, undefined]);
  await killPlayer(page);
});
