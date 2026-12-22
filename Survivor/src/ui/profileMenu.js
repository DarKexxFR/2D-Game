// Profil du joueur (écran `profileMenu`, #modal=profil) : toute sa progression d'un coup d'œil. Records, carrière
// (parties, temps de jeu, éliminations), collection (succès, bestiaire, héros, armes) et favoris (héros et arme les
// plus maîtrisés, ennemi le plus éliminé). Ouvert en touchant le niveau du compte sur l'accueil.

import { ENEMY_NAMES } from "../data/enemies.js";
import { HEROES, WEAPONS } from "../data/items.js";
import { romanLevel } from "../data/ascension.js";
import { getAchievementProgress, getStat } from "../services/achievements.js";
import { bestiaryProgress } from "../services/bestiary.js";
import { myDuelRating } from "../services/duelRanking.js";
import { heroProgress, weaponProgress } from "../services/mastery.js";
import { account } from "../services/storage.js";
import { rankBadge } from "./duelRank.js";
import { $, el, setText } from "./dom.js";
import { icon } from "./icons.js";
import { getPseudo } from "./mainMenu.js";
import { showScreen } from "./screens.js";

const fr = (n) => Math.floor(n).toLocaleString("fr-FR");

/** Durée lisible : « 3 h 12 min », « 45 min », « < 1 min ». */
export function playTimeText(seconds) {
  const m = Math.floor(seconds / 60);
  if (m < 1) return "< 1 min";
  const h = Math.floor(m / 60);
  return h ? `${fr(h)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
}

/** Données du profil (aussi lues par les tests). */
export function profileData() {
  const achievements = getAchievementProgress();
  const owned = (pool) => Object.keys(pool).filter((id) => account.items[id]).length;
  const best = (ids, prog) => ids.map((id) => ({ id, ...prog(id) })).sort((a, b) => b.xp - a.xp)[0];
  const hero = best(Object.keys(HEROES), heroProgress);
  const weapon = best(Object.keys(WEAPONS), weaponProgress);
  const [foe, foeKills] = Object.entries(account.bestiary || {}).sort((a, b) => b[1] - a[1])[0] || [];
  return {
    records: [
      { icon: "wave", label: "Vague record", value: getStat("bestWave") },
      { icon: "star", label: "Niveau record", value: getStat("bestLevel") },
      { icon: "bolt", label: "Combo record", value: `×${getStat("bestCombo") || 0}` },
      {
        icon: "skull",
        label: "Cauchemar",
        value: getStat("nightmareWave") ? `vague ${getStat("nightmareWave")}` : "—",
      },
      {
        icon: "ascension",
        label: "Ascension",
        value: getStat("ascensionCleared") ? `palier ${romanLevel(getStat("ascensionCleared"))}` : "—",
      },
      {
        icon: "infinity",
        label: "Endless Pulse",
        value: getStat("bestPulse") ? `pulse ${getStat("bestPulse")}` : "—",
      },
      {
        icon: "crown",
        label: "Boss Rush",
        value: getStat("bestBossRush") ? `${getStat("bestBossRush")} boss` : "—",
      },
    ],
    career: [
      { icon: "play", label: "Parties", value: fr(getStat("runs")) },
      { icon: "repeat", label: "Temps de jeu", value: playTimeText(getStat("playSeconds") || 0) },
      { icon: "crossbones", label: "Ennemis éliminés", value: fr(getStat("kills")) },
      { icon: "titan", label: "Boss vaincus", value: fr(getStat("bosses")) },
      { icon: "sparkle", label: "Élites vaincus", value: fr(getStat("eliteKills") || 0) },
      { icon: "chest", label: "Coffres ouverts", value: fr(getStat("chests") || 0) },
    ],
    collection: [
      {
        icon: "medal",
        label: "Succès",
        done: achievements.filter((a) => a.unlocked).length,
        total: achievements.length,
      },
      { icon: "book", label: "Bestiaire", done: bestiaryProgress().found, total: bestiaryProgress().total },
      { icon: "ship", label: "Héros", done: owned(HEROES), total: Object.keys(HEROES).length },
      { icon: "blaster", label: "Armes", done: owned(WEAPONS), total: Object.keys(WEAPONS).length },
    ],
    favorites: {
      hero: hero.xp > 0 ? { ...HEROES[hero.id], level: hero.level } : null,
      weapon: weapon.xp > 0 ? { ...WEAPONS[weapon.id], level: weapon.level } : null,
      foe: foe ? { name: ENEMY_NAMES[foe] || foe, kills: foeKills } : null,
    },
  };
}

export function initProfileMenu({ onBack }) {
  $("btnProfile").addEventListener("click", openProfile);
  $("btnProfileBack").addEventListener("click", onBack);
}

export function openProfile() {
  renderProfile();
  showScreen("profileMenu");
}

function stat({ icon: name, label, value }) {
  const card = el("div", "profile-stat");
  card.append(icon(name), el("b", "", String(value)), el("small", "", label));
  return card;
}

function collection({ icon: name, label, done, total }) {
  const row = el("div", "profile-collect");
  const bar = el("span", "profile-bar");
  const fill = el("span");
  fill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
  bar.append(fill);
  row.append(icon(name), el("span", "profile-collect-label", label), el("b", "", `${done} / ${total}`), bar);
  return row;
}

function favorite(title, item, line) {
  const card = el("div", "profile-fav");
  if (!item) {
    card.append(el("small", "", title), el("span", "profile-fav-empty", "Pas encore"));
    return card;
  }
  card.style.setProperty("--fav", item.color || "#00ffff");
  card.append(
    el("small", "", title),
    icon(item.icon || "unknown"),
    el("b", "", item.name),
    el("span", "", line),
  );
  return card;
}

function renderProfile() {
  const d = profileData();
  setText("profileName", getPseudo() || "Pilote");
  setText("profileLevel", account.level);
  const rating = myDuelRating();
  $("profileRank").replaceChildren(...(rating === null ? [] : [rankBadge(rating, { label: true })]));
  $("profileRecords").replaceChildren(...d.records.map(stat));
  $("profileCareer").replaceChildren(...d.career.map(stat));
  $("profileCollection").replaceChildren(...d.collection.map(collection));
  const f = d.favorites;
  $("profileFavorites").replaceChildren(
    favorite(
      "Héros favori",
      f.hero && { ...f.hero, icon: f.hero.icon },
      f.hero && `Maîtrise ${f.hero.level}`,
    ),
    favorite("Arme favorite", f.weapon, f.weapon && `Rang ${f.weapon.level}`),
    favorite(
      "Ennemi le plus éliminé",
      f.foe && { name: f.foe.name, icon: "target", color: "#ff2a6d" },
      f.foe && `${fr(f.foe.kills)} éliminés`,
    ),
  );
}
