// Essaim de la Myriade (systems/swarm.js) : drones qui tournent autour du vaisseau et foncent sur les ennemis
// proches. L'essaim grossit avec les éliminations de la partie ; la compétence « Déferlante » lâche une nuée
// de drones-missiles et met l'essaim en frénésie. Durées en ticks, distances en pixels du monde.
export const SWARM = {
  start: 2, // drones au début de la partie
  max: 6, // drones au plus (+ `extra` de l'Éveil)
  killsPerDrone: 60, // un drone de plus toutes les N éliminations
  orbit: 46, // rayon de l'orbite autour du vaisseau
  spin: 0.045, // vitesse de rotation de l'orbite (radians par tick)
  range: 270, // portée de recherche d'une cible
  cooldown: 50, // ticks entre deux attaques d'un drone
  speed: 9, // vitesse d'un drone qui fonce
  hitRadius: 10,
  damage: 0.55, // × attaque du joueur, par coup
  // Déferlante (compétence) : missiles à tête chercheuse qui explosent, frénésie de l'essaim
  surge: { missiles: 10, damage: 1.4, explosion: 65, speed: 8, homing: 0.14, frenzy: 300, frenzyRate: 2.2 },
};
