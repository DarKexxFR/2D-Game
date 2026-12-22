// Point d'entrée du rendu : enchaîne les couches dans le bon ordre.

import { VERSUS, WAVE_DURATION } from "../config.js";
import { ctx, resetTransform, view } from "../core/canvas.js";
import { camera, game, player, world } from "../core/state.js";
import { drawEnemies, drawProjectiles, drawSkillEffects } from "./entities.js";
import { drawPlayers, drawTeamPointers } from "./coop.js";
import { drawFloatingTexts, drawParticles, drawVisualEffects } from "./effects.js";
import { drawBolts, drawBossChests, drawFallers, drawHazards, drawTurrets } from "./hazards.js";
import { drawVortex, drawWeather } from "./mapEvents.js";
import {
  drawCursedShrines,
  drawGrid,
  drawMapBorder,
  drawMysteryBox,
  drawPickups,
  drawShrines,
} from "./world.js";
import { drawBeams, drawMines, drawSlashes } from "./sideWeapons.js";
import { drawAnomalyGround, drawAnomalyObjects, drawMerchants } from "./anomalies.js";
import { renderSplit } from "./versus.js";
import { drawRivalView } from "./rivalView.js";
import { rival } from "../systems/versusOnline.js";
import { versus } from "../systems/versus.js";
import { CARD_EFFECTS } from "../data/cardEffects.js";
import { applyPostFx } from "./postFx.js";
import { flashScale, shakeScale } from "../services/accessibility.js";

export { renderMenuBackground } from "./menuScene.js";

export function render() {
  const now = performance.now();
  resetTransform();
  ctx.clearRect(0, 0, view.width, view.height);
  if (versus.split) renderSplit(now, drawScene);
  else drawScene(now);
  if (versus.online && rival.view && versus.winner === null) drawRivalView(now);
  applyPostFx(); // halo lumineux, aberration aux gros chocs (Options > Effets visuels)
}

/** Une partie, dans la vue courante (l'écran entier, ou sa moitié en duel sur un écran). */
function drawScene(now) {
  ctx.save();
  const shake = game.screenShake * shakeScale(); // Options > Accessibilité
  ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawGrid();

  // Tout ce qui suit est dessiné directement en coordonnées monde.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawMapBorder();
  drawAnomalyGround(now); // verglas, portails : au sol, sous tout le reste
  drawMysteryBox();
  drawShrines(now);
  drawCursedShrines(now);
  drawMerchants(now);
  drawPickups();
  drawVortex(now);
  drawHazards(now); // au sol, sous les entités
  drawBossChests(now);
  drawTurrets(now);
  drawAnomalyObjects(now);
  drawMines(now);
  drawBeams(now);
  drawPlayers(now); // coop : toute l'équipe
  drawEnemies();
  drawProjectiles();
  drawSlashes();
  drawBolts();
  drawFallers(now); // astéroïdes, gouttes et étoiles qui tombent
  drawSkillEffects();
  drawParticles();
  drawVisualEffects();
  drawFloatingTexts();
  ctx.restore();

  if (game.flash) {
    ctx.globalAlpha = game.flash.alpha * flashScale();
    ctx.fillStyle = game.flash.color;
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.globalAlpha = 1;
  }

  drawWeather(now);
  if (game.hex?.type === "fog") drawFog();
  else if (player.blind) drawBlind();
  drawGoblinPointer(now);
  drawTeamPointers(now);
  // Sur petit écran, le minuteur du HUD suffit (évite le chevauchement).
  if (view.scale === 1 && !versus.split && !game.rush) drawWaveTimer();
  ctx.restore();
}

/** Duel : sort « brouillard » de l'adversaire, on ne voit plus qu'autour de son vaisseau. */
function drawFog() {
  const x = player.worldX - camera.x;
  const y = player.worldY - camera.y;
  const r = VERSUS.spell.fog.radius;
  const fade = Math.min(1, game.hex.ticks / 30); // se dissipe à la fin
  const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.3);
  g.addColorStop(0, "rgba(5, 2, 12, 0)");
  g.addColorStop(1, `rgba(5, 2, 12, ${0.985 * fade})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.width, view.height);
}

/** Carte corrompue « Furie aveugle » : on ne voit nettement qu'autour du vaisseau. */
function drawBlind() {
  const x = player.worldX - camera.x;
  const y = player.worldY - camera.y;
  const r = CARD_EFFECTS.blind.radius;
  const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.6);
  g.addColorStop(0, "rgba(20, 0, 8, 0)");
  g.addColorStop(1, "rgba(20, 0, 8, 0.9)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.width, view.height);
}

function drawWaveTimer() {
  const pct = Math.min(1, game.waveTimer / WAVE_DURATION);
  const x = view.width / 2 - 150;
  ctx.fillStyle = "#003344";
  ctx.fillRect(x, 55, 300, 6);
  ctx.fillStyle = "#00ffff";
  ctx.shadowBlur = 10;
  ctx.shadowColor = "#00ffff";
  ctx.fillRect(x, 55, 300 * pct, 6);
  ctx.shadowBlur = 0;
}

/** Flèche dorée au bord de l'écran qui pointe vers le Voleur doré quand il est hors champ. */
function drawGoblinPointer(now) {
  const g = world.enemies.find((e) => e.type === "goblin" && !e.dead);
  if (!g) return;
  const sx = g.x - camera.x;
  const sy = g.y - camera.y;
  const margin = 40;
  if (sx > 0 && sx < view.width && sy > 0 && sy < view.height) return;
  const cx = view.width / 2;
  const cy = view.height / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  // Point sur le bord de l'écran dans la direction du voleur
  const k = Math.min(
    (cx - margin) / Math.abs(Math.cos(a) || 1e-6),
    (cy - margin) / Math.abs(Math.sin(a) || 1e-6),
  );
  ctx.save();
  ctx.translate(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  ctx.rotate(a);
  ctx.globalAlpha = 0.7 + Math.sin(now / 120) * 0.3;
  ctx.fillStyle = "#ffd700";
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#ffd700";
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
