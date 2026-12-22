// Paliers d'Ascension (data/ascension.js) : palier choisi à l'accueil (`account.ascension`), paliers ouverts
// selon la statistique `ascensionCleared` (plus haut palier où la vague ASCENSION.clearWave a été atteinte) et
// `nightmareWave` pour le premier. Le modificateur d'un palier s'ajoute à celui de Cauchemar.

import { ASCENSION } from "../data/ascension.js";
import { getStat, recordBest } from "./achievements.js";
import { account, saveAccount } from "./storage.js";

export const MAX_ASCENSION = ASCENSION.levels.length;

/** Plus haut palier jouable (0 = aucun : Cauchemar pas encore poussé jusqu'à la vague demandée). */
export function unlockedAscension() {
  if (getStat("nightmareWave") < ASCENSION.clearWave) return 0;
  return Math.min(MAX_ASCENSION, 1 + (getStat("ascensionCleared") || 0));
}

/** Palier choisi (ramené au plus haut palier ouvert). */
export function selectedAscension() {
  const n = Math.floor(Number(account.ascension) || 0);
  return Math.max(0, Math.min(n, unlockedAscension()));
}

/** Change le palier choisi ; renvoie le palier retenu. */
export function setAscension(n) {
  account.ascension = Math.max(0, Math.min(Math.floor(n), unlockedAscension()));
  saveAccount();
  return account.ascension;
}

/** Ajoute à `mod` (modificateur de Cauchemar, copié) les contraintes des paliers 1 à `level` et les récompenses. */
export function applyAscension(mod, level) {
  const out = { ...mod };
  for (const step of ASCENSION.levels.slice(0, level)) {
    for (const [key, value] of Object.entries(step.mod)) {
      out[key] = ASCENSION.additive.includes(key) ? (out[key] || 0) + value : (out[key] ?? 1) * value;
    }
  }
  const reward = 1 + level * ASCENSION.rewardPerLevel;
  out.enemyXp = (out.enemyXp ?? 1) * reward;
  out.goldMult = (out.goldMult ?? 1) * reward;
  return out;
}

/** Vague atteinte pendant une partie en Ascension : ouvre le palier suivant à la vague demandée. */
export function recordAscensionWave(level, wave) {
  if (level > 0 && wave >= ASCENSION.clearWave) recordBest("ascensionCleared", level);
}

/** Contraintes cumulées d'un palier (liste affichée sous le sélecteur). */
export function ascensionRules(level) {
  return ASCENSION.levels.slice(0, level);
}
