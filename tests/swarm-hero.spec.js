// Myriade, héroïne invocatrice (data/swarm.js, systems/swarm.js, render/swarm.js) : essaim de drones qui grossit
// avec les éliminations, drones qui blessent les ennemis proches, compétence Déferlante, effet ★3 Couvée.
import { expect, game, killPlayer, startGame, test, withSave } from "./fixtures.js";

const save = (stars = 1) => ({
  lastFreeChest: Date.now(),
  items: {
    blaster: { level: 1, prestige: 1, copies: 0 },
    pilot: { level: 1, prestige: 1, copies: 0 },
    swarm: { level: stars === 3 ? 30 : 1, prestige: stars, copies: 0 },
  },
  equipped: { weapon: "blaster", hero: "swarm" },
});

test("l'essaim part avec 2 drones, en gagne un toutes les 60 éliminations, plafonné", async ({ page }) => {
  await withSave(page, save());
  await page.goto("/");
  await startGame(page);
  const r = await game(page, async ({ state }) => {
    const { onSwarmKill, swarmMax } = await import("/src/systems/swarm.js");
    const start = state.player.swarm.drones.length;
    for (let i = 0; i < 60; i++) onSwarmKill();
    const after60 = state.player.swarm.drones.length;
    for (let i = 0; i < 60 * 20; i++) onSwarmKill();
    return {
      hero: state.player.hero.id,
      start,
      after60,
      max: state.player.swarm.drones.length,
      cap: swarmMax(),
    };
  });
  expect(r.hero).toBe("swarm");
  expect(r.start).toBe(2);
  expect(r.after60).toBe(3);
  expect(r.max).toBe(r.cap);
  await killPlayer(page);
});

test("les drones foncent sur un ennemi proche et le blessent (source Essaim)", async ({ page }) => {
  await withSave(page, save());
  await page.goto("/");
  await startGame(page);
  await game(page, ({ state, spawner }) => {
    state.game.spawnTimer = 1e9;
    state.world.enemies.length = 0;
    state.player.autoShoot = false;
    state.player.attackSpeed = 1e9; // l'arme ne tire plus : seuls les drones blessent
    spawner.spawnEnemy("tank", state.player.worldX + 150, state.player.worldY);
    const e = state.world.enemies[0];
    e.speed = e.baseSpeed = 0;
    e.health = e.maxHealth = 1e6;
  });
  await expect
    .poll(() => game(page, ({ state }) => state.game.stats.damage.swarm || 0), { timeout: 8000 })
    .toBeGreaterThan(0);
  await killPlayer(page);
  await expect(page.locator("#runStats")).toContainText("Essaim");
});

test("Déferlante : missiles à tête chercheuse et essaim en frénésie ; Couvée : 2 drones de plus", async ({
  page,
}) => {
  await withSave(page, save(3));
  await page.goto("/");
  await startGame(page);
  const r = await game(page, async ({ state }) => {
    const skills = await import("/src/systems/skills.js");
    const drones = state.player.swarm.drones.length;
    state.player.ultCharge = 100;
    state.player.isUltReady = true;
    const before = state.world.projectiles.length;
    skills.activateSkill();
    const missiles = state.world.projectiles.slice(before);
    return {
      drones,
      perk: !!state.player.perks.swarm,
      missiles: missiles.length,
      homing: missiles.every((p) => p.homing > 0 && p.explosion > 0),
      frenzy: state.player.swarm.frenzy,
      name: skills.heroSkill().name,
    };
  });
  expect(r.perk).toBe(true);
  expect(r.drones).toBe(4);
  expect(r.missiles).toBe(10);
  expect(r.homing).toBe(true);
  expect(r.frenzy).toBeGreaterThan(0);
  expect(r.name).toBe("Déferlante");
  await page.waitForTimeout(300); // dessin de l'essaim en frénésie
  await killPlayer(page);
});
