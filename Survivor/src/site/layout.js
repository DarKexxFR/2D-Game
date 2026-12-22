// Gabarit commun des pages du site (nouveautés, guides, installation, page anglaise) : en-tête, navigation,
// pied de page, balises de référencement. Les pages sont du HTML statique généré par `npm run pages`
// (scripts/build-pages.mjs), lisible sans JavaScript par les moteurs de recherche et les IA.

import { ICONS, ICON_GRID, iconName } from "../data/icons.js";

export const SITE = "https://last-pulse.com/";

/** Échappe un texte pour le HTML (contenu et attributs). */
export const esc = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Icône du jeu en SVG en ligne (mêmes tracés que dans le jeu), couleur facultative. */
export function iconSvg(name, color) {
  const { s, f } = ICONS[iconName(name)];
  const paths = [s && `<path class="s" d="${s}"/>`, f && `<path class="f" d="${f}"/>`]
    .filter(Boolean)
    .join("");
  const style = color ? ` style="color:${esc(color)}"` : "";
  return `<span class="ico"${style}><svg viewBox="0 0 ${ICON_GRID} ${ICON_GRID}" aria-hidden="true">${paths}</svg></span>`;
}

/** Identifiant de section dans une adresse (#boss-roi-slime) : minuscules sans accents. */
export const slug = (text) =>
  String(text)
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const NAV = {
  fr: [
    ["guide.html", "Guide"],
    ["guide-armes.html", "Armes"],
    ["guide-boss.html", "Boss"],
    ["bestiaire.html", "Bestiaire"],
    ["nouveautes.html", "Nouveautés"],
    ["installer.html", "Installer"],
  ],
  en: [
    ["en/", "Overview"],
    ["guide-armes.html", "Weapons (FR)"],
    ["guide-boss.html", "Bosses (FR)"],
  ],
};

const TEXT = {
  fr: {
    play: "JOUER GRATUITEMENT",
    home: "Accueil",
    legal: "Conditions générales · Confidentialité",
    other: ["en/", "English"],
    tagline: "Jeu de survie roguelike spatial, gratuit dans le navigateur",
    locale: "fr_FR",
  },
  en: {
    play: "PLAY FOR FREE",
    home: "Home",
    legal: "Terms · Privacy (FR)",
    other: ["", "Français"],
    tagline: "Free space roguelike survival game in your browser",
    locale: "en_US",
  },
};

/**
 * Page complète.
 * @param {{ lang: "fr" | "en", path: string, title: string, description: string, h1: string, lead: string,
 *   body: string, crumb: string, alternates?: Record<string, string>, jsonLd?: object[] }} page
 *   `path` = adresse depuis la racine du site ("guide-boss.html", "en/"), `alternates` = langue → path
 *   (balises hreflang, réciproques), `jsonLd` = nœuds schema.org en plus de la page et du fil d'Ariane.
 */
export function renderPage(page) {
  const t = TEXT[page.lang];
  const root = page.path.includes("/") ? "../" : "";
  const url = SITE + page.path;
  const link = (path) => root + path || "./";
  const nav = NAV[page.lang]
    .map(([path, label]) => {
      const current = path === page.path ? ' aria-current="page"' : "";
      return `<a href="${link(path)}"${current}>${esc(label)}</a>`;
    })
    .join("");
  const alternates = page.alternates
    ? Object.entries(page.alternates)
        .map(([lang, path]) => `    <link rel="alternate" hreflang="${lang}" href="${SITE + path}" />\n`)
        .join("")
    : "";
  const graph = [
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: page.title,
      description: page.description,
      inLanguage: page.lang,
      isPartOf: { "@type": "WebSite", name: "Last Pulse", url: SITE },
      about: { "@id": SITE + "#game" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Last Pulse", item: SITE },
        { "@type": "ListItem", position: 2, name: page.crumb, item: url },
      ],
    },
    ...(page.jsonLd || []),
  ];
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2)
    .replace(/</g, "\\u003c")
    .split("\n")
    .map((line) => "      " + line)
    .join("\n");
  const [otherPath, otherLabel] = t.other;

  return `<!doctype html>
<!-- Page générée par \`npm run pages\` (Survivor/src/site/) : ne pas modifier à la main. -->
<html lang="${page.lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${url}" />
${alternates}    <meta name="theme-color" content="#1a0b2e" />
    <link rel="icon" href="${root}favicon.ico" sizes="48x48" />
    <link rel="icon" type="image/svg+xml" href="${root}assets/logo-mark.svg" />
    <link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Last Pulse" />
    <meta property="og:locale" content="${t.locale}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}assets/screenshots/partie-large.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="stylesheet" href="${root}css/site.css" />
    <script type="application/ld+json">
${jsonLd}
    </script>
  </head>
  <body>
    <header class="site-top">
      <a class="site-brand" href="${link(page.lang === "en" ? "en/" : "")}">
        <img src="${root}assets/logo-mark.svg" alt="" width="32" height="32" />
        <span>LAST PULSE</span>
      </a>
      <nav class="site-nav" aria-label="${page.lang === "en" ? "Site" : "Pages du site"}">${nav}</nav>
    </header>
    <main>
      <nav class="site-crumb" aria-label="${page.lang === "en" ? "Breadcrumb" : "Fil d'Ariane"}">
        <a href="${link(page.lang === "en" ? "en/" : "")}">${t.home}</a> › <span>${esc(page.crumb)}</span>
      </nav>
      <h1>${esc(page.h1)}</h1>
      <p class="site-lead">${page.lead}</p>
      <p><a class="site-play" href="${link("")}">${t.play}</a></p>
${page.body}
    </main>
    <footer class="site-foot">
      <p>Last Pulse · ${esc(t.tagline)}</p>
      <p>
        <a href="${link("")}">${t.play}</a> · <a href="${link("bestiaire.html")}">Bestiaire</a> ·
        <a href="${link("legal.html")}">${t.legal}</a> · <a href="${link(otherPath)}" hreflang="${page.lang === "en" ? "fr" : "en"}">${otherLabel}</a>
      </p>
    </footer>
  </body>
</html>
`;
}
