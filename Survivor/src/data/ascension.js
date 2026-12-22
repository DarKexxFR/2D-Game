// Paliers d'Ascension (services/ascension.js) : au-delà de Cauchemar, dix paliers qui s'ajoutent les uns aux
// autres. Chacun ajoute une contrainte (`mod` : multiplicateurs ou bonus du modificateur de partie, voir
// systems/spawner.js) et augmente l'XP et l'or gagnés. Le palier 1 s'ouvre en atteignant la vague `clearWave`
// en Cauchemar, le palier N+1 en l'atteignant au palier N.

/**
 * @typedef {object} AscensionLevel
 * @property {string} name
 * @property {string} desc
 * @property {Record<string, number>} mod multiplicateurs (`×`) ou ajouts (`+`, clés de ASCENSION.additive)
 */

export const ASCENSION = {
  difficulty: "nightmare", // seulement par-dessus Cauchemar
  clearWave: 20, // vague à atteindre pour ouvrir le palier suivant
  rewardPerLevel: 0.12, // XP et or +12 % par palier (cumulé)
  color: "#ff9f1c",
  additive: ["eliteAffixes", "eliteShift"], // ces clés s'ajoutent, les autres se multiplient
  /** @type {AscensionLevel[]} */
  levels: [
    { name: "Nuée dense", desc: "15 % d'ennemis en plus", mod: { mobCount: 1.15 } },
    { name: "Élites aguerris", desc: "Les élites ont un affixe de plus", mod: { eliteAffixes: 1 } },
    { name: "Chairs d'acier", desc: "Ennemis +15 % de PV", mod: { enemyHealth: 1.15 } },
    { name: "Soins rationnés", desc: "Soins −25 %", mod: { healMult: 0.75 } },
    { name: "Prédateurs", desc: "Ennemis +6 % de vitesse", mod: { enemySpeed: 1.06 } },
    { name: "Marée d'élites", desc: "Élites bien plus fréquents", mod: { eliteShift: 6 } },
    { name: "Frappe lourde", desc: "Ennemis +15 % de dégâts", mod: { enemyDamage: 1.15 } },
    { name: "Titans éveillés", desc: "Boss +30 % de PV", mod: { bossHealth: 1.3 } },
    { name: "Élites légendaires", desc: "Les élites ont encore un affixe de plus", mod: { eliteAffixes: 1 } },
    {
      name: "Dernier battement",
      desc: "PV max −15 %, apparitions +20 %",
      mod: { playerHealth: 0.85, spawnRate: 1.2 },
    },
  ],
};

/** Chiffres romains des paliers (affichage). */
export function romanLevel(n) {
  return ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] ?? String(n);
}
