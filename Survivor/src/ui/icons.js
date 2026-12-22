// Icônes néon dans le DOM : <span class="ico"><svg>…</svg></span>, taille = font-size,
// couleur = color (la lueur suit la couleur).

import { ICONS, ICON_GRID, iconName } from "../data/icons.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Crée une icône ; `color` facultatif (sinon couleur du texte parent). */
export function icon(name, color) {
  const span = document.createElement("span");
  span.className = "ico";
  if (color) span.style.color = color;
  const { s, f } = ICONS[iconName(name)];
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${ICON_GRID} ${ICON_GRID}`);
  svg.setAttribute("aria-hidden", "true");
  for (const [d, cls] of [
    [s, "s"],
    [f, "f"],
  ]) {
    if (!d) continue;
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", cls);
    path.setAttribute("d", d);
    svg.append(path);
  }
  span.append(svg);
  return span;
}

/**
 * Remplit un élément avec du texte suivi (ou précédé) d'une icône.
 * @template {Element} T
 * @param {T} node
 * @param {string} text
 * @param {string} name
 * @param {{ before?: boolean, color?: string }} [opts]
 */
export function setLabel(node, text, name, { before = false, color } = {}) {
  const parts = [document.createTextNode(text), icon(name, color)];
  if (before) parts.reverse();
  node.replaceChildren(...parts);
  return node;
}

/** Remplace chaque <i data-icon="nom"> statique de la page par l'icône correspondante. */
export function hydrateIcons(root = document) {
  for (const i of root.querySelectorAll(/** @type {"i"} */ ("i[data-icon]"))) {
    const ico = icon(i.dataset.icon, i.dataset.color);
    // Classes posées dans le HTML gardées (ex. .diff-lock : le cadenas de Cauchemar ne se cache qu'avec elle)
    if (i.classList.length) ico.classList.add(...i.classList);
    i.replaceWith(ico);
  }
}
