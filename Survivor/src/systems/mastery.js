// Maîtrise en partie (données data/mastery.js, progression services/mastery.js) : `applyMastery` applique au
// joueur chargé, en début de partie, les bonus de son héros (dégâts par niveau, Signature) et de son arme
// (dégâts par rang), et range le résumé dans `player.mastery` (données simples : coop, partie interrompue).
// L'éveil de la compétence est lu par systems/skills.js via `awakening`.

import { player } from "../core/state.js";
import { MASTERY_AWAKENINGS } from "../data/mastery.js";
import { masteryLoadout } from "../services/mastery.js";
import { applyStatEffects } from "./statEffects.js";

/** Applique la maîtrise du héros et de l'arme équipés (jamais en défi du jour ni en défi entre amis). */
export function applyMastery() {
  const heroId = player.hero?.id;
  if (!heroId) return;
  const m = masteryLoadout(heroId, player.weapon?.id);
  player.mastery = m;
  applyStatEffects(m.effects);
}

/**
 * Réglages de l'éveil du héros chargé s'il est actif pour cette partie, sinon null.
 * @param {string} heroId
 */
export function awakening(heroId) {
  const m = player.mastery;
  return m?.awaken && m.hero === heroId ? MASTERY_AWAKENINGS[heroId] || null : null;
}
