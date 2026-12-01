// Dessin de la traînée du vaisseau (skin) : ruban, particules, étincelles, anneaux, flammes, pixels, et
// les traînées exclusives du passe de saison (comète, braises, hexagones, éclairs) et de la maîtrise (lauriers). Celles-ci se passent
// de shadowBlur (lueur = forme plus large et transparente dessous, voir CLAUDE.md « Performances »).

import { TRAIL } from "../data/skins.js";

const TAU = Math.PI * 2;

/** Dessine une liste de points de traînée (voir systems/trail.js) sur le contexte `c`. */
export function drawTrail(c, points) {
  if (points.length === 0) return;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  if (points[0].style === "ribbon") drawRibbon(c, points);
  else for (const p of points) DRAWERS[p.style]?.(c, p, p.life / TRAIL.life);
  c.restore();
}

/** Ruban continu qui s'affine et s'efface vers la queue. */
function drawRibbon(c, points) {
  c.shadowBlur = 12;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.style !== "ribbon" || b.style !== "ribbon") continue;
    // Deux points trop éloignés (dash, nouvelle partie) : pas de trait entre eux
    if (Math.hypot(b.x - a.x, b.y - a.y) > b.size * 4) continue;
    const k = b.life / TRAIL.life;
    c.globalAlpha = k * 0.8;
    c.strokeStyle = b.color;
    c.shadowColor = b.color;
    c.lineWidth = Math.max(1, b.size * 0.7 * k);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
}

const DRAWERS = {
  dots(c, p, k) {
    c.globalAlpha = k;
    c.fillStyle = p.color;
    c.shadowBlur = 8;
    c.shadowColor = p.color;
    c.beginPath();
    c.arc(p.x, p.y, Math.max(0.5, p.size * 0.28 * k), 0, TAU);
    c.fill();
  },
  sparks(c, p, k) {
    const r = p.size * (0.15 + 0.3 * k);
    c.globalAlpha = k;
    c.strokeStyle = p.color;
    c.shadowBlur = 8;
    c.shadowColor = p.color;
    c.lineWidth = 1.5;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.seed * TAU + (1 - k) * 3);
    c.beginPath();
    c.moveTo(-r, 0);
    c.lineTo(r, 0);
    c.moveTo(0, -r);
    c.lineTo(0, r);
    c.stroke();
    c.restore();
  },
  rings(c, p, k) {
    c.globalAlpha = k * 0.7;
    c.strokeStyle = p.color;
    c.shadowBlur = 10;
    c.shadowColor = p.color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(p.x, p.y, p.size * (0.25 + (1 - k) * 0.9), 0, TAU);
    c.stroke();
  },
  flames(c, p, k) {
    const r = p.size * (0.2 + (1 - k) * 0.55);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = k * 0.55;
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, k > 0.6 ? "#ffffff" : p.color);
    g.addColorStop(0.45, p.color);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, TAU);
    c.fill();
    c.globalCompositeOperation = "source-over";
  },
  pixels(c, p, k) {
    const s = Math.max(1, Math.round(p.size * 0.3 * (0.4 + k * 0.6)));
    // Clignotement « glitch » : certains carrés disparaissent un instant
    if (k < 0.7 && Math.floor(p.life / 3 + p.seed * 7) % 4 === 0) return;
    c.globalAlpha = k;
    c.fillStyle = p.color;
    c.shadowBlur = 6;
    c.shadowColor = p.color;
    c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
  },
  // --- Traînées de saison ---
  comet(c, p, k) {
    c.shadowBlur = 0;
    const r = p.size * 0.35 * k;
    c.globalCompositeOperation = "lighter";
    c.fillStyle = p.color;
    c.globalAlpha = k * 0.25;
    c.beginPath();
    c.arc(p.x, p.y, r * 2.2, 0, TAU);
    c.fill();
    c.globalAlpha = k * 0.9;
    c.fillStyle = k > 0.7 ? "#ffffff" : p.color;
    c.beginPath();
    c.arc(p.x, p.y, Math.max(0.5, r * 0.7), 0, TAU);
    c.fill();
    c.globalCompositeOperation = "source-over";
  },
  embers(c, p, k) {
    c.shadowBlur = 0;
    const r = Math.max(0.6, p.size * 0.16 * (0.5 + k));
    const flicker = 0.6 + 0.4 * Math.sin(p.life * 0.9 + p.seed * 10);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = k * flicker;
    c.fillStyle = k > 0.5 ? "#ffd27a" : p.color;
    c.beginPath();
    c.arc(p.x, p.y - (1 - k) * 10, r, 0, TAU);
    c.fill();
    c.globalCompositeOperation = "source-over";
  },
  hex(c, p, k) {
    c.shadowBlur = 0;
    const r = p.size * (0.2 + (1 - k) * 0.45);
    c.globalAlpha = k * 0.8;
    c.strokeStyle = p.color;
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = p.seed * TAU + (1 - k) * 1.5 + (i * TAU) / 6;
      if (i === 0) c.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      else c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    }
    c.closePath();
    c.stroke();
  },
  bolt(c, p, k) {
    c.shadowBlur = 0;
    const r = p.size * 0.5;
    c.globalAlpha = k;
    c.strokeStyle = k > 0.6 ? "#ffffff" : p.color;
    c.lineWidth = 1.5 + k;
    c.beginPath();
    let x = p.x - r;
    c.moveTo(x, p.y);
    for (let i = 1; i <= 4; i++) {
      x += r / 2;
      const jag = (((p.seed * 997 + i * 31 + p.life) % 7) / 7 - 0.5) * r;
      c.lineTo(x, p.y + jag);
    }
    c.stroke();
  },
  // --- Traînée de maîtrise (premier héros au niveau 10, data/mastery.js) ---
  /** Paire de feuilles de laurier dorées, orientées dans le sens de la traînée, qui s'ouvrent en vieillissant. */
  laurels(c, p, k) {
    c.shadowBlur = 0;
    const dir = Math.atan2(p.vy, p.vx);
    const len = p.size * 0.32 * (0.6 + 0.4 * k);
    const open = 0.5 + (1 - k) * 0.5;
    c.fillStyle = k > 0.75 ? "#fff3c4" : p.color || "#ffb347";
    for (const side of [-1, 1]) {
      const a = dir + side * open;
      c.globalAlpha = k * 0.85;
      c.beginPath();
      c.ellipse(
        p.x + Math.cos(a) * len * 0.6,
        p.y + Math.sin(a) * len * 0.6,
        len * 0.6,
        len * 0.24,
        a,
        0,
        TAU,
      );
      c.fill();
    }
    c.globalAlpha = k * 0.3;
    c.beginPath();
    c.arc(p.x, p.y, len * 0.35, 0, TAU);
    c.fill();
  },
};
