// Génère les pages du site lisibles sans JavaScript (nouveautés, guides, installation, page anglaise) à partir
// des données du jeu : `npm run pages`. Les modules du jeu tournent dans Chromium (Playwright, déjà là pour les
// tests), car certaines données (évolutions d'armes) dépendent de modules du navigateur. tests/site-pages.spec.js
// vérifie que les fichiers écrits sont à jour.
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "Survivor");
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
};

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  const file = join(ROOT, path || "index.html");
  if (!file.startsWith(ROOT) || !(await stat(file).catch(() => null))?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route(/supabase|googleapis|gstatic/, (route) => route.abort());
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  const pages = await page.evaluate(async () => (await import("/src/site/pages.js")).buildPages());
  for (const [name, html] of Object.entries(pages)) {
    const file = join(ROOT, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
    console.log(`Écrit : Survivor/${name}`);
  }
} finally {
  await browser.close();
  server.close();
}
