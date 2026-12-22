// Pages du site lisibles sans JavaScript (référencement) : nouveautés, guide du jeu, guide des armes, guide des
// boss, installation et présentation en anglais. Tout est tiré des données du jeu (changelog, armes, boss,
// biomes...) : `npm run pages` (scripts/build-pages.mjs) écrit les fichiers, tests/site-pages.spec.js vérifie
// qu'ils sont à jour. Nouvelle page = une entrée dans `buildPages` + le sitemap.

import { PWA } from "../config.js";
import { BIOMES } from "../data/biomes.js";
import { BESTIARY, BESTIARY_TYPES, bossWaves } from "../data/bestiary.js";
import { CHANGELOG } from "../data/changelog.js";
import { BOSS_ARENA, BOSS_RUSH, ENEMY_NAMES } from "../data/enemies.js";
import { HEROES, PETS, WEAPONS } from "../data/items.js";
import { SIDE_FUSIONS, SIDE_WEAPONS, SIDE_WEAPON_RULES } from "../data/sideWeapons.js";
import { POWER_RULES, WEAPON_EVOLUTIONS } from "../data/upgrades.js";
import { RARITY_LABELS } from "../ui/itemView.js";
import { esc, iconSvg, renderPage, slug } from "./layout.js";

const RARITY_ORDER = ["common", "rare", "epic", "legendary", "mythic"];
const FINAL_WAVE = Math.max(...BIOMES.map((b) => b.to));

/** Boss du jeu, dans l'ordre de leur première vague (ceux du Boss Rush seulement à la fin). */
function bosses() {
  return BESTIARY_TYPES.filter((type) => BESTIARY[type].group === "boss")
    .map((type) => ({ type, waves: bossWaves(type) }))
    .sort((a, b) => (a.waves[0] ?? 999) - (b.waves[0] ?? 999));
}

/** Vagues de la survie (jusqu'au boss final) où arrive le boss, en toutes lettres. */
function bossWaveText(waves) {
  const inRun = waves.filter((w) => w <= FINAL_WAVE);
  if (!inRun.length) return waves.length ? `Après la vague ${FINAL_WAVE}` : "Boss Rush seulement";
  if (inRun.length > 8)
    return `Vagues ${inRun.slice(0, 4).join(", ")}… jusqu'à la vague ${inRun[inRun.length - 1]}`;
  return `${inRun.length > 1 ? "Vagues" : "Vague"} ${inRun.join(", ")}`;
}

/** Chiffres repris par plusieurs pages (toujours lus dans les données). */
function facts() {
  return {
    bosses: bosses().length,
    weapons: Object.keys(WEAPONS).length,
    sideWeapons: Object.keys(SIDE_WEAPONS).length,
    heroes: Object.keys(HEROES).length,
    pets: Object.keys(PETS).length,
    biomes: BIOMES.length,
    waves: FINAL_WAVE,
    enemies: BESTIARY_TYPES.filter((t) => ["mob", "biome"].includes(BESTIARY[t].group)).length,
  };
}

const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
const section = (title, html, id) =>
  `      <section class="site-section"${id ? ` id="${id}"` : ""}>\n        <h2>${esc(title)}</h2>\n        ${html}\n      </section>`;

// --- Nouveautés -------------------------------------------------------------------------------------------

function changelogPage() {
  const body = CHANGELOG.map(
    (entry) => `      <article class="site-card news" id="${esc(entry.id)}">
        <p class="site-tag">${esc(entry.date)}</p>
        <h2>${esc(entry.title)}</h2>
        ${list(
          entry.items.map(
            (item) =>
              `${iconSvg(item.icon, item.color)} <b style="color:${esc(item.color)}">${esc(item.title)}</b> : ${esc(item.text)}`,
          ),
        )}
      </article>`,
  ).join("\n");
  const latest = CHANGELOG[0];
  return renderPage({
    lang: "fr",
    path: "nouveautes.html",
    crumb: "Nouveautés",
    title: "Nouveautés et mises à jour — Last Pulse",
    description: `Journal des mises à jour de Last Pulse, jeu roguelike spatial gratuit dans le navigateur. Dernière mise à jour : ${latest.title} (${latest.date}).`,
    h1: "Nouveautés de Last Pulse",
    lead: `Toutes les mises à jour du jeu, de la plus récente à la plus ancienne. Les mêmes notes s'affichent dans le jeu (fenêtre « Nouveautés »).`,
    body,
  });
}

// --- Guide des armes ---------------------------------------------------------------------------------------

function weaponsPage() {
  const evolutionOf = (id) => WEAPON_EVOLUTIONS.find((e) => e.weapon === id);
  const main = Object.entries(WEAPONS)
    .sort(([, a], [, b]) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity))
    .map(([id, w]) => {
      const evo = evolutionOf(id);
      return `      <article class="site-card" id="arme-${slug(w.name)}">
        <h3>${iconSvg(w.icon, w.color)} ${esc(w.name)} <span class="site-tag">${RARITY_LABELS[w.rarity]}</span></h3>
        <p>${esc(w.desc)}</p>
${evo ? `        <p class="site-evo"><b>Évolution : ${esc(evo.name)}</b> (${esc(evo.recipe)}). ${esc(evo.desc)}</p>\n` : ""}      </article>`;
    })
    .join("\n");

  const side = Object.entries(SIDE_WEAPONS)
    .map(
      ([, w]) => `      <article class="site-card" id="appoint-${slug(w.name)}">
        <h3>${iconSvg(w.icon, w.color)} ${esc(w.name)}</h3>
        <p>${esc(w.desc)}</p>
        <ol class="site-levels">${w.levels.map((l, i) => `<li><b>Niv. ${i + 1}</b> ${esc(l.desc)}</li>`).join("")}</ol>
        <p class="site-evo"><b>Évolution : ${esc(w.evolution.name)}</b> (niveau ${SIDE_WEAPON_RULES.maxLevel} + carte ${esc(w.evolution.partner)}). ${esc(w.evolution.desc)}</p>
        <p class="site-tip">Astuce : ${esc(w.tip)}</p>
      </article>`,
    )
    .join("\n");

  const fusions = list(
    Object.values(SIDE_FUSIONS).map(
      (f) =>
        `${iconSvg(f.icon, f.color)} <b>${esc(f.name)}</b> (${f.parts.map((p) => esc(SIDE_WEAPONS[p].name)).join(" + ")}) : ${esc(f.desc)}`,
    ),
  );

  const n = facts();
  return renderPage({
    lang: "fr",
    path: "guide-armes.html",
    crumb: "Guide des armes",
    title: "Guide des armes : évolutions, armes d'appoint et fusions — Last Pulse",
    description: `Les ${n.weapons} armes de Last Pulse et leur évolution, les ${n.sideWeapons} armes d'appoint niveau par niveau et toutes les fusions d'armes, avec les recettes et des astuces.`,
    h1: "Guide des armes",
    lead: `Chaque partie se joue avec une arme principale, choisie dans l'équipement, et jusqu'à ${SIDE_WEAPON_RULES.slots} armes d'appoint gagnées pendant la partie. Voici toutes les armes, leurs évolutions et les fusions.`,
    body: [
      section(
        "Armes principales",
        `<p>L'arme équipée tire toute seule (tir automatique). Avec la bonne carte d'amélioration en plusieurs exemplaires, elle évolue en une version bien plus forte.</p>\n${main}`,
        "armes",
      ),
      section(
        "Armes d'appoint",
        `<p>Les cartes « Arme » donnent une arme d'appoint, ou font monter de niveau une arme déjà possédée (${SIDE_WEAPON_RULES.maxLevel} niveaux). Au niveau ${SIDE_WEAPON_RULES.maxLevel}, la carte partenaire déclenche son évolution.</p>\n${side}`,
        "appoint",
      ),
      section(
        "Fusions d'armes d'appoint",
        `<p>Deux armes d'appoint au niveau ${SIDE_WEAPON_RULES.maxLevel} peuvent fusionner : elles gardent leurs effets, gagnent un effet combiné et libèrent un emplacement.</p>${fusions}`,
        "fusions",
      ),
    ].join("\n"),
  });
}

// --- Guide des boss ----------------------------------------------------------------------------------------

function bossesPage() {
  const rush = new Set(BOSS_RUSH.order.map((b) => b.type));
  const all = bosses();
  const summary = list(
    all.map(
      ({ type, waves }) =>
        `<a href="#boss-${slug(ENEMY_NAMES[type])}">${esc(ENEMY_NAMES[type])}</a> (${esc(bossWaveText(waves))})`,
    ),
  );
  const cards = all
    .map(({ type, waves }) => {
      const e = BESTIARY[type];
      const name = ENEMY_NAMES[type];
      return `      <article class="site-card" id="boss-${slug(name)}">
        <h3>${esc(name)}${rush.has(type) ? ' <span class="site-tag">Boss Rush</span>' : ""}</h3>
        <p class="site-where">${esc(bossWaveText(waves))}</p>
        <p>${esc(e.desc)}</p>
        ${list(e.skills.map(esc))}
        <p class="site-tip">Astuce : ${esc(e.tip)}</p>
        <p><a href="bestiaire.html#fiche-${type}">Fiche du bestiaire</a></p>
      </article>`;
    })
    .join("\n");
  const n = facts();
  const last = all[all.length - 1];
  return renderPage({
    lang: "fr",
    path: "guide-boss.html",
    crumb: "Guide des boss",
    title: "Guide des boss : attaques, vagues et astuces — Last Pulse",
    description: `Les ${n.bosses} boss de Last Pulse, de la vague 2 au boss final de la vague ${n.waves} : à quelle vague ils arrivent, leurs attaques et comment les battre.`,
    h1: "Guide des boss",
    lead: `Un boss arrive régulièrement pendant les ${n.waves} vagues de la survie. Ses attaques sont toujours annoncées au sol : le dash et le bouclier protègent. Sous 50 % de vie, il passe en furie. Pendant le combat, les petits ennemis disparaissent de l'arène (sauf face au ${esc(BOSS_ARENA.keepMobs.map((t) => ENEMY_NAMES[t]).join(", "))}), et un boss vaincu lâche un coffre d'amélioration.`,
    body: [
      section("Ordre d'arrivée", summary, "ordre"),
      section("Tous les boss", cards, "boss"),
      section(
        "Boss Rush",
        `<p>Le mode Boss Rush enchaîne ${BOSS_RUSH.order.length} boss sans petits ennemis ni minuteur. Le boss final de la survie est ${esc(ENEMY_NAMES[last.type])} ; le vaincre lance l'Endless Pulse, une suite sans fin de plus en plus dure.</p>`,
        "boss-rush",
      ),
    ].join("\n"),
  });
}

// --- Guide du jeu (page d'entrée des guides) ----------------------------------------------------------------

function guidePage() {
  const n = facts();
  const biomes = list(BIOMES.map((b) => `<b>${esc(b.name)}</b> : vagues ${b.from} à ${b.to}`));
  return renderPage({
    lang: "fr",
    path: "guide.html",
    crumb: "Guide du jeu",
    title: "Guide de Last Pulse : bien débuter, commandes, modes et biomes",
    description: `Comment jouer à Last Pulse, roguelike spatial gratuit dans le navigateur : commandes, améliorations, ${n.biomes} biomes sur ${n.waves} vagues, boss, modes de jeu (duel, coop, Boss Rush, défi du jour).`,
    h1: "Guide du jeu",
    lead: `Last Pulse est un jeu de survie en vagues (bullet heaven) : votre vaisseau tire tout seul, vous vous déplacez, ramassez l'XP et choisissez une amélioration à chaque niveau. Le but : tenir le plus longtemps possible.`,
    body: [
      section(
        "Commandes",
        list([
          "<b>Se déplacer</b> : ZQSD, WASD ou les flèches ; sur téléphone, le doigt sur l'écran",
          "<b>Dash</b> (esquive rapide, traverse les attaques) : Espace",
          "<b>Compétence du héros</b> : R, quand la jauge est pleine",
          "<b>Boîte mystère</b> : E · <b>tir automatique</b> : T pour le couper · <b>pause</b> : P ou Échap",
          "Manette prise en charge, touches modifiables dans les Options",
        ]),
        "commandes",
      ),
      section(
        "Bien débuter",
        list([
          `Chaque niveau propose 3 cartes d'amélioration. Les pouvoirs occupent au plus ${POWER_RULES.slots} emplacements et montent de niveau : mieux vaut quelques pouvoirs forts que beaucoup de faibles.`,
          `Certaines cartes font évoluer l'arme équipée (voir le <a href="guide-armes.html">guide des armes</a>), et les cartes « Arme » ajoutent des armes d'appoint.`,
          `Les boss arrivent à des vagues fixes et annoncent leurs attaques (voir le <a href="guide-boss.html">guide des boss</a>).`,
          "Entre les parties, l'or gagné sert à ouvrir des coffres d'équipement, à acheter des talents et à faire progresser héros et armes (Maîtrise).",
        ]),
        "debuter",
      ),
      section(`${n.biomes} biomes sur ${n.waves} vagues`, biomes, "biomes"),
      section(
        "Modes de jeu",
        list([
          "<b>Survie</b> en Facile, Normal ou Cauchemar, puis l'Ascension",
          "<b>Défi du jour</b> : les mêmes règles pour tout le monde, et le <b>défi entre amis</b> par code",
          "<b>Boss Rush</b> : les boss à la suite",
          "<b>Duel 1v1</b> sur un même écran ou en ligne (classement ELO)",
          "<b>Coop en ligne</b> de 2 à 4 joueurs",
          "<b>Endless Pulse</b> après le boss final",
        ]),
        "modes",
      ),
      section(
        "Pour aller plus loin",
        list([
          `<a href="guide-armes.html">Guide des armes</a> : ${n.weapons} armes, ${n.sideWeapons} armes d'appoint, évolutions et fusions`,
          `<a href="guide-boss.html">Guide des boss</a> : les ${n.bosses} boss et leurs attaques`,
          `<a href="bestiaire.html">Bestiaire</a> : la fiche de chaque ennemi`,
          `<a href="installer.html">Installer le jeu</a> sur téléphone ou ordinateur`,
          `<a href="nouveautes.html">Nouveautés</a> : toutes les mises à jour`,
        ]),
        "plus",
      ),
    ].join("\n"),
  });
}

// --- Installation (PWA) ------------------------------------------------------------------------------------

function installPage() {
  return renderPage({
    lang: "fr",
    path: "installer.html",
    crumb: "Installer le jeu",
    title: "Installer Last Pulse sur Android, iPhone ou PC (application gratuite)",
    description:
      "Comment installer Last Pulse comme une application, gratuitement et sans boutique : Android, iPhone, iPad et ordinateur (Chrome, Edge, Safari). Jouable hors connexion.",
    h1: "Installer Last Pulse",
    lead: `Last Pulse se joue dans le navigateur, mais il s'installe aussi comme une application (PWA) : une icône sur l'écran d'accueil, le jeu en plein écran, jouable hors connexion, et ${PWA.installReward} pièces d'or offertes à la première ouverture depuis l'icône. Gratuit, sans passer par une boutique d'applications.`,
    body: [
      section(
        "Sur Android (Chrome, Edge, Samsung Internet)",
        `<ol><li>Ouvrez <a href="./">last-pulse.com</a> et terminez une partie.</li><li>Touchez le bouton <b>INSTALLER</b> de l'accueil, ou « Installer l'application » dans le menu du navigateur.</li><li>Ouvrez Last Pulse depuis sa nouvelle icône.</li></ol>`,
        "android",
      ),
      section(
        "Sur iPhone et iPad (Safari)",
        `<ol><li>Ouvrez <a href="./">last-pulse.com</a> dans Safari.</li><li>Touchez <b>Partager</b> ${iconSvg("iosShare")} dans la barre du navigateur.</li><li>Choisissez <b>« Sur l'écran d'accueil »</b> ${iconSvg("homeAdd")}.</li><li>Ouvrez Last Pulse depuis sa nouvelle icône.</li></ol><p>Sur iPhone et iPad, les notifications arrivent une fois le jeu installé sur l'écran d'accueil.</p>`,
        "iphone",
      ),
      section(
        "Sur ordinateur (Chrome, Edge)",
        `<ol><li>Ouvrez <a href="./">last-pulse.com</a>.</li><li>Cliquez sur l'icône d'installation dans la barre d'adresse, ou sur <b>INSTALLER</b> dans l'accueil du jeu.</li><li>Le jeu s'ouvre dans sa propre fenêtre.</li></ol>`,
        "pc",
      ),
      section(
        "Questions fréquentes",
        list([
          "<b>Est-ce gratuit ?</b> Oui, le jeu et l'application sont gratuits. Des publicités facultatives permettent de revivre ou d'ouvrir un coffre bonus.",
          "<b>Faut-il un compte ?</b> Non. Un compte facultatif (Google, Discord ou code par e-mail) permet de retrouver sa progression sur plusieurs appareils.",
          "<b>Ça marche hors connexion ?</b> Oui, une fois installé ; le classement, le duel et la coop demandent une connexion.",
          "<b>Comment désinstaller ?</b> Comme toute application : appui long sur l'icône, puis Supprimer.",
        ]),
        "faq",
      ),
    ].join("\n"),
  });
}

// --- Présentation en anglais -------------------------------------------------------------------------------

function englishPage() {
  const n = facts();
  return renderPage({
    lang: "en",
    path: "en/",
    crumb: "Overview",
    alternates: { fr: "", en: "en/", "x-default": "" },
    title: "Last Pulse: free space roguelike bullet heaven in your browser",
    description: `Last Pulse is a free neon space roguelike (bullet heaven) you play in the browser, no download: survive ${n.waves} waves, beat ${n.bosses} bosses, online co-op for up to 4 players and 1v1 duels.`,
    h1: "Last Pulse: a free space roguelike in your browser",
    lead: `Last Pulse is a neon space survival game in the bullet heaven style: your ship fires on its own, you dodge, collect XP and pick an upgrade at every level. Free, no download, no account needed, on PC and mobile.`,
    body: [
      section(
        "Features",
        list([
          `${n.waves} waves across ${n.biomes} biomes, from the Neon City to the Stellar Core`,
          `${n.bosses} bosses with telegraphed attacks, up to the final boss on wave ${n.waves}, then the endless mode`,
          `${n.weapons} main weapons with evolutions, ${n.sideWeapons} side weapons with 5 levels and weapon fusions`,
          `${n.heroes} heroes with their own skill, ${n.pets} pets, gear chests, talents and hero mastery`,
          "Online co-op for 2 to 4 players and 1v1 duels (same screen or online, ELO ranking)",
          "Daily challenge, friend challenges by code, Boss Rush, weekly quests and a free monthly season pass",
          "Keyboard, touch screen and gamepad support",
        ]),
        "features",
      ),
      section(
        "How to play",
        list([
          "<b>Move</b>: WASD or arrow keys (ZQSD on AZERTY keyboards), or drag on a touch screen",
          "<b>Dash</b>: Space · <b>hero skill</b>: R · <b>pause</b>: P or Escape",
          "Shooting is automatic (T toggles it). Survive, level up, build your run.",
        ]),
        "how-to-play",
      ),
      section(
        "Install it as an app",
        `<p>Last Pulse is a Progressive Web App: add it to your home screen on Android or iPhone (Safari: Share, then “Add to Home Screen”), or install it from Chrome or Edge on desktop. It then runs full screen and offline.</p>`,
        "install",
      ),
      section(
        "FAQ",
        list([
          "<b>Is it free?</b> Yes. Optional rewarded ads let you revive once or open a bonus chest.",
          "<b>What language is the game in?</b> The game interface is currently in French. The controls are simple and the game is easy to pick up.",
          "<b>Do I need an account?</b> No. An optional account (Google, Discord or e-mail code) syncs your progress across devices.",
          "<b>Who makes it?</b> Last Pulse is an independent game by DarKexxFR.",
        ]),
        "faq",
      ),
    ].join("\n"),
  });
}

/** Toutes les pages : chemin du fichier dans Survivor/ → HTML. */
export function buildPages() {
  return {
    "guide.html": guidePage(),
    "guide-armes.html": weaponsPage(),
    "guide-boss.html": bossesPage(),
    "nouveautes.html": changelogPage(),
    "installer.html": installPage(),
    "en/index.html": englishPage(),
  };
}
