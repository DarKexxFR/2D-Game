// Maîtrise des héros et des armes (data/mastery.js, services/mastery.js, systems/mastery.js, ui/masteryMenu.js) :
// XP de maîtrise en fin de partie, niveaux et rangs (or), épreuves, bonus en partie (dégâts, Signature),
// Éveil des compétences, écran Maîtrise, traînée exclusive Lauriers.
import { expect, game, killPlayer, startGame, test, withSave } from "./fixtures.js";

const XP = { 3: 1800, 6: 6000, 10: 17000 }; // XP cumulée des niveaux de héros utiles aux tests

test("chaque héros a sa Signature, son Éveil et trois épreuves valides", async ({ page }) => {
  await page.goto("/");
  const report = await page.evaluate(async () => {
    const { HEROES } = await import("/src/data/items.js");
    const m = await import("/src/data/mastery.js");
    const ids = Object.keys(HEROES);
    const trialIds = m.ALL_TRIALS.map((t) => t.id);
    return {
      missing: ids.filter(
        (id) =>
          !m.MASTERY_SIGNATURES[id]?.desc ||
          !m.MASTERY_AWAKENINGS[id]?.desc ||
          (m.MASTERY_TRIALS[id] || []).length !== 3,
      ),
      badKinds: m.ALL_TRIALS.filter((t) => !m.TRIAL_KINDS[t.kind] || !(t.xp > 0)).map((t) => t.id),
      duplicates: trialIds.length - new Set(trialIds).size,
      sorted: m.MASTERY.hero.levels.every((v, i, a) => i === 0 || v > a[i - 1]),
    };
  });
  expect(report.missing).toEqual([]);
  expect(report.badKinds).toEqual([]);
  expect(report.duplicates).toBe(0);
  expect(report.sorted).toBe(true);
});

test("fin de partie : XP au héros et à l'arme, niveau payé en or, épreuve réussie une fois", async ({
  page,
}) => {
  await withSave(page, { level: 5, gold: 0 });
  await page.goto("/");
  await startGame(page);
  await game(page, ({ state }) => {
    state.game.wave = 15; // épreuve du Pilote : atteindre la vague 15
    state.game.kills = 300;
  });
  await killPlayer(page);
  await expect(page.locator("#runMastery")).toContainText("Maîtrise Pilote");
  await expect(page.locator("#runMastery")).toContainText("Épreuve réussie : Atteindre la vague 15");
  const acc = await game(page, async ({ storage }) => {
    const m = await import("/src/services/mastery.js");
    return {
      hero: storage.account.mastery.heroes.pilot,
      weapon: storage.account.mastery.weapons.blaster,
      level: m.heroLevel("pilot"),
      expected: m.runMasteryXp({ wave: 15, bosses: 0, kills: 300 }),
    };
  });
  expect(acc.hero.trials).toEqual(["pilot_w15"]);
  expect(acc.hero.xp).toBe(acc.expected + 600);
  expect(acc.weapon.xp).toBe(acc.expected); // les épreuves ne comptent que pour le héros
  expect(acc.level).toBeGreaterThanOrEqual(2);
  await expect(page.locator("#runMastery")).toContainText(`NIVEAU ${acc.level}`);
  await expect(page.locator("#runMastery")).toContainText("or de maîtrise");

  // Rejouée : l'épreuve déjà réussie ne rapporte plus rien
  const again = await game(page, async () => {
    const m = await import("/src/services/mastery.js");
    return m.addRunMastery({
      hero: "pilot",
      weapon: "blaster",
      mode: "normal",
      difficulty: "normal",
      wave: 15,
      bosses: 0,
      kills: 0,
      skills: 0,
      level: 1,
    });
  });
  expect(again.trials).toEqual([]);
});

test("ni épreuve en Facile, ni XP en duel", async ({ page }) => {
  await page.goto("/");
  const r = await game(page, async ({ storage }) => {
    const m = await import("/src/services/mastery.js");
    const run = { hero: "pilot", weapon: "blaster", wave: 20, bosses: 3, kills: 2000, skills: 0, level: 1 };
    const easy = m.addRunMastery({ ...run, mode: "normal", difficulty: "easy" });
    const duel = m.addRunMastery({ ...run, mode: "duel", difficulty: "normal" });
    return { easy, duel, trials: storage.account.mastery.heroes.pilot.trials };
  });
  expect(r.easy.xp).toBeGreaterThan(0);
  expect(r.easy.trials).toEqual([]);
  expect(r.trials).toEqual([]);
  expect(r.duel).toBeNull();
});

test("en partie : dégâts par niveau et par rang, Signature ; rien en défi du jour", async ({ page }) => {
  await withSave(page, {
    level: 10,
    mastery: {
      heroes: { pilot: { xp: XP[6], trials: [], awaken: true } },
      weapons: { blaster: { xp: 3500 } },
    },
  });
  await page.goto("/");
  const plain = await game(page, async ({ state }) => {
    const { applyEquipment } = await import("/src/systems/equipment.js");
    state.resetPlayer(10);
    applyEquipment();
    return { attack: state.player.attack, speed: state.player.baseSpeed };
  });
  await startGame(page);
  const p = await game(page, ({ state }) => ({
    mastery: state.player.mastery,
    attack: state.player.attack,
    speed: state.player.baseSpeed,
  }));
  expect(p.mastery).toMatchObject({ hero: "pilot", level: 6, awaken: true, weapon: "blaster", rank: 2 });
  // Polyvalence +8 % + 6 niveaux × 1 % + 2 rangs × 2 %
  expect(p.attack).toBeCloseTo(plain.attack * 1.18);
  expect(p.speed).toBeCloseTo(plain.speed * 1.05);
  await killPlayer(page);

  await page.locator("#btnGameOverMenu").click();
  await page.locator("#btnDaily").click();
  await page.locator("#btnDailyPlay").click();
  await expect(page.locator("#ui")).toBeVisible();
  expect(await game(page, ({ state }) => state.player.mastery)).toBeNull();
});

test("Éveil : Onde jumelle du Pilote, Bordée du Pirate ; désactivable dans l'écran Maîtrise", async ({
  page,
}) => {
  await withSave(page, {
    level: 10,
    items: { pirate: { level: 1, prestige: 1, copies: 0 } },
    mastery: {
      heroes: {
        pilot: { xp: XP[6], trials: [], awaken: true },
        pirate: { xp: XP[6], trials: [], awaken: true },
      },
      weapons: {},
    },
  });
  await page.goto("/");
  await startGame(page);
  const fire = () =>
    game(page, async ({ state }) => {
      const { activateSkill } = await import("/src/systems/skills.js");
      state.world.projectiles.length = 0;
      state.player.isUltReady = true;
      activateSkill();
      return {
        echo: state.player.masteryEcho,
        cannons: state.world.projectiles.filter((b) => b.type === "cannon").length,
        uses: state.player.skillUses,
      };
    });
  const pilot = await fire();
  expect(pilot.echo).toBe(30);
  expect(pilot.uses).toBe(1);
  // La seconde onde part toute seule au bout du compte à rebours
  await expect.poll(() => game(page, ({ state }) => state.player.masteryEcho)).toBe(0);
  await killPlayer(page);

  // Pirate : trois boulets ; Éveil coupé dans l'écran Maîtrise = un seul
  await game(page, ({ storage, inventory }) => {
    inventory.equip("pirate");
    storage.saveAccount();
  });
  await page.locator("#btnGameOverMenu").click();
  await startGame(page);
  expect((await fire()).cannons).toBe(3);
  await killPlayer(page);
  await page.locator("#btnGameOverMenu").click();
  await page.locator("#btnMastery").click();
  await expect(page).toHaveURL(/#modal=maitrise/);
  await page.locator('[data-awaken="pirate"]').click();
  await expect(page.locator('[data-awaken="pirate"]')).toHaveText("ACTIVER L'ÉVEIL");
  await page.locator("#btnMasteryBack").click();
  await startGame(page);
  expect((await fire()).cannons).toBe(1);
});

test("écran Maîtrise : héros, détail, épreuves, armes ; accueil", async ({ page }) => {
  await withSave(page, {
    mastery: {
      heroes: { pilot: { xp: XP[3] + 10, trials: ["pilot_w15"], awaken: true } },
      weapons: { blaster: { xp: 1300 } },
    },
  });
  await page.goto("/");
  await expect(page.locator("#homeHeroMastery")).toHaveText("MAÎTRISE 3 · INITIÉ");
  await page.locator("#btnMastery").click();
  const heroCount = await page.evaluate(
    async () => Object.keys((await import("/src/data/items.js")).HEROES).length,
  );
  await expect(page.locator(".mastery-hero")).toHaveCount(heroCount);
  await expect(page.locator(".mastery-hero.selected")).toHaveAttribute("data-hero", "pilot");
  await expect(page.locator(".mastery-detail")).toContainText("POLYVALENCE".toLowerCase(), {
    ignoreCase: true,
  });
  await expect(page.locator(".mastery-step.reached")).toHaveCount(1); // Signature seulement
  await expect(page.locator('[data-trial="pilot_w15"]')).toHaveClass(/done/);
  await expect(page.locator("[data-awaken]")).toHaveCount(0); // Éveil pas encore débloqué
  await page.locator('.mastery-hero[data-hero="titan"]').click();
  await expect(page.locator(".mastery-detail")).toContainText("TITAN · NOVICE");
  await page.locator("#masteryTabWeapons").click();
  await expect(page.locator(".mastery-weapon")).toHaveCount(11);
  await expect(page.locator('.mastery-weapon[data-weapon="blaster"] .mastery-stars .on')).toHaveCount(1);
  await page.locator("#btnMasteryBack").click();
  await expect(page.locator("#mainMenu")).toBeVisible();
});

test("niveau 10 : traînée exclusive Lauriers (jamais en vente), succès de maîtrise", async ({ page }) => {
  await withSave(page, {
    mastery: { heroes: { pilot: { xp: XP[10] - 10, trials: [], awaken: true } }, weapons: {} },
  });
  await page.goto("/");
  const r = await game(page, async ({ storage }) => {
    const m = await import("/src/services/mastery.js");
    const skins = await import("/src/services/skins.js");
    const notForSale = !skins.buySkin("trail", "laurels");
    const res = m.addRunMastery({
      hero: "pilot",
      weapon: "blaster",
      mode: "normal",
      difficulty: "normal",
      wave: 5,
      bosses: 0,
      kills: 0,
      skills: 0,
      level: 1,
    });
    return {
      notForSale,
      res,
      owned: storage.account.skinsOwned,
      achievements: storage.account.achievements.filter((a) => a.startsWith("mastery")),
    };
  });
  expect(r.notForSale).toBe(true);
  expect(r.res.after).toBe(10);
  expect(r.res.masterTrail).toBe(true);
  expect(r.owned).toContain("trail:laurels");
  expect(r.achievements).toEqual(
    expect.arrayContaining(["mastery_signature", "mastery_awakening", "mastery_master"]),
  );
});

test("sauvegarde modifiée : héros, armes et épreuves inconnus ignorés", async ({ page }) => {
  await withSave(page, {
    mastery: {
      heroes: { pilot: { xp: -50, trials: ["pilot_w15", "pilot_w15", "faux"] }, inconnu: { xp: 9 } },
      weapons: { blaster: { xp: "120" }, laser: { xp: 5 } },
    },
  });
  await page.goto("/");
  const m = await game(page, ({ storage }) => storage.account.mastery);
  expect(m).toEqual({
    heroes: { pilot: { xp: 0, trials: ["pilot_w15"], awaken: true } },
    weapons: { blaster: { xp: 120 } },
  });
});
