// Affixes des élites (systems/eliteAffixes.js) : chaque élite tire un ou plusieurs pouvoirs au hasard,
// annoncés par la couleur de ses anneaux et par leur nom au-dessus de lui quand il est proche.
// Durées en ticks (60 par seconde), distances en pixels du monde.

/**
 * @typedef {object} EliteAffix
 * @property {string} name nom affiché au-dessus de l'élite
 * @property {string} color couleur de son anneau
 * @property {string} desc effet (bestiaire, nouveautés)
 * @property {number} [fromWave] vague minimale pour le tirer
 */

/** @type {Record<string, EliteAffix & Record<string, any>>} */
export const ELITE_AFFIXES = {
  swift: {
    name: "Rapide",
    color: "#00ffff",
    desc: "Se déplace bien plus vite.",
    speed: 1.45,
  },
  regen: {
    name: "Régénérant",
    color: "#00ff88",
    desc: "Se soigne s'il n'est plus touché pendant un moment.",
    delay: 120, // sans coup reçu depuis ce délai...
    perSecond: 0.06, // ... il regagne 6 % de ses PV max par seconde
  },
  shielded: {
    name: "Blindé",
    color: "#66aaff",
    desc: "Un bouclier absorbe les premiers dégâts et se recharge s'il n'est plus touché.",
    shield: 0.5, // bouclier = 50 % des PV max
    rechargeDelay: 240,
    rechargePerSecond: 0.25, // part du bouclier rendue par seconde
  },
  explosive: {
    name: "Explosif",
    color: "#ffaa00",
    desc: "Explose à sa mort : une zone annoncée à quitter vite.",
    radius: 95,
    delay: 50,
    damage: 1.3, // × ses dégâts de contact
  },
  frost: {
    name: "Givrant",
    color: "#aaddff",
    desc: "Une aura glacée ralentit le joueur qui s'en approche.",
    radius: 130,
    fromWave: 12,
  },
  summoner: {
    name: "Invocateur",
    color: "#aa66ff",
    desc: "Appelle régulièrement des renforts autour de lui.",
    every: 330,
    count: 2,
    minion: "normal",
    maxMinions: 6, // renforts encore en vie au plus, par invocateur
    fromWave: 10,
  },
  mortar: {
    name: "Mortier",
    color: "#ff5500",
    desc: "Lâche une couronne de tirs autour de lui.",
    every: 240,
    shots: 8,
    speed: 3.2,
    damage: 0.6, // × ses dégâts de contact
    fromWave: 14,
  },
  unstable: {
    name: "Instable",
    color: "#d000ff",
    desc: "Se téléporte près du joueur après une courte annonce.",
    every: 360,
    warn: 40,
    landDist: 140,
    minDist: 260,
    fromWave: 16,
  },
};

/**
 * Nombre d'affixes selon la vague (`affixes` : [vague, nombre] du plus haut au plus bas), plus le décalage
 * de la difficulté (`game.modifier.eliteAffixes`, Ascension). Récompenses de l'élite ×`rewardPerAffix` par affixe.
 */
export const ELITE_AFFIX_RULES = {
  affixes: [
    [32, 3],
    [20, 2],
    [0, 1],
  ],
  max: 4,
  rewardPerAffix: 0.25,
  labelRange: 360, // nom des affixes affiché sous cette distance du joueur
  maxLabels: 6, // noms dessinés au plus par image
};
