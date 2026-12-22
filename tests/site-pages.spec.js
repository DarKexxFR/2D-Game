// Pages du site lisibles sans JavaScript (guides, nouveautés, installation, page anglaise) : générées par
// `npm run pages` depuis les données du jeu (src/site/pages.js). Ces tests vérifient qu'elles sont à jour, bien
// balisées pour les moteurs de recherche, reliées entre elles et listées dans le sitemap.
import { expect, test } from "./fixtures.js";

const SITE = "https://last-pulse.com/";

/** Pages générées, d'après le module du jeu (chemin du fichier → HTML attendu). */
async function expectedPages(page) {
  await page.goto("/");
  return page.evaluate(async () => (await import("/src/site/pages.js")).buildPages());
}

test("les pages générées sont à jour avec les données du jeu", async ({ page, request }) => {
  const pages = await expectedPages(page);
  expect(Object.keys(pages).length).toBeGreaterThanOrEqual(6);
  for (const [file, html] of Object.entries(pages)) {
    const served = await (await request.get("/" + file)).text();
    expect(served, `${file} n'est pas à jour : lancer npm run pages`).toBe(html);
  }
});

test("chaque page est balisée pour le référencement et lisible sans JavaScript", async ({
  page,
  request,
}) => {
  const pages = await expectedPages(page);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const [file, html] of Object.entries(pages)) {
    const path = file.replace(/index\.html$/, "");
    expect(html).toContain(`<link rel="canonical" href="${SITE}${path}" />`);
    expect(html).toMatch(/<title>[^<]{20,}<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]{80,}" \/>/);
    expect(html).toMatch(/<h1>[^<]+<\/h1>/);
    expect(html).not.toContain("<script src");
    expect(html).not.toContain("undefined");
    const [, json] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const graph = JSON.parse(json)["@graph"];
    expect(graph[0]["@type"]).toBe("WebPage");
    expect(graph[0].about["@id"]).toBe(SITE + "#game");
    expect(sitemap, `${file} absent du sitemap`).toContain(`<loc>${SITE}${path}</loc>`);
  }
  // Le JSON-LD du jeu porte l'identifiant auquel les pages renvoient
  expect(await (await request.get("/")).text()).toContain(`"@id": "${SITE}#game"`);
});

test("les liens internes des pages mènent à de vrais fichiers", async ({ page, request }) => {
  const pages = await expectedPages(page);
  const checked = new Set();
  for (const [file, html] of Object.entries(pages)) {
    const base = new URL(file, "http://localhost/");
    for (const [, href] of html.matchAll(/(?:href|src)="([^"#]+)/g)) {
      if (/^https?:/.test(href)) continue;
      const target = new URL(href, base).pathname;
      if (checked.has(target)) continue;
      checked.add(target);
      expect((await request.get(target)).ok(), `${file} → ${href}`).toBe(true);
    }
  }
});

test("les guides couvrent toutes les armes et tous les boss", async ({ page, request }) => {
  await page.goto("/");
  const names = await page.evaluate(async () => {
    const { WEAPONS } = await import("/src/data/items.js");
    const { SIDE_WEAPONS } = await import("/src/data/sideWeapons.js");
    const { BESTIARY } = await import("/src/data/bestiary.js");
    const { ENEMY_NAMES } = await import("/src/data/enemies.js");
    const { CHANGELOG } = await import("/src/data/changelog.js");
    return {
      weapons: [...Object.values(WEAPONS), ...Object.values(SIDE_WEAPONS)].map((w) => w.name),
      bosses: Object.keys(BESTIARY)
        .filter((t) => BESTIARY[t].group === "boss")
        .map((t) => ENEMY_NAMES[t]),
      news: CHANGELOG.map((e) => e.id),
    };
  });
  const text = async (file) =>
    (await (await request.get(file)).text()).replaceAll("&quot;", '"').replaceAll("&amp;", "&");
  const weapons = await text("/guide-armes.html");
  for (const name of names.weapons) expect(weapons).toContain(name);
  const bosses = await text("/guide-boss.html");
  for (const name of names.bosses) expect(bosses).toContain(name);
  const news = await text("/nouveautes.html");
  for (const id of names.news) expect(news).toContain(`id="${id}"`);
});

test("la page anglaise et l'accueil se déclarent l'un l'autre (hreflang)", async ({ request }) => {
  for (const path of ["/", "/en/"]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<link rel="alternate" hreflang="fr" href="${SITE}" />`);
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${SITE}en/" />`);
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}" />`);
  }
  const en = await (await request.get("/en/")).text();
  expect(en).toContain('<html lang="en">');
  expect(en).toContain("bullet heaven");
});

test("l'accueil du jeu renvoie vers le guide et les nouveautés", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home-links a.home-guide")).toHaveAttribute("href", "guide.html");
  await expect(page.locator(".home-links a.home-news")).toHaveAttribute("href", "nouveautes.html");
  await expect(page.locator(".home-links a.home-guide")).toBeVisible();
});
