// Accessibilité (Options > Accessibilité) : flashs atténués, secousses de l'écran réglables, filtre pour les
// daltoniens (filtres SVG `#cb-…` de index.html posés sur le canvas du jeu par la classe du <body>) et contour
// blanc autour des tirs ennemis. Réglages dans services/settings.js, lus au rendu (rien ne change en jeu).

import { settings, onSettingsChange } from "./settings.js";

export const COLORBLIND_MODES = ["off", "protanopia", "deuteranopia", "tritanopia"];

/** Multiplicateur des secousses de l'écran (0 = aucune). */
export function shakeScale() {
  const v = Number(settings.screenShake);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
}

/** Multiplicateur des flashs plein écran (atténués à 20 % si « moins de flashs »). */
export function flashScale() {
  return settings.reduceFlashes ? 0.2 : 1;
}

/** Vrai si l'aberration chromatique et les grands éclairs doivent être coupés. */
export function reduceFlashes() {
  return !!settings.reduceFlashes;
}

/** Contour blanc autour des tirs ennemis (meilleure lisibilité). */
export function outlineEnemyShots() {
  return !!settings.enemyShotOutline;
}

/** Applique le filtre daltonien choisi (classe `cb-<mode>` du <body>, voir css/fx.css). */
export function initAccessibility() {
  onSettingsChange((s) => {
    const mode = COLORBLIND_MODES.includes(s.colorblind) ? s.colorblind : "off";
    for (const m of COLORBLIND_MODES) document.body.classList.toggle(`cb-${m}`, m === mode && m !== "off");
  });
}
