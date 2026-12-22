// Essaim de la Myriade (systems/swarm.js) : petits drones en losange, trait de vitesse quand ils foncent,
// halo plus vif pendant la frénésie. Tirs alliés : alpha × allyAlpha() ; jamais de shadowBlur (jusqu'à 7 drones).

import { ctx } from "../core/canvas.js";
import { player } from "../core/state.js";
import { allyAlpha } from "./allyAlpha.js";
import { fillCircle } from "./draw.js";

export function drawSwarm(now) {
  const s = player.swarm;
  if (!s?.drones.length) return;
  const color = player.hero?.color || "#c6ff3d";
  const alpha = allyAlpha();
  const frenzy = s.frenzy > 0;
  for (let i = 0; i < s.drones.length; i++) {
    const d = s.drones[i];
    const a = d.state === 1 ? Math.atan2(d.ty - d.y, d.tx - d.x) : now / 300 + i;
    ctx.globalAlpha = alpha * (frenzy ? 0.45 : 0.25);
    fillCircle(d.x, d.y, frenzy ? 9 : 7, color);
    if (d.state === 1) {
      // Trait de vitesse derrière le drone qui fonce
      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - Math.cos(a) * 16, d.y - Math.sin(a) * 16);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
