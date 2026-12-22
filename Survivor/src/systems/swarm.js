// Essaim de la Myriade (réglages dans data/swarm.js) : héros invocateur. Ses drones tournent autour de lui et
// foncent sur l'ennemi le plus proche, en blessant ce qu'ils touchent ; un drone de plus toutes les
// `killsPerDrone` éliminations. État dans `player.swarm` (données simples : sauvegarde de partie, coop, duel).

import { game, player } from "../core/state.js";
import { SWARM } from "../data/swarm.js";
import { playSfx } from "../services/sfx.js";
import { enemyGrid, spawnProjectile, strikeEnemy } from "./combat.js";
import { addFloatingText, createParticles, createShockwave } from "./effects.js";
import { awakening } from "./mastery.js";
import { perk } from "./perks.js";

const TAU = Math.PI * 2;

/** Héros à essaim : crée ses drones de départ (appelé par applyEquipment, passif `swarm` du héros). */
export function initSwarm() {
  player.swarm = { kills: 0, frenzy: 0, angle: 0, drones: [] };
  for (let i = 0; i < SWARM.start; i++) addDrone();
}

/** Effet ★3 de la Myriade (Couvée) : drones en plus dès le départ (appelé une fois les effets ★3 connus). */
export function hatchSwarm() {
  const extra = perk("swarm")?.drones || 0;
  for (let i = 0; i < extra && player.swarm.drones.length < swarmMax(); i++) addDrone();
}

/** Drones au plus (Éveil de la Myriade : un de plus). */
export function swarmMax() {
  return SWARM.max + (awakening("swarm")?.extra || 0);
}

function addDrone() {
  const s = player.swarm;
  s.drones.push({ x: player.worldX, y: player.worldY, state: 0, tx: 0, ty: 0, cd: 20 * s.drones.length });
}

/** Élimination : l'essaim grossit toutes les `killsPerDrone` éliminations. */
export function onSwarmKill() {
  const s = player.swarm;
  if (!s) return;
  s.kills++;
  if (s.kills % SWARM.killsPerDrone === 0 && s.drones.length < swarmMax()) {
    addDrone();
    addFloatingText(player.worldX, player.worldY - 50, "+1 DRONE", player.hero?.color || "#c6ff3d", 14, 50);
  }
}

// États d'un drone : 0 = en orbite, 1 = fonce vers sa cible, 2 = revient
export function updateSwarm() {
  const s = player.swarm;
  if (!s || player.downed) return;
  s.angle = (s.angle + SWARM.spin) % TAU;
  if (s.frenzy > 0) s.frenzy--;
  const rate = s.frenzy > 0 ? SWARM.surge.frenzyRate : 1;
  const n = s.drones.length;
  for (let i = 0; i < n; i++) {
    const d = s.drones[i];
    const a = s.angle + (TAU * i) / n;
    const ox = player.worldX + Math.cos(a) * SWARM.orbit;
    const oy = player.worldY + Math.sin(a) * SWARM.orbit;
    if (d.state === 0) {
      d.x += (ox - d.x) * 0.35;
      d.y += (oy - d.y) * 0.35;
      d.cd -= rate;
      if (d.cd <= 0) launch(d);
    } else if (d.state === 1) {
      if (fly(d, d.tx, d.ty) || hit(d)) d.state = 2;
    } else if (fly(d, ox, oy)) {
      d.state = 0;
      d.cd = SWARM.cooldown;
    }
  }
}

/** Cherche l'ennemi le plus proche (grille) et y envoie le drone. */
function launch(d) {
  let best = null;
  let bestD = SWARM.range * SWARM.range;
  for (const e of enemyGrid.query(d.x, d.y, SWARM.range)) {
    if (e.dead || e.submerged) continue;
    const dd = (e.x - d.x) ** 2 + (e.y - d.y) ** 2;
    if (dd < bestD) [best, bestD] = [e, dd];
  }
  if (!best) {
    d.cd = 12; // rien à portée : il retentera bientôt
    return;
  }
  d.state = 1;
  d.tx = best.x;
  d.ty = best.y;
}

/** Avance le drone vers (x, y) ; vrai une fois arrivé. */
function fly(d, x, y) {
  const dx = x - d.x;
  const dy = y - d.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len <= SWARM.speed) {
    d.x = x;
    d.y = y;
    return true;
  }
  d.x += (dx / len) * SWARM.speed;
  d.y += (dy / len) * SWARM.speed;
  return false;
}

/** Premier ennemi touché sur le trajet : il est blessé et le drone revient. */
function hit(d) {
  for (const e of enemyGrid.query(d.x, d.y, SWARM.hitRadius)) {
    if (e.dead || e.submerged) continue;
    const reach = e.size + SWARM.hitRadius;
    if ((e.x - d.x) ** 2 + (e.y - d.y) ** 2 > reach * reach) continue;
    strikeEnemy(e, player.attack * SWARM.damage, "swarm");
    createParticles(d.x, d.y, player.hero?.color || "#c6ff3d", 3);
    return true;
  }
  return false;
}

/** Compétence « Déferlante » : nuée de drones-missiles autour du vaisseau, essaim en frénésie. */
export function swarmSurge() {
  const S = SWARM.surge;
  const aw = awakening("swarm"); // Reine de la ruche : plus de missiles, frénésie plus longue
  const color = player.hero?.color || "#c6ff3d";
  playSfx("ultimate");
  addFloatingText(player.worldX, player.worldY - 40, "DÉFERLANTE !", color, 24, 60);
  createShockwave(player.worldX, player.worldY, 140, color);
  const count = S.missiles + (aw?.missiles || 0);
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    spawnProjectile({
      x: player.worldX + Math.cos(a) * 20,
      y: player.worldY + Math.sin(a) * 20,
      vx: Math.cos(a) * S.speed,
      vy: Math.sin(a) * S.speed,
      size: 6,
      damage: player.attack * S.damage,
      color,
      homing: S.homing,
      explosion: S.explosion * player.projScale,
      life: 150,
      source: "skill",
    });
  }
  if (player.swarm) player.swarm.frenzy = Math.round(S.frenzy * (aw?.frenzy || 1));
  game.screenShake = Math.max(game.screenShake, 6);
}
