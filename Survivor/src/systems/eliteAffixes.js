// Affixes des élites (réglages dans data/eliteAffixes.js) : tirés à l'apparition de l'élite, ils lui donnent
// des pouvoirs en plus (vitesse, bouclier, soin, explosion à la mort, aura de givre, renforts, couronne de tirs,
// téléportation). L'état vit sur l'ennemi en données simples (copié par la sauvegarde de partie et la coop).

import { TICK_MS } from "../config.js";
import { game, player, world } from "../core/state.js";
import { ELITE_AFFIXES, ELITE_AFFIX_RULES } from "../data/eliteAffixes.js";
import { dist } from "../utils/math.js";
import { clampToZone } from "./arena.js";
import { fireEnemyProjectile } from "./bosses/kit.js";
import { addFloatingText, createParticles, createShockwave } from "./effects.js";
import { addCircle } from "./hazards.js";
import { partyHit } from "./party.js";
import { spawnEnemy } from "./spawner.js";

const A = ELITE_AFFIXES;
const TAU = Math.PI * 2;

/** Nombre d'affixes d'un élite à cette vague (`extra` : bonus de la difficulté, voir Ascension). */
export function affixCount(wave, extra = 0) {
  const base = ELITE_AFFIX_RULES.affixes.find(([from]) => wave >= from)?.[1] ?? 1;
  return Math.max(1, Math.min(ELITE_AFFIX_RULES.max, base + extra));
}

/** Affixes possibles à cette vague (ceux qui ont un `fromWave` plus haut attendent). */
export function availableAffixes(wave) {
  return Object.keys(A).filter((id) => wave >= (A[id].fromWave ?? 0));
}

/** Tire `count` affixes différents parmi ceux de la vague. */
export function rollAffixes(wave, count) {
  const pool = availableAffixes(wave);
  const picked = [];
  while (picked.length < count && pool.length) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return picked;
}

/** Donne ses affixes à un élite qui vient d'apparaître (vitesse, bouclier, récompenses). */
export function applyAffixes(e, affixes) {
  e.affixes = affixes;
  if (!affixes.length) return;
  if (affixes.includes("swift")) {
    e.speed *= A.swift.speed;
    e.baseSpeed = e.speed;
  }
  if (affixes.includes("shielded")) {
    e.maxShield = e.maxHealth * A.shielded.shield;
    e.shield = e.maxShield;
  }
  const bonus = 1 + affixes.length * ELITE_AFFIX_RULES.rewardPerAffix;
  e.xp *= bonus;
  e.gold *= bonus;
}

/** Vrai si l'ennemi porte cet affixe. */
export function hasAffix(e, id) {
  return !!e.affixes && e.affixes.includes(id);
}

/**
 * Bouclier (affixe Blindé) : absorbe les dégâts avant les PV. Renvoie les dégâts qui passent.
 * Appelé par damageEnemy (systems/combat.js).
 */
export function absorbWithShield(e, amount) {
  if (!(e.shield > 0)) return amount;
  const taken = Math.min(e.shield, amount);
  e.shield -= taken;
  if (e.shield <= 0) {
    e.shield = 0;
    createParticles(e.x, e.y, A.shielded.color, 10);
  }
  return amount - taken;
}

/** Un tick des affixes d'un élite (après son comportement propre, avant son déplacement). */
export function updateAffixes(e, distToPlayer) {
  const affixes = e.affixes;
  const idle = (game.time - (e.hitTime ?? -1e9)) / TICK_MS; // ticks sans coup reçu
  for (let i = 0; i < affixes.length; i++) {
    switch (affixes[i]) {
      case "regen":
        if (idle > A.regen.delay && e.health < e.maxHealth) {
          e.health = Math.min(e.maxHealth, e.health + (e.maxHealth * A.regen.perSecond) / 60);
          if (Math.random() < 0.05) createParticles(e.x, e.y, A.regen.color, 1);
        }
        break;
      case "shielded":
        if (idle > A.shielded.rechargeDelay && e.shield < e.maxShield) {
          e.shield = Math.min(e.maxShield, e.shield + (e.maxShield * A.shielded.rechargePerSecond) / 60);
        }
        break;
      case "frost":
        frostAura(e);
        break;
      case "summoner":
        summon(e);
        break;
      case "mortar":
        mortar(e);
        break;
      case "unstable":
        blink(e, distToPlayer);
        break;
    }
  }
}

function frostAura(e) {
  const r = A.frost.radius;
  partyHit(
    (p) => dist(p.worldX, p.worldY, e.x, e.y) < r + p.size,
    () => {
      player.buffs.slow = Math.max(player.buffs.slow, 6);
    },
  );
}

function summon(e) {
  const s = A.summoner;
  e.summonTimer = (e.summonTimer ?? s.every * (0.4 + Math.random() * 0.6)) - 1;
  if (e.summonTimer > 0) return;
  e.summonTimer = s.every;
  if (game.isBossWave) return; // pas de renforts pendant un combat de boss (arène réservée au boss)
  const alive = world.enemies.reduce((n, o) => n + (o.summonedBy === e.id && !o.dead ? 1 : 0), 0);
  const count = Math.min(s.count, s.maxMinions - alive);
  if (count <= 0) return;
  createShockwave(e.x, e.y, 60, s.color);
  for (let k = 0; k < count; k++) {
    const a = (TAU * k) / count + Math.random();
    const p = clampToZone(e.x + Math.cos(a) * (e.size + 30), e.y + Math.sin(a) * (e.size + 30), 20);
    spawnEnemy(s.minion, p.x, p.y);
    const minion = world.enemies[world.enemies.length - 1];
    if (minion) {
      minion.summonedBy = e.id;
      minion.gold = 0; // pas d'or pour les renforts (sinon un invocateur laissé en vie serait une ferme)
      minion.xp *= 0.5;
    }
  }
}

function mortar(e) {
  const m = A.mortar;
  e.mortarTimer = (e.mortarTimer ?? m.every * (0.4 + Math.random() * 0.6)) - 1;
  if (e.mortarTimer > 0) return;
  e.mortarTimer = m.every;
  const start = Math.random() * TAU;
  for (let k = 0; k < m.shots; k++) {
    fireEnemyProjectile(e.x, e.y, start + (TAU * k) / m.shots, m.speed, {
      size: 6,
      damage: e.damage * m.damage,
      color: m.color,
      from: e.type,
    });
  }
}

function blink(e, distToPlayer) {
  const u = A.unstable;
  if (e.affixBlinkTo) {
    if (--e.affixBlinkWarn % 6 === 0) createParticles(e.affixBlinkTo.x, e.affixBlinkTo.y, u.color, 2);
    if (e.affixBlinkWarn > 0) return;
    createParticles(e.x, e.y, u.color, 10);
    e.x = e.affixBlinkTo.x;
    e.y = e.affixBlinkTo.y;
    e.affixBlinkTo = null;
    createParticles(e.x, e.y, u.color, 10);
    return;
  }
  e.affixBlinkTimer = (e.affixBlinkTimer ?? u.every * Math.random()) - 1;
  if (e.affixBlinkTimer > 0 || distToPlayer < u.minDist) return;
  e.affixBlinkTimer = u.every;
  const a = Math.random() * TAU;
  e.affixBlinkTo = clampToZone(
    player.worldX + Math.cos(a) * u.landDist,
    player.worldY + Math.sin(a) * u.landDist,
    e.size,
  );
  e.affixBlinkWarn = u.warn;
}

/** Mort d'un élite : effets de ses affixes (explosion annoncée). Appelé par killEnemy. */
export function affixDeath(e) {
  if (!hasAffix(e, "explosive")) return;
  const x = A.explosive;
  addCircle(e.x, e.y, x.radius, e.damage * x.damage, { delay: x.delay, color: x.color });
  addFloatingText(e.x, e.y - e.size - 8, "EXPLOSIF !", x.color, 14, 40);
}
