// Affixes des élites (data/eliteAffixes.js, systems/eliteAffixes.js, render/eliteAffixes.js) : nombre selon la
// vague et l'Ascension, bouclier, soin, explosion à la mort, aura de givre, renforts, couronne de tirs, téléportation.
import { expect, game, killPlayer, startGame, test } from "./fixtures.js";

/** Vide la carte, coupe les apparitions et fait apparaître un élite avec les affixes donnés. */
async function spawnElite(page, affixes, wave = 25) {
  return game(
    page,
    async ({ state, spawner }, { affixes, wave }) => {
      const sys = await import("/src/systems/eliteAffixes.js");
      state.game.spawnTimer = 1e9;
      state.world.enemies.length = 0;
      state.game.wave = wave;
      spawner.spawnEnemy("tank", null, null, true);
      const e = state.world.enemies[state.world.enemies.length - 1];
      e.speed = e.baseSpeed = 0; // reste là où il est
      e.x = state.player.worldX + 200;
      e.y = state.player.worldY;
      e.maxShield = e.shield = 0;
      sys.applyAffixes(e, affixes);
      return { id: e.id, health: e.maxHealth };
    },
    { affixes, wave },
  );
}

test("nombre d'affixes selon la vague, affixes tirés sans doublon, récompenses", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(async () => {
    const sys = await import("/src/systems/eliteAffixes.js");
    const { ELITE_AFFIXES } = await import("/src/data/eliteAffixes.js");
    const rolls = Array.from({ length: 50 }, () => sys.rollAffixes(40, 3));
    return {
      counts: [8, 19, 20, 31, 32].map((w) => sys.affixCount(w)),
      ascension: sys.affixCount(8, 2),
      capped: sys.affixCount(40, 9),
      early: sys.availableAffixes(8),
      all: Object.keys(ELITE_AFFIXES).length,
      late: sys.availableAffixes(40).length,
      unique: rolls.every((r) => new Set(r).size === r.length && r.length === 3),
      valid: Object.values(ELITE_AFFIXES).every((a) => a.name && a.desc && /^#[0-9a-f]{6}$/i.test(a.color)),
    };
  });
  expect(r.counts).toEqual([1, 1, 2, 2, 3]);
  expect(r.ascension).toBe(3);
  expect(r.capped).toBe(4);
  expect(r.early).toEqual(["swift", "regen", "shielded", "explosive"]);
  expect(r.late).toBe(r.all);
  expect(r.unique).toBe(true);
  expect(r.valid).toBe(true);
});

test("Blindé : le bouclier absorbe avant les PV puis se recharge ; Régénérant se soigne", async ({
  page,
}) => {
  await page.goto("/");
  await startGame(page);
  await spawnElite(page, ["shielded", "regen"]);
  const r = await game(page, ({ state, combat }) => {
    const e = state.world.enemies[0];
    const shield = e.shield;
    combat.damageEnemy(e, shield / 2);
    const afterHalf = { shield: e.shield, health: e.health };
    combat.damageEnemy(e, shield); // vide le bouclier et entame les PV
    return { shield, max: e.maxHealth, afterHalf, after: { shield: e.shield, health: e.health } };
  });
  expect(r.shield).toBeCloseTo(r.max * 0.5);
  expect(r.afterHalf.health).toBeCloseTo(r.max);
  expect(r.afterHalf.shield).toBeCloseTo(r.shield / 2);
  expect(r.after.shield).toBe(0);
  expect(r.after.health).toBeCloseTo(r.max - r.shield / 2);
  // Sans coup reçu pendant quelques secondes : bouclier rechargé et PV regagnés
  await game(page, ({ state }) => {
    state.world.enemies[0].hitTime = state.game.time - 10_000;
  });
  await expect
    .poll(() =>
      game(page, ({ state }) => {
        const e = state.world.enemies[0];
        return e.shield > 0 && e.health > e.maxHealth - e.maxShield / 2;
      }),
    )
    .toBe(true);
  await killPlayer(page);
});

test("Explosif : une zone annoncée à sa mort ; Mortier : couronne de tirs", async ({ page }) => {
  await page.goto("/");
  await startGame(page);
  await spawnElite(page, ["explosive", "mortar"]);
  const shots = await game(page, ({ state }) => {
    const e = state.world.enemies[0];
    e.mortarTimer = 1;
    return new Promise((done) => setTimeout(() => done(state.world.enemyProjectiles.length), 300));
  });
  expect(shots).toBeGreaterThanOrEqual(8);
  const zone = await game(page, ({ state, combat }) => {
    const e = state.world.enemies[0];
    combat.killEnemy(e);
    const h = state.world.hazards.find((z) => z.kind === "circle");
    return h && { x: h.x, y: h.y, delay: h.delay, ex: e.x };
  });
  expect(zone).toBeTruthy();
  expect(zone.x).toBeCloseTo(zone.ex);
  expect(zone.delay).toBeGreaterThan(0);
  await killPlayer(page);
});

test("Givrant ralentit le joueur proche ; Invocateur appelle des renforts sans or", async ({ page }) => {
  await page.goto("/");
  await startGame(page);
  const { id } = await spawnElite(page, ["frost", "summoner"]);
  await game(page, ({ state }) => {
    const e = state.world.enemies[0];
    e.x = state.player.worldX + 60;
    e.summonTimer = 1;
  });
  await expect.poll(() => game(page, ({ state }) => state.player.buffs.slow)).toBeGreaterThan(0);
  const minions = await game(
    page,
    ({ state }, id) => state.world.enemies.filter((o) => o.summonedBy === id).map((o) => o.gold),
    id,
  );
  expect(minions.length).toBe(2);
  expect(minions.every((g) => g === 0)).toBe(true);
  await killPlayer(page);
});

test("Instable : annonce puis se téléporte près du joueur", async ({ page }) => {
  await page.goto("/");
  await startGame(page);
  await spawnElite(page, ["unstable"]);
  await game(page, ({ state }) => {
    const e = state.world.enemies[0];
    e.x = state.player.worldX + 600;
    e.affixBlinkTimer = 1;
  });
  await expect
    .poll(() =>
      game(page, ({ state }) => {
        const e = state.world.enemies[0];
        return Math.hypot(e.x - state.player.worldX, e.y - state.player.worldY) < 300;
      }),
    )
    .toBe(true);
  await killPlayer(page);
});

test("un élite à affixes se dessine (noms près du joueur) sans erreur", async ({ page }) => {
  await page.goto("/");
  await startGame(page);
  await spawnElite(page, ["shielded", "frost", "unstable"]);
  await game(page, ({ state }) => {
    state.world.enemies[0].x = state.player.worldX + 120;
    state.world.enemies[0].shield = 10;
    state.world.enemies[0].maxShield = 20;
  });
  await page.waitForTimeout(300);
  await killPlayer(page);
});
