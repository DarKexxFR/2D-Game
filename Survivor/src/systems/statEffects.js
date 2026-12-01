// Effets déclaratifs sur les statistiques du joueur, partagés par le Cœur Cybernétique (data/cyberCore.js)
// et la maîtrise des héros (data/mastery.js) : damage, fireRate, xp, gold, crit (parts, 0,2 = +20 %),
// healthPct (PV max en part), defense, regen (valeurs fixes), speed (part), dashCooldown (recharge en part,
// 0,3 = 30 % plus courte), ultCharge (compétence chargée plus vite, en part). Les PV sont remis au maximum.

import { player } from "../core/state.js";

/**
 * Additionne les effets de plusieurs sources (les nombres s'additionnent, le reste est remplacé).
 * @param {Record<string, any>[]} list
 */
export function sumEffects(list) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const effects of list) {
    for (const [k, v] of Object.entries(effects || {})) {
      if (typeof v === "number") out[k] = (out[k] || 0) + v;
      else out[k] = v;
    }
  }
  return out;
}

/**
 * Applique des effets au joueur chargé.
 * @param {Record<string, any>} e
 */
export function applyStatEffects(e) {
  player.attack *= 1 + (e.damage || 0);
  player.attackSpeed /= Math.max(0.1, 1 + (e.fireRate || 0));
  player.xpBonus += e.xp || 0;
  player.goldBonus += e.gold || 0;
  player.critChance += e.crit || 0;
  player.defense += e.defense || 0;
  player.regen += e.regen || 0;
  player.maxHealth = Math.max(1, Math.round(player.maxHealth * (1 + (e.healthPct || 0))));
  player.baseSpeed *= 1 + (e.speed || 0);
  player.speed = player.baseSpeed;
  player.dashCooldown = Math.round(player.dashCooldown * (1 - (e.dashCooldown || 0)));
  if (e.ultCharge) player.maxUltCharge = Math.max(1, Math.round(player.maxUltCharge * (1 - e.ultCharge)));
  player.health = player.maxHealth;
}
