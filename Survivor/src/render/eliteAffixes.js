// Dessin des élites et de leurs affixes (data/eliteAffixes.js) : couronne de points aux couleurs des
// affixes, bouclier, aura de givre, point d'arrivée d'une téléportation et noms des affixes quand l'élite
// est proche (plafonnés par image). Sans shadowBlur : il peut y avoir des dizaines d'élites à l'écran.

import { ctx } from "../core/canvas.js";
import { player } from "../core/state.js";
import { ELITE_AFFIXES, ELITE_AFFIX_RULES } from "../data/eliteAffixes.js";
import { fillCircle, strokeCircle } from "./draw.js";

const TAU = Math.PI * 2;
const GOLD = "#ffd700";
let labels = 0; // noms d'affixes dessinés depuis le début de l'image

/** À appeler une fois par image avant de dessiner les ennemis. */
export function beginEliteLabels() {
  labels = 0;
}

/** Couronne d'un élite (dorée sans affixe), puis ce que montrent ses affixes. */
export function drawElite(e, now) {
  const affixes = e.affixes || [];
  const r = e.size + 6;
  const dots = 6;
  for (let i = 0; i < dots; i++) {
    const a = now / 400 + (TAU * i) / dots;
    const x = e.x + Math.cos(a) * r;
    const y = e.y + Math.sin(a) * r;
    const color = affixes.length ? ELITE_AFFIXES[affixes[i % affixes.length]]?.color || GOLD : GOLD;
    ctx.globalAlpha = 0.35; // lueur sans shadowBlur
    fillCircle(x, y, 4.5, color);
    ctx.globalAlpha = 1;
    fillCircle(x, y, 2.2, color);
  }
  if (!affixes.length) return;
  if (e.maxShield > 0 && e.shield > 0) drawShield(e, now);
  if (affixes.includes("frost")) drawFrost(e, now);
  if (e.affixBlinkTo) drawBlinkTarget(e, now);
  drawLabel(e, affixes);
}

function drawShield(e, now) {
  const part = e.shield / e.maxShield;
  const color = ELITE_AFFIXES.shielded.color;
  ctx.globalAlpha = 0.18 + part * 0.25;
  strokeCircle(e.x, e.y, e.size + 12, color, 4);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.size + 12, now / 700, now / 700 + TAU * part);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawFrost(e, now) {
  const f = ELITE_AFFIXES.frost;
  ctx.globalAlpha = 0.07 + Math.sin(now / 300 + e.id) * 0.03;
  fillCircle(e.x, e.y, f.radius, f.color);
  ctx.globalAlpha = 0.3;
  strokeCircle(e.x, e.y, f.radius, f.color, 1);
  ctx.globalAlpha = 1;
}

function drawBlinkTarget(e, now) {
  const { x, y } = e.affixBlinkTo;
  const color = ELITE_AFFIXES.unstable.color;
  const r = e.size * (1.6 - (e.affixBlinkWarn / ELITE_AFFIXES.unstable.warn) * 0.6);
  ctx.globalAlpha = 0.5 + Math.sin(now / 60) * 0.3;
  strokeCircle(x, y, r, color, 2);
  ctx.globalAlpha = 1;
}

/** Noms des affixes au-dessus de l'élite, seulement s'il est proche du joueur. */
function drawLabel(e, affixes) {
  const R = ELITE_AFFIX_RULES;
  if (labels >= R.maxLabels) return;
  const dx = e.x - player.worldX;
  const dy = e.y - player.worldY;
  if (dx * dx + dy * dy > R.labelRange * R.labelRange) return;
  labels++;
  ctx.font = "bold 10px Orbitron, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  let y = e.y - e.size - 16;
  for (let i = affixes.length - 1; i >= 0; i--) {
    const a = ELITE_AFFIXES[affixes[i]];
    if (!a) continue;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#000";
    ctx.fillText(a.name.toUpperCase(), e.x + 1, y + 1);
    ctx.fillStyle = a.color;
    ctx.fillText(a.name.toUpperCase(), e.x, y);
    y -= 12;
  }
  ctx.globalAlpha = 1;
}
