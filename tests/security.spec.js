// Données hostiles : adversaire de duel, invité de coop, liens piégés, politique de contenu.
import { readFileSync } from "node:fs";
import { expect, test, withSave } from "./fixtures.js";

test.beforeEach(async ({ isMobile }) => test.skip(isMobile, "logique : une plateforme suffit"));

test("duel : un adversaire ne peut ni retirer de l'or ni casser la sauvegarde", async ({ page }) => {
  await withSave(page, { level: 30, gold: 5000, currentXp: 10, lastFreeChest: Date.now() });
  await page.goto("/");
  await expect(page.locator("#mainMenu")).toBeVisible();
  const play = (raw) =>
    page.evaluate(async (raw) => {
      const versus = await import("/src/systems/versus.js");
      const online = await import("/src/systems/versusOnline.js");
      const { game } = await import("/src/core/state.js");
      const { account } = await import("/src/services/storage.js");
      const main = { level: account.level, gold: account.gold };
      versus.startOnlineVersus({ role: "host" }, ["Moi", "Pirate"]);
      online.resetOnline();
      Object.assign(game, { totalRunXp: 0, runGold: 0, started: true, running: true });
      game.duelLog = { hp: [], marks: [], sent: 0, cast: 0, lastT: -1e9 };
      online.onNetMessage(JSON.parse(raw));
      Object.assign(game, { started: false, running: false });
      versus.stopVersus();
      const { s, x, g } = online.rival.final;
      return {
        before: main,
        gold: account.gold,
        xp: account.currentXp,
        level: account.level,
        final: { s, x, g },
      };
    }, raw);
  const negative = await play('{"t":"dead","s":0,"x":-5,"g":-999999}');
  expect(negative.final).toEqual({ s: 0, x: 0, g: 0 });
  expect(negative.gold).toBe(5000);
  for (const raw of ['{"t":"dead","s":0,"x":1e999,"g":1e999}', '{"t":"dead","s":0,"x":"9","g":"9"}']) {
    expect((await play(raw)).final).toEqual({ s: 0, x: 0, g: 0 });
  }
  const huge = await play('{"t":"dead","s":0,"x":1e15,"g":1e15}');
  expect(huge.final.g).toBeLessThanOrEqual(10_000);
  expect(huge.final.x).toBeLessThanOrEqual(400_000);
  // Partie normale : rien n'est rogné
  expect((await play('{"t":"dead","s":0,"x":120,"g":50}')).final).toEqual({ s: 0, x: 120, g: 50 });
});

test("récompenses : une valeur aberrante n'abîme jamais le compte", async ({ page }) => {
  await withSave(page, { level: 3, gold: 100, currentXp: 1, lastFreeChest: Date.now() });
  await page.goto("/");
  await expect(page.locator("#mainMenu")).toBeVisible();
  const after = await page.evaluate(async () => {
    const { account, addAccountRewards } = await import("/src/services/storage.js");
    for (const v of [NaN, Infinity, -50, "7", undefined]) addAccountRewards(v, v);
    return [account.level, account.gold, account.currentXp];
  });
  expect(after).toEqual([3, 100, 1]);
});

test("coop : un vaisseau piégé ne modifie pas les objets de la page", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { decodeSnapshot, encodeSnapshot } = await import("/src/utils/snapshot.js");
    let refused = false;
    try {
      decodeSnapshot(JSON.parse('{"roots":["__proto__"],"table":[["o",{"pirate":1}]]}'), { player: {} });
    } catch {
      refused = true;
    }
    const live = { player: {} };
    decodeSnapshot(
      JSON.parse('{"roots":["player"],"table":[["o",{"__proto__":{"$":1},"hp":5}],["o",{"pirate":1}]]}'),
      live,
    );
    const copy = { player: {} };
    decodeSnapshot(encodeSnapshot({ player: { a: [1, Infinity] } }), copy);
    return { refused, polluted: "pirate" in {}, own: "pirate" in live.player, hp: live.player.hp, copy };
  });
  expect(result).toEqual({
    refused: true,
    polluted: false,
    own: false,
    hp: 5,
    copy: { player: { a: [1, Infinity] } },
  });
});

for (const url of [
  "/#access_token=tok-pirate@x.test&refresh_token=r&expires_in=3600",
  "/?code=code-pirate@x.test",
]) {
  test(`lien piégé : aucune connexion non demandée (${url.slice(0, 8)})`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator("#mainMenu")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("survivor_auth"))).toBeNull();
    expect(page.url()).not.toContain("pirate");
  });
}

test("politique de contenu : le jeu, les statistiques et les guides marchent avec", async ({ page }) => {
  const policy = readFileSync(new URL("../Survivor/.htaccess", import.meta.url), "utf8").match(
    /Content-Security-Policy "([^"]+)"/,
  )[1];
  const blocked = [];
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && blocked.push(m.text()));
  await page.route(
    (url) => url.origin === "http://localhost:4173" && /(\/|\.html)$/.test(url.pathname),
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": policy },
      });
    },
  );
  for (const path of ["/legal.html", "/stats.html", "/bestiaire.html", "/guide.html", "/en/index.html"]) {
    await page.goto(path);
  }
  await page.goto("/");
  await page.locator("#btnPlay").click();
  await expect(page.locator("#ui")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(blocked).toEqual([]);
});
