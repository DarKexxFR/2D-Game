// Maîtrise des héros et des armes (réglages et contenu dans data/mastery.js). L'état vit dans
// `account.mastery`, donc il suit le compte en ligne :
//   { heroes: { [id]: { xp, trials: string[], awaken: boolean } }, weapons: { [id]: { xp } } }
// Chaque partie terminée (sauf duel) rapporte de l'XP au héros joué et à l'arme équipée ; l'or des
// niveaux est versé d'office et annoncé sur l'écran de fin (`addRunMastery`).

import { DIFFICULTIES } from "../config.js";
import { emit } from "../core/events.js";
import { HEROES, WEAPONS } from "../data/items.js";
import {
  MASTERY,
  MASTERY_AWAKENINGS,
  MASTERY_SIGNATURES,
  MASTERY_TRIALS,
  sanitizeMastery,
} from "../data/mastery.js";
import { recordBest } from "./achievements.js";
import { grantSkin } from "./skins.js";
import { account, saveAccount } from "./storage.js";

/** @typedef {import("../data/mastery.js").MasteryState} MasteryState */

const HERO_LEVELS = MASTERY.hero.levels;
const WEAPON_RANKS = MASTERY.weapon.ranks;
export const MAX_HERO_LEVEL = HERO_LEVELS.length - 1;
export const MAX_WEAPON_RANK = WEAPON_RANKS.length - 1;

/** @returns {MasteryState} */
function state() {
  if (!account.mastery?.heroes || !account.mastery?.weapons) account.mastery = sanitizeMastery(null);
  return account.mastery;
}

function heroState(id) {
  const s = state();
  return (s.heroes[id] ??= { xp: 0, trials: [], awaken: true });
}

const levelFor = (table, xp) => {
  let level = 0;
  while (level + 1 < table.length && xp >= table[level + 1]) level++;
  return level;
};

/** Progression dans une table de seuils : { level, xp, into, need, maxed }. */
function progress(table, xp) {
  const level = levelFor(table, xp);
  const maxed = level >= table.length - 1;
  return {
    level,
    xp,
    maxed,
    into: maxed ? 0 : xp - table[level],
    need: maxed ? 0 : table[level + 1] - table[level],
  };
}

export const heroLevel = (id) => levelFor(HERO_LEVELS, state().heroes[id]?.xp || 0);
export const weaponRank = (id) => levelFor(WEAPON_RANKS, state().weapons[id]?.xp || 0);
export const heroProgress = (id) => progress(HERO_LEVELS, state().heroes[id]?.xp || 0);
export const weaponProgress = (id) => progress(WEAPON_RANKS, state().weapons[id]?.xp || 0);

/** Épreuves réussies d'un héros. */
export const trialsDone = (id) => state().heroes[id]?.trials || [];

const hasSignature = (id) => heroLevel(id) >= MASTERY.hero.milestones.signature;
const hasAwakening = (id) => heroLevel(id) >= MASTERY.hero.milestones.awakening;

/** Éveil débloqué et choisi pour ce héros. */
export function awakeningOn(id) {
  return hasAwakening(id) && state().heroes[id]?.awaken !== false;
}

/** Active ou coupe l'éveil d'un héros (seulement s'il est débloqué). */
export function setAwakening(id, on) {
  if (!hasAwakening(id)) return false;
  heroState(id).awaken = !!on;
  saveAccount();
  return true;
}

/**
 * Bonus de maîtrise d'une partie pour un héros et une arme (données simples, rangées dans `player.mastery`).
 * @returns {{ hero: string, level: number, awaken: boolean, weapon: string, rank: number, effects: Record<string, number> }}
 */
export function masteryLoadout(heroId, weaponId) {
  const level = heroLevel(heroId);
  const rank = weaponId ? weaponRank(weaponId) : 0;
  const effects = { ...(hasSignature(heroId) ? MASTERY_SIGNATURES[heroId]?.effects : null) };
  const bonus = level * MASTERY.hero.damagePerLevel + rank * MASTERY.weapon.damagePerRank;
  if (bonus > 0) effects.damage = (effects.damage || 0) + bonus;
  return { hero: heroId, level, awaken: awakeningOn(heroId), weapon: weaponId || "", rank, effects };
}

// --- XP D'UNE PARTIE ---

/**
 * Valeur d'une partie pour un type d'épreuve (data/mastery.js TRIAL_KINDS).
 * @param {string} kind
 * @param {RunSummary} run
 */
export function trialValue(kind, run) {
  switch (kind) {
    case "wave":
      return run.wave;
    case "bosses":
      return run.bosses;
    case "kills":
      return run.kills;
    case "skills":
      return run.skills;
    case "level":
      return run.level;
    case "nightmare":
      return run.difficulty === "nightmare" ? run.wave : 0;
    default:
      return 0;
  }
}

/** XP de maîtrise d'une partie, hors épreuves. */
export function runMasteryXp({ wave, bosses, kills, difficulty = "normal", pulse = 0 }) {
  const r = MASTERY.run;
  const mult = DIFFICULTIES[difficulty]?.rewards ?? 1;
  const base = Math.min(r.max, wave * r.perWave + bosses * r.perBoss + kills * r.perKill);
  return Math.floor(base * mult + pulse * r.perPulse);
}

/**
 * @typedef {object} RunSummary
 * @property {string} hero
 * @property {string} weapon
 * @property {string} mode
 * @property {string} difficulty
 * @property {number} wave vague atteinte (0 en Boss Rush : seuls les boss comptent)
 * @property {number} bosses
 * @property {number} kills
 * @property {number} skills compétences lancées
 * @property {number} level niveau du joueur en fin de partie
 * @property {number} [pulse] profondeur de l'Endless Pulse
 */

/**
 * Ajoute l'XP de maîtrise d'une partie terminée au héros et à l'arme, valide les épreuves et verse l'or des
 * niveaux gagnés. Renvoie le bilan pour l'écran de fin, ou null si la partie ne compte pas.
 * @param {RunSummary} run
 */
export function addRunMastery(run) {
  if (MASTERY.noXpModes.includes(run.mode) || !HEROES[run.hero]) return null;
  const base = runMasteryXp(run);
  const h = heroState(run.hero);

  // Épreuves : jamais en Facile
  const trials = [];
  if (run.difficulty !== "easy") {
    for (const t of MASTERY_TRIALS[run.hero] || []) {
      if (h.trials.includes(t.id) || trialValue(t.kind, run) < t.target) continue;
      h.trials.push(t.id);
      trials.push(t);
    }
  }
  const trialXp = trials.reduce((sum, t) => sum + t.xp, 0);

  const before = heroLevel(run.hero);
  h.xp += base + trialXp;
  const after = heroLevel(run.hero);
  let gold = 0;
  for (let lvl = before + 1; lvl <= after; lvl++) gold += lvl * MASTERY.hero.goldPerLevel;

  let weapon = null;
  if (WEAPONS[run.weapon] && base > 0) {
    const w = (state().weapons[run.weapon] ??= { xp: 0 });
    const rankBefore = weaponRank(run.weapon);
    w.xp += base;
    const rankAfter = weaponRank(run.weapon);
    for (let r = rankBefore + 1; r <= rankAfter; r++) gold += r * MASTERY.weapon.goldPerRank;
    weapon = { id: run.weapon, xp: base, before: rankBefore, after: rankAfter };
  }

  const masterTrail = after >= MASTERY.hero.milestones.master && grantSkin(`trail:${MASTERY.masterTrail}`);
  account.gold += gold;
  saveAccount();
  recordMasteryStats();
  if (after > before) emit("masteryLevel", { hero: run.hero, level: after });
  return { hero: run.hero, xp: base + trialXp, before, after, trials, weapon, gold, masterTrail };
}

/** Statistiques des succès « Maîtrise » (data/achievements.js). */
export function recordMasteryStats() {
  const s = state();
  const levels = Object.keys(s.heroes).map(heroLevel);
  recordBest("bestMastery", Math.max(0, ...levels));
  recordBest("heroesSigned", levels.filter((l) => l >= MASTERY.hero.milestones.signature).length);
  recordBest(
    "masteryTrials",
    Object.values(s.heroes).reduce((n, h) => n + h.trials.length, 0),
  );
  recordBest("bestWeaponRank", Math.max(0, ...Object.keys(s.weapons).map(weaponRank)));
}

/** Résumé pour l'écran Maîtrise et l'accueil. */
export function masteryOverview() {
  return {
    heroes: Object.keys(HEROES).map((id) => ({
      id,
      ...heroProgress(id),
      trials: trialsDone(id),
      awaken: awakeningOn(id),
      signature: MASTERY_SIGNATURES[id],
      awakening: MASTERY_AWAKENINGS[id],
    })),
    weapons: Object.keys(WEAPONS).map((id) => ({ id, ...weaponProgress(id) })),
  };
}
