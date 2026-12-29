// Connexion facultative (Google, Discord ou code reçu par e-mail) via l'API d'authentification
// de Supabase, sans bibliothèque. On peut toujours jouer sans compte ; la connexion sert
// à retrouver sa progression sur tous ses appareils (voir services/accountSync.js).
//
// Google / Discord : redirection vers le service puis retour sur le jeu avec un code à usage unique (?code=...),
// échangé contre la session grâce à un secret resté sur cet appareil (PKCE). Une session posée directement dans
// l'URL (#access_token=...) est refusée : un lien piégé pourrait connecter le joueur au compte d'un autre.
// E-mail : Supabase envoie un code à 6 chiffres à saisir dans le jeu.

import { STORAGE_KEYS } from "../config.js";
import { authRequest, authUrl, isOnlineEnabled } from "./supabase.js";

const REFRESH_MARGIN_MS = 60_000; // on renouvelle la session une minute avant son expiration

/** Session courante : { accessToken, refreshToken, expiresAt, user: { id, email, provider } } ou null. */
let session = null;
const listeners = [];

export function onAuthChange(fn) {
  listeners.push(fn);
}

function setSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEYS.auth);
  } catch {}
  for (const fn of listeners) fn(session);
}

export function currentUser() {
  return session?.user ?? null;
}

/** Réponse de Supabase (verify, token, retour de Google ou Discord) → notre format de session. */
function toSession(data, user = data.user) {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    user: user && {
      id: user.id,
      email: user.email || "",
      provider: user.app_metadata?.provider || "email",
    },
  };
}

/**
 * Au démarrage : termine la connexion revenue de Google / Discord,
 * sinon celle enregistrée. Renvoie true si le joueur vient de se connecter par redirection.
 */
export async function initAuth() {
  try {
    session = JSON.parse(localStorage.getItem(STORAGE_KEYS.auth) || "null");
  } catch {
    session = null;
  }
  if (!isOnlineEnabled()) return false;
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  const error = query.get("error_description") || hash.get("error_description");
  const code = query.get("code");
  if (!code && !error && !hash.has("access_token")) return false;
  history.replaceState(null, "", location.pathname); // nettoie l'URL
  const verifier = takeVerifier();
  if (error) {
    console.warn("Connexion refusée :", error);
    return false;
  }
  if (!code || !verifier) {
    console.warn("Connexion ignorée : elle n'a pas été demandée depuis cet appareil");
    return false;
  }
  try {
    const res = await authRequest("token?grant_type=pkce", {
      method: "POST",
      body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    });
    setSession(toSession(await res.json()));
    return true;
  } catch (err) {
    console.warn("Connexion impossible :", err);
    return false;
  }
}

const base64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Secret de la connexion en cours, lu une seule fois. */
function takeVerifier() {
  try {
    const verifier = localStorage.getItem(STORAGE_KEYS.authPkce);
    localStorage.removeItem(STORAGE_KEYS.authPkce);
    return verifier;
  } catch {
    return null;
  }
}

/** Adresse de retour après Google, Discord ou un lien e-mail : la page du jeu elle-même. */
function returnUrl() {
  return location.origin + location.pathname;
}

/** Connexion par un service externe (« google », « discord ») activé dans Supabase. */
export async function signInWith(provider) {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  localStorage.setItem(STORAGE_KEYS.authPkce, verifier);
  const params = new URLSearchParams({
    provider,
    redirect_to: returnUrl(),
    code_challenge: base64Url(new Uint8Array(digest)),
    code_challenge_method: "s256",
  });
  location.assign(authUrl(`authorize?${params}`));
}

/** Envoie un code de connexion par e-mail (le compte est créé au besoin). */
export async function sendEmailCode(email) {
  await authRequest(`otp?redirect_to=${encodeURIComponent(returnUrl())}`, {
    method: "POST",
    body: JSON.stringify({ email, create_user: true }),
  });
}

/** Vérifie le code reçu par e-mail et ouvre la session. */
export async function verifyEmailCode(email, code) {
  const res = await authRequest("verify", {
    method: "POST",
    body: JSON.stringify({ type: "email", email, token: code }),
  });
  setSession(toSession(await res.json()));
}

/** Jeton valide pour appeler Supabase en tant que joueur (renouvelé si besoin), ou null. */
export async function getAccessToken() {
  if (!session) return null;
  if (Date.now() < session.expiresAt - REFRESH_MARGIN_MS) return session.accessToken;
  try {
    const res = await authRequest("token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    const data = await res.json();
    setSession({ ...toSession(data), user: session.user });
    return session.accessToken;
  } catch (err) {
    console.warn("Session expirée :", err);
    return null;
  }
}

/** Déconnexion : la progression reste sur l'appareil, seule la session est oubliée. */
export async function signOut() {
  const token = session?.accessToken;
  setSession(null);
  if (!token) return;
  try {
    await authRequest("logout", { method: "POST", token });
  } catch {}
}
