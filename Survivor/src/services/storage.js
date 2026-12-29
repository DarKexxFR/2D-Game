// Persistance locale (localStorage) : compte, pseudo et classement.

import { ACCOUNT_SCALING, LIMITS, REWARD_LIMITS, STORAGE_KEYS } from "../config.js";
import { DEFAULT_EQUIPPED } from "../data/items.js";
import { DEFAULT_SKIN } from "../data/skins.js";
import { sanitizeChallenges } from "./friendChallenge.js";
import { sanitizeMastery } from "../data/mastery.js";
import { safeNumber } from "../utils/safe.js";

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée...) : on continue sans sauvegarder.
  }
}

// --- COMPTE ---

export const account = {
  level: 1,
  currentXp: 0,
  nextLevelXp: ACCOUNT_SCALING.baseXpToLevel,
  gold: 0,
  petLevels: { drone: 0 }, // ancien drone acheté en boutique (converti en familier au chargement)
  // Équipement possédé : { [id]: { level, prestige, copies } }
  items: {},
  equipped: { ...DEFAULT_EQUIPPED },
  lastFreeChest: 0, // horodatage (ms) du dernier coffre gratuit ouvert
  adChests: { day: "", count: 0 }, // coffres bonus ouverts grâce à une pub, par jour
  talents: {}, // rang de chaque talent : { [id]: rang }
  achievements: [],
  achievementStats: { kills: 0, bosses: 0, runs: 0, bestWave: 1, bestLevel: 1 },
  skin: { ...DEFAULT_SKIN }, // personnalisation du vaisseau (voir data/skins.js)
  skinsOwned: [], // options achetées : "hull:manta", "trail:sparks", "rainbow"...
  tutorialDone: false, // tutoriel de première partie fait ou passé (voir ui/tutorial.js)
  difficulty: "normal", // niveau de difficulté choisi à l'accueil (voir DIFFICULTIES dans config.js)
  ascension: 0, // palier d'Ascension choisi par-dessus Cauchemar (0 = aucun, voir data/ascension.js)
  loginStreak: { day: "", count: 0 }, // série de connexion : dernier jour récupéré (local) et jours d'affilée
  weekly: null, // quêtes de la semaine : { week, quests: [{ id, progress, claimed }], bonusClaimed }
  /** @type {import("./season.js").SeasonState | null} passe de saison du mois (voir services/season.js) */
  season: null,
  loadouts: [null, null, null], // équipements enregistrés : { weapon, armor, hero, pet, module } ou null
  dailyOffer: { day: "", bought: false }, // offre du jour de la boutique
  bestiary: {}, // éliminations par type d'ennemi : fiches du bestiaire débloquées (voir services/bestiary.js)
  appInstalled: false, // récompense de la première ouverture depuis l'icône déjà versée (voir services/pwa.js)
  newsSeen: "", // dernière entrée des nouveautés vue (data/changelog.js, ui/newsMenu.js)
  pulseShards: 0, // Éclats de Pulse (démantèlement à la Forge, voir data/pulseShards.js)
  // Cœur Cybernétique (data/cyberCore.js) : nœuds achetés et nœuds actifs (au plus CYBER_CORE.activeSlots)
  cyberCore: { owned: [], active: [] },
  /** @type {import("../data/mastery.js").MasteryState} maîtrise des héros et des armes (services/mastery.js) */
  mastery: { heroes: {}, weapons: {} },
  /** @type {import("./friendChallenge.js").SavedChallenge[]} défis entre amis récents (services/friendChallenge.js) */
  challenges: [],
};

export function loadAccount() {
  const saved = readJSON(STORAGE_KEYS.save, null);
  if (!saved) return;
  account.level = saved.level || 1;
  account.currentXp = saved.currentXp || 0;
  account.nextLevelXp = saved.nextLevelXp || ACCOUNT_SCALING.baseXpToLevel;
  account.gold = saved.gold || 0;
  account.petLevels = { drone: 0, ...saved.petLevels };
  account.items = saved.items || {};
  account.equipped = { ...DEFAULT_EQUIPPED, ...saved.equipped };
  account.lastFreeChest = saved.lastFreeChest || 0;
  account.adChests = { day: "", count: 0, ...saved.adChests };
  account.talents = { ...saved.talents };
  account.achievements = Array.isArray(saved.achievements) ? saved.achievements : [];
  account.achievementStats = {
    kills: 0,
    bosses: 0,
    runs: 0,
    bestWave: 1,
    bestLevel: 1,
    ...saved.achievementStats,
  };
  account.skin = { ...DEFAULT_SKIN, ...saved.skin };
  account.skinsOwned = Array.isArray(saved.skinsOwned) ? saved.skinsOwned : [];
  account.weekly = saved.weekly || null;
  account.season = saved.season || null; // passe de saison (voir services/season.js)
  account.loadouts = Array.isArray(saved.loadouts) ? saved.loadouts : [null, null, null];
  account.dailyOffer = { day: "", bought: false, ...saved.dailyOffer };
  account.difficulty = saved.difficulty || "normal";
  account.ascension = Math.max(0, Math.floor(Number(saved.ascension)) || 0);
  account.loginStreak = { day: "", count: 0, ...saved.loginStreak };
  account.appInstalled = saved.appInstalled === true;
  account.newsSeen = typeof saved.newsSeen === "string" ? saved.newsSeen : ""; // ancienne sauvegarde : tout est nouveau
  account.pulseShards = Math.max(0, Math.floor(saved.pulseShards) || 0);
  account.cyberCore = {
    owned: Array.isArray(saved.cyberCore?.owned) ? saved.cyberCore.owned : [],
    active: Array.isArray(saved.cyberCore?.active) ? saved.cyberCore.active : [],
  };
  account.challenges = sanitizeChallenges(saved.challenges);
  account.mastery = sanitizeMastery(saved.mastery);
  account.bestiary = { ...bestiaryFromStats(account.achievementStats), ...saved.bestiary };
  // Sauvegarde d'avant le tutoriel : un joueur qui a déjà fini une partie n'en a pas besoin
  account.tutorialDone = saved.tutorialDone ?? account.achievementStats.runs > 0;
}

/**
 * Sauvegarde d'avant le bestiaire : les boss et le Voleur doré déjà vaincus (statistiques « kill_<type> »
 * des succès) débloquent leur fiche ; un joueur qui a déjà éliminé des ennemis retrouve les plus courants.
 */
function bestiaryFromStats(stats) {
  const found = {};
  for (const [key, value] of Object.entries(stats)) {
    if (key.startsWith("kill_") && value > 0) found[key.slice(5)] = value;
  }
  if (stats.kills > 0) found.normal = 1;
  return found;
}

const saveListeners = [];

/** Appelé après chaque sauvegarde locale (utilisé par la sauvegarde en ligne). */
export function onAccountSave(fn) {
  saveListeners.push(fn);
}

export function saveAccount() {
  writeJSON(STORAGE_KEYS.save, account);
  for (const fn of saveListeners) fn();
}

/** Remplace la sauvegarde locale par une sauvegarde récupérée (prise en compte au rechargement). */
export function overwriteLocalSave(save, pseudo) {
  writeJSON(STORAGE_KEYS.save, save);
  if (pseudo) savePseudo(pseudo);
}

export function addAccountRewards(xp, gold) {
  account.gold += safeNumber(gold, REWARD_LIMITS.gold);
  account.currentXp += safeNumber(xp, REWARD_LIMITS.xp);
  while (account.currentXp >= account.nextLevelXp) {
    account.currentXp -= account.nextLevelXp;
    account.level++;
    account.nextLevelXp = Math.floor(account.nextLevelXp * ACCOUNT_SCALING.xpGrowth);
  }
  saveAccount();
}

// --- PSEUDO ---

export const DEFAULT_PSEUDO = "Joueur";

export function loadPseudo() {
  try {
    return localStorage.getItem(STORAGE_KEYS.pseudo) || DEFAULT_PSEUDO;
  } catch {
    return DEFAULT_PSEUDO;
  }
}

export function savePseudo(pseudo) {
  try {
    localStorage.setItem(STORAGE_KEYS.pseudo, pseudo);
  } catch {}
}

// --- CLASSEMENT ---

export function getLeaderboard() {
  return readJSON(STORAGE_KEYS.leaderboard, []);
}

/** Enregistre un score et renvoie true s'il entre dans le top. */
export function saveToLeaderboard(name, wave, xp, lvl) {
  const entry = { name, wave, xp, lvl, date: Date.now() };
  const lb = [...getLeaderboard(), entry].sort((a, b) => b.xp - a.xp).slice(0, LIMITS.leaderboard);
  writeJSON(STORAGE_KEYS.leaderboard, lb);
  return lb.includes(entry);
}

/** Achète le rang suivant d'un talent. Renvoie true si l'achat a réussi. */
export function buyTalent(talent, cost) {
  const rank = account.talents[talent.id] || 0;
  if (rank >= talent.max || account.gold < cost) return false;
  account.gold -= cost;
  account.talents[talent.id] = rank + 1;
  saveAccount();
  return true;
}
