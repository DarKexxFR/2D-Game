// Valeurs venues d'un autre appareil (duel, coop, lien) : jamais utilisées sans passer par ici.

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Nom de champ sans danger : `__proto__` et compagnie modifieraient tous les objets de la page. */
export const safeKey = (key) => !UNSAFE_KEYS.has(key);

/** Nombre fini entre `min` et `max` (0 par défaut), sinon `min`. */
export function safeNumber(value, max, min = 0) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

/** Pseudo reçu : du texte court, sans caractère de contrôle. */
export function safeName(value, max = 16) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : "";
}
