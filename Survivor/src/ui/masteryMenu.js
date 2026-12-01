// Écran Maîtrise (#modal=maitrise, bouton MAÎTRISE de l'accueil) : niveau de maîtrise de chaque héros
// (bonus, Signature, Éveil activable, épreuves) et rang de chaque arme. Aussi le bilan de maîtrise de
// l'écran de fin (`showMasteryGain`) et la ligne de maîtrise sous le héros de l'accueil.

import { on } from "../core/events.js";
import { HEROES, WEAPONS } from "../data/items.js";
import {
  MASTERY,
  MASTERY_AWAKENINGS,
  MASTERY_SIGNATURES,
  MASTERY_TRIALS,
  TRIAL_KINDS,
  masteryTitle,
} from "../data/mastery.js";
import {
  MAX_HERO_LEVEL,
  MAX_WEAPON_RANK,
  awakeningOn,
  heroLevel,
  heroProgress,
  setAwakening,
  trialsDone,
  weaponProgress,
} from "../services/mastery.js";
import { playSfx } from "../services/sfx.js";
import { account } from "../services/storage.js";
import { $, el, setText } from "./dom.js";
import { icon } from "./icons.js";
import { showScreen } from "./screens.js";

const MASTERY_COLOR = "#ffb347";
const pct = (x) => `${Math.round(x * 100)} %`;
const fmt = (n) => Math.floor(n).toLocaleString("fr-FR");

let selected = ""; // héros affiché en détail
let tab = "heroes";

export function initMasteryMenu({ onBack }) {
  $("btnMastery").addEventListener("click", () => openMastery());
  $("btnMasteryBack").addEventListener("click", onBack);
  $("masteryTabHeroes").addEventListener("click", () => setTab("heroes"));
  $("masteryTabWeapons").addEventListener("click", () => setTab("weapons"));
  on("masteryLevel", () => renderHomeMastery());
}

/** Ouvre l'écran, sur le héros équipé (ou celui demandé). */
export function openMastery(heroId = account.equipped.hero) {
  selected = HEROES[heroId] ? heroId : "pilot";
  setTab(tab);
  showScreen("masteryMenu");
}

function setTab(next) {
  tab = next;
  $("masteryTabHeroes").classList.toggle("active", tab === "heroes");
  $("masteryTabWeapons").classList.toggle("active", tab === "weapons");
  $("masteryHeroPane").hidden = tab !== "heroes";
  $("masteryWeaponPane").hidden = tab !== "weapons";
  render();
}

function render() {
  setText("masteryGoldDisplay", account.gold);
  if (tab === "heroes") {
    $("masteryHeroes").replaceChildren(...Object.keys(HEROES).map(heroCard));
    $("masteryDetail").replaceChildren(...heroDetail(selected));
  } else $("masteryWeapons").replaceChildren(...Object.keys(WEAPONS).map(weaponRow));
}

/** Barre de progression (part remplie entre 0 et 1). */
function bar(ratio, color) {
  const outer = el("span", "mastery-bar");
  const fill = el("span", "mastery-fill");
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
  fill.style.background = color;
  outer.append(fill);
  return outer;
}

const ratioOf = (p) => (p.maxed ? 1 : p.into / p.need);

function heroCard(id) {
  const h = HEROES[id];
  const p = heroProgress(id);
  const { signature, awakening, master } = MASTERY.hero.milestones;
  const card = el(
    "button",
    `mastery-hero${id === selected ? " selected" : ""}${account.items[id] ? "" : " unowned"}`,
  );
  card.dataset.hero = id;
  card.style.setProperty("--hero", h.color);
  const pips = el("span", "mastery-pips");
  /** @type {[number, string][]} */
  const steps = [
    [signature, "S"],
    [awakening, "É"],
    [master, "M"],
  ];
  for (const [lvl, label] of steps) {
    const pip = el("span", `mastery-pip${p.level >= lvl ? " on" : ""}`, label);
    pip.title = `Niveau ${lvl}`;
    pips.append(pip);
  }
  card.append(
    icon(h.icon, h.color),
    el("b", "mastery-hero-name", h.name.toUpperCase()),
    el("span", "mastery-lvl", `NIV ${p.level}/${MAX_HERO_LEVEL}`),
    bar(ratioOf(p), h.color),
    pips,
  );
  card.addEventListener("click", () => {
    selected = id;
    playSfx("click");
    render();
  });
  return card;
}

/** Bloc d'un palier (Signature, Éveil, Maître) : débloqué ou non. */
function milestone(level, reached, label, name, desc) {
  const box = el("div", `mastery-step${reached ? " reached" : ""}`);
  const head = el("div", "mastery-step-head");
  head.append(
    reached ? icon("star", MASTERY_COLOR) : icon("lock", "#777"),
    el("span", "mastery-step-label", `${label} · NIV ${level}`),
  );
  box.append(head, el("h4", "", name), el("p", "", desc));
  return box;
}

function heroDetail(id) {
  const h = HEROES[id];
  const p = heroProgress(id);
  const { signature, awakening, master } = MASTERY.hero.milestones;
  const sig = MASTERY_SIGNATURES[id];
  const aw = MASTERY_AWAKENINGS[id];

  const head = el("div", "mastery-detail-head");
  const title = el("div", "mastery-detail-title");
  title.append(
    el("h3", "", `${h.name.toUpperCase()} · ${masteryTitle(p.level).toUpperCase()}`),
    el(
      "small",
      "",
      p.maxed
        ? `Niveau ${p.level} (max) · ${fmt(p.xp)} XP`
        : `Niveau ${p.level}/${MAX_HERO_LEVEL} · ${fmt(p.into)} / ${fmt(p.need)} XP`,
    ),
  );
  head.style.setProperty("--hero", h.color);
  head.append(icon(h.icon, h.color), title);

  const bonus = el(
    "p",
    "mastery-bonus",
    p.level > 0
      ? `Bonus de maîtrise : +${pct(p.level * MASTERY.hero.damagePerLevel)} de dégâts avec ce héros (hors défis).`
      : "Termine une partie avec ce héros pour gagner de l'XP de maîtrise.",
  );

  const steps = el("div", "mastery-steps");
  steps.append(milestone(signature, p.level >= signature, "SIGNATURE", sig.name, sig.desc));
  const awBox = milestone(awakening, p.level >= awakening, "ÉVEIL", aw.name, aw.desc);
  if (p.level >= awakening) {
    const on = awakeningOn(id);
    const btn = el(
      "button",
      `mastery-toggle${on ? "" : " secondary"}`,
      on ? "ÉVEIL ACTIF ✓" : "ACTIVER L'ÉVEIL",
    );
    btn.dataset.awaken = id;
    btn.addEventListener("click", () => {
      setAwakening(id, !awakeningOn(id));
      playSfx("click");
      render();
    });
    awBox.append(btn);
  }
  steps.append(
    awBox,
    milestone(
      master,
      p.level >= master,
      "MAÎTRE",
      "Titre de Maître",
      "Titre « Maître » et, au premier héros maîtrisé, la traînée exclusive Lauriers (Skins).",
    ),
  );

  const trials = el("div", "mastery-trials");
  trials.append(el("h4", "", "ÉPREUVES"));
  const done = trialsDone(id);
  for (const t of MASTERY_TRIALS[id] || []) {
    const ok = done.includes(t.id);
    const row = el("div", `mastery-trial${ok ? " done" : ""}`);
    row.dataset.trial = t.id;
    row.append(
      ok ? icon("star", MASTERY_COLOR) : el("span", "mastery-trial-dot"),
      el("span", "mastery-trial-text", `${TRIAL_KINDS[t.kind].label(t.target)}`),
      el("b", "", `+${fmt(t.xp)} XP`),
    );
    trials.append(row);
  }
  trials.append(el("small", "mastery-note", "Une seule fois par épreuve, jamais en Facile ni en duel."));
  return [head, bar(ratioOf(p), h.color), bonus, steps, trials];
}

function weaponRow(id) {
  const w = WEAPONS[id];
  const p = weaponProgress(id);
  const row = el("div", `mastery-weapon${account.items[id] ? "" : " unowned"}`);
  row.dataset.weapon = id;
  const stars = el("span", "mastery-stars");
  for (let r = 1; r <= MAX_WEAPON_RANK; r++) stars.append(el("span", r <= p.level ? "on" : "", "★"));
  const info = el("div", "mastery-weapon-info");
  info.append(
    el("b", "", w.name.toUpperCase()),
    stars,
    bar(ratioOf(p), w.color),
    el(
      "small",
      "",
      p.maxed
        ? `Rang max · +${pct(p.level * MASTERY.weapon.damagePerRank)} de dégâts`
        : `Rang ${p.level}/${MAX_WEAPON_RANK} · ${fmt(p.into)} / ${fmt(p.need)} XP` +
            (p.level > 0 ? ` · +${pct(p.level * MASTERY.weapon.damagePerRank)} de dégâts` : ""),
    ),
  );
  row.append(icon(w.icon, w.color), info);
  return row;
}

// --- ACCUEIL ET ÉCRAN DE FIN ---

/** Ligne de maîtrise sous le héros de l'accueil. */
export function renderHomeMastery() {
  const id = account.equipped.hero;
  if (!HEROES[id]) return setText("homeHeroMastery", "");
  const level = heroLevel(id);
  setText("homeHeroMastery", `MAÎTRISE ${level} · ${masteryTitle(level).toUpperCase()}`);
}

/**
 * Bilan de maîtrise sur l'écran de fin (résultat de `addRunMastery`, null = rien à afficher).
 * @param {ReturnType<typeof import("../services/mastery.js").addRunMastery>} result
 */
export function showMasteryGain(result) {
  const box = $("runMastery");
  box.replaceChildren();
  if (!result || result.xp <= 0) return;
  const h = HEROES[result.hero];
  const line = el("p", "run-mastery-line");
  line.append(icon("mastery", MASTERY_COLOR), el("span", "", `Maîtrise ${h.name} +${fmt(result.xp)} XP`));
  if (result.after > result.before) line.append(el("b", "", ` · NIVEAU ${result.after} !`));
  box.append(line);
  for (const t of result.trials)
    box.append(el("p", "run-mastery-trial", `Épreuve réussie : ${TRIAL_KINDS[t.kind].label(t.target)}`));
  const w = result.weapon;
  if (w && w.after > w.before)
    box.append(el("p", "run-mastery-trial", `${WEAPONS[w.id].name} : rang ${w.after} atteint !`));
  if (result.gold > 0) box.append(el("p", "run-mastery-gold", `+${fmt(result.gold)} or de maîtrise`));
  if (result.masterTrail) box.append(el("p", "run-mastery-trial", "Traînée exclusive Lauriers débloquée !"));
  renderHomeMastery();
}
