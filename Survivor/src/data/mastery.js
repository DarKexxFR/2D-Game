// Maîtrise des héros et des armes : chaque partie terminée rapporte de l'XP de maîtrise au héros joué et à
// l'arme équipée (services/mastery.js). Un héros monte jusqu'au niveau `MASTERY.hero.levels.length - 1`,
// une arme jusqu'au rang `MASTERY.weapon.ranks.length - 1`.
//
// Paliers d'un héros (`MASTERY.hero.milestones`) :
//  - chaque niveau : +`damagePerLevel` de dégâts avec ce héros, et de l'or (`goldPerLevel` × niveau) ;
//  - « Signature » : passif propre au héros (`MASTERY_SIGNATURES`, effets déclaratifs comme le Cœur
//    Cybernétique : damage, fireRate, crit, gold, healthPct, defense, regen, speed, dashCooldown, ultCharge) ;
//  - « Éveil » : variante de sa compétence (`MASTERY_AWAKENINGS`, réglages lus par systems/skills.js),
//    activable ou non dans l'écran Maîtrise ;
//  - « Maître » : titre et traînée exclusive `MASTERY.masterTrail` (au premier héros maître).
// Épreuves (`MASTERY_TRIALS`) : objectifs d'une partie avec un héros donné, réussis une fois, XP en plus.
//
// Nouveau héros = une signature, un éveil et ses épreuves ici (tests/mastery.spec.js le vérifie).

import { HEROES, WEAPONS } from "./items.js";

export const MASTERY = {
  hero: {
    // XP cumulée pour atteindre chaque niveau (indice = niveau)
    levels: [0, 400, 1000, 1800, 2900, 4300, 6000, 8100, 10600, 13600, 17000],
    milestones: { signature: 3, awakening: 6, master: 10 },
    damagePerLevel: 0.01,
    goldPerLevel: 100,
  },
  weapon: {
    ranks: [0, 1200, 3500, 7500, 13000, 20000],
    damagePerRank: 0.02,
    goldPerRank: 200,
  },
  // XP de maîtrise d'une partie (× récompenses de la difficulté), plafonnée avant le bonus d'Endless
  run: { perWave: 30, perBoss: 150, perKill: 0.3, perPulse: 60, max: 3000 },
  masterTrail: "laurels", // traînée exclusive (data/skins.js), donnée au premier héros niveau 10
  /** Modes sans XP de maîtrise (duel : le gagnant empoche déjà les deux parties). */
  noXpModes: ["duel"],
};

/**
 * Passif de niveau `milestones.signature`.
 * @type {Record<string, { name: string, desc: string, effects: Record<string, number> }>}
 */
export const MASTERY_SIGNATURES = {
  pilot: {
    name: "Polyvalence",
    desc: "+8 % de dégâts et +5 % de vitesse.",
    effects: { damage: 0.08, speed: 0.05 },
  },
  ninja: {
    name: "Ombre fugace",
    desc: "Dash rechargé 20 % plus vite, +4 % de critique.",
    effects: { dashCooldown: 0.2, crit: 0.04 },
  },
  titan: {
    name: "Rempart",
    desc: "+12 % de PV max et +2 de défense.",
    effects: { healthPct: 0.12, defense: 2 },
  },
  mage: {
    name: "Arcanes",
    desc: "Compétence chargée 15 % plus vite, +5 % de dégâts.",
    effects: { ultCharge: 0.15, damage: 0.05 },
  },
  pirate: {
    name: "Butin royal",
    desc: "+15 % d'or et +3 % de critique.",
    effects: { gold: 0.15, crit: 0.03 },
  },
  engineer: {
    name: "Surcadence",
    desc: "+10 % de cadence et +0,5 PV/s de régénération.",
    effects: { fireRate: 0.1, regen: 0.5 },
  },
  spectre: {
    name: "Pas du vide",
    desc: "+6 % de vitesse et +5 % de critique.",
    effects: { speed: 0.06, crit: 0.05 },
  },
  seraph: {
    name: "Grâce",
    desc: "+1 PV/s de régénération et +8 % de PV max.",
    effects: { regen: 1, healthPct: 0.08 },
  },
  swarm: {
    name: "Esprit de ruche",
    desc: "+6 % de dégâts et compétence chargée 10 % plus vite.",
    effects: { damage: 0.06, ultCharge: 0.1 },
  },
};

/**
 * Variante de compétence de niveau `milestones.awakening` (réglages lus par systems/skills.js).
 * @type {Record<string, { name: string, desc: string, [k: string]: any }>}
 */
export const MASTERY_AWAKENINGS = {
  pilot: {
    name: "Onde jumelle",
    desc: "Une seconde onde de choc part une demi-seconde après la première (60 % des dégâts).",
    delay: 30,
    echoDamage: 0.6,
  },
  ninja: {
    name: "Clones explosifs",
    desc: "Les clones d'ombre explosent en disparaissant.",
    radius: 110,
    damage: 60,
    attackMult: 2.5,
  },
  titan: {
    name: "Faille sismique",
    desc: "Séisme 30 % plus large, et le Titan gagne 3 s de bouclier.",
    radius: 1.3,
    shield: 180,
  },
  mage: {
    name: "Comète",
    desc: "6 météores de plus, aux impacts 20 % plus larges.",
    extra: 6,
    radius: 1.2,
  },
  pirate: {
    name: "Bordée",
    desc: "Deux boulets de plus partent en éventail (60 % des dégâts).",
    side: 2,
    angle: 0.32,
    sideDamage: 0.6,
  },
  engineer: {
    name: "Tourelles lourdes",
    desc: "Une tourelle de plus, qui reste 50 % plus longtemps.",
    extra: 1,
    duration: 1.5,
  },
  spectre: {
    name: "Faim du vide",
    desc: "Nova 25 % plus large, soins jusqu'à 45 % des PV max.",
    radius: 1.25,
    maxHeal: 0.45,
  },
  seraph: {
    name: "Jugement final",
    desc: "Foudroie 20 ennemis au lieu de 14 et protège 2,5 s de plus.",
    targets: 20,
    shield: 240,
  },
  swarm: {
    name: "Reine de la ruche",
    desc: "4 missiles de plus, frénésie 50 % plus longue et un drone de plus au maximum.",
    missiles: 4,
    frenzy: 1.5,
    extra: 1,
  },
};

/**
 * Types d'épreuve : valeur de la partie comparée à `target` (voir `trialValue` de services/mastery.js).
 * @type {Record<string, { label: (n: number) => string }>}
 */
export const TRIAL_KINDS = {
  wave: { label: (n) => `Atteindre la vague ${n}` },
  bosses: { label: (n) => `Vaincre ${n} boss en une partie` },
  kills: { label: (n) => `Éliminer ${n.toLocaleString("fr-FR")} ennemis en une partie` },
  skills: { label: (n) => `Lancer ${n} fois la compétence en une partie` },
  level: { label: (n) => `Atteindre le niveau ${n} en une partie` },
  nightmare: { label: (n) => `Atteindre la vague ${n} en Cauchemar` },
};

const trial = (id, kind, target, xp) => ({ id, kind, target, xp });

/**
 * Trois épreuves par héros (réussies une fois chacune, jamais en Facile ni en duel).
 * @type {Record<string, { id: string, kind: string, target: number, xp: number }[]>}
 */
export const MASTERY_TRIALS = {
  pilot: [
    trial("pilot_w15", "wave", 15, 600),
    trial("pilot_b3", "bosses", 3, 700),
    trial("pilot_n12", "nightmare", 12, 1200),
  ],
  ninja: [
    trial("ninja_s20", "skills", 20, 600),
    trial("ninja_k1500", "kills", 1500, 700),
    trial("ninja_w25", "wave", 25, 1200),
  ],
  titan: [
    trial("titan_w20", "wave", 20, 700),
    trial("titan_b5", "bosses", 5, 900),
    trial("titan_n15", "nightmare", 15, 1400),
  ],
  mage: [
    trial("mage_s15", "skills", 15, 600),
    trial("mage_l40", "level", 40, 800),
    trial("mage_w25", "wave", 25, 1200),
  ],
  pirate: [
    trial("pirate_w15", "wave", 15, 600),
    trial("pirate_k2000", "kills", 2000, 800),
    trial("pirate_b6", "bosses", 6, 1200),
  ],
  engineer: [
    trial("engineer_s20", "skills", 20, 600),
    trial("engineer_w20", "wave", 20, 700),
    trial("engineer_n15", "nightmare", 15, 1400),
  ],
  spectre: [
    trial("spectre_k2500", "kills", 2500, 800),
    trial("spectre_l45", "level", 45, 900),
    trial("spectre_w30", "wave", 30, 1500),
  ],
  seraph: [
    trial("seraph_w25", "wave", 25, 900),
    trial("seraph_b8", "bosses", 8, 1200),
    trial("seraph_n20", "nightmare", 20, 1800),
  ],
  swarm: [
    trial("swarm_k2000", "kills", 2000, 800),
    trial("swarm_s25", "skills", 25, 900),
    trial("swarm_w30", "wave", 30, 1500),
  ],
};

/** Toutes les épreuves (succès « Épreuves », écran Maîtrise). */
export const ALL_TRIALS = Object.values(MASTERY_TRIALS).flat();

/** Titre affiché selon le niveau de maîtrise d'un héros. */
export function masteryTitle(level) {
  const { signature, awakening, master } = MASTERY.hero.milestones;
  if (level >= master) return "Maître";
  if (level >= awakening) return "Éveillé";
  if (level >= signature) return "Initié";
  return level > 0 ? "Apprenti" : "Novice";
}

/**
 * @typedef {{ xp: number, trials: string[], awaken: boolean }} HeroMastery
 * @typedef {{ heroes: Record<string, HeroMastery>, weapons: Record<string, { xp: number }> }} MasteryState
 */

/** Sauvegarde lue ou reçue : garde seulement des données valides (héros et armes connus). */
export function sanitizeMastery(raw) {
  /** @type {MasteryState} */
  const out = { heroes: {}, weapons: {} };
  const num = (v) => Math.max(0, Math.floor(Number(v)) || 0);
  for (const [id, h] of Object.entries(raw?.heroes || {})) {
    if (!HEROES[id] || !h || typeof h !== "object") continue;
    const known = new Set((MASTERY_TRIALS[id] || []).map((t) => t.id));
    const trials = Array.isArray(h.trials) ? [...new Set(h.trials.filter((t) => known.has(t)))] : [];
    out.heroes[id] = { xp: num(h.xp), trials, awaken: h.awaken !== false };
  }
  for (const [id, w] of Object.entries(raw?.weapons || {})) {
    if (WEAPONS[id] && w && typeof w === "object") out.weapons[id] = { xp: num(w.xp) };
  }
  return out;
}
