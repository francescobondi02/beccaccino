import { test, expect } from "@playwright/test";
import { cardsOf, gameState, tablePlayers, withCurrentServerTime } from "./helpers/gameState";

const hand = cardsOf("coppe", ["asso", "due", "tre", "quattro", "cinque", "sei", "sette", "fante", "cavallo", "re"]);
const room = {
  id: 1, code: "ROOM", started: false, finished: false, isPractice: false, botTier: null, pausedAt: null,
  players: tablePlayers().map((player) => ({
    id: player.userId, userId: player.userId, seat: player.seat, team: player.team,
    isReady: false, botModel: null, abandonedAt: null, user: { id: player.userId, username: player.username },
  })),
};

let socketsDown = false;
test.beforeEach(async ({ page }) => {
  socketsDown = false;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.routeWebSocket(/\/socket\.io\//, (socket) => {
    if (socketsDown) return;
    socket.send('0{"sid":"pwa-test","upgrades":[],"pingInterval":60000,"pingTimeout":60000}');
    socket.onMessage((message) => {
      if (message === "40") socket.send('40{"sid":"pwa-test"}');
    });
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const responses: Record<string, unknown> = {
      "/api/users/me": { id: 1, username: "GiuliaConUnNomeMoltoLungo" },
      "/api/rooms/available": { availableRooms: [room], activeGames: [] },
      "/api/rooms/ROOM": room,
      "/api/users/me/stats": { totalGames: 4, wins: 2, winRate: 50, totalPoints: 80, recentGames: [] },
      "/api/users/leaderboard": { leaderboard: tablePlayers().map((player) => ({ username: player.username, totalGames: 4, wins: 2, winRate: 50, totalPoints: 80 })) },
      "/api/games/ROOM/state": withCurrentServerTime(gameState({
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: [] },
      })),
    };
    if (!(path in responses)) throw new Error(`Unexpected fixture request: ${path}`);
    await route.fulfill({ json: responses[path] });
  });
});

for (const viewport of [
  { width: 320, height: 720 }, { width: 390, height: 844 }, { width: 768, height: 1024 },
  { width: 844, height: 390 }, { width: 1440, height: 900 },
]) {
  test(`responsive routes at ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    for (const path of ["/", "/lobby", "/practice", "/room/ROOM", "/profile", "/leaderboard", "/game/ROOM"]) {
      await page.goto(path);
      if (path === "/game/ROOM") {
        await expect(page.getByTestId("player-hand").locator("button")).toHaveCount(10);
        await page.getByTestId("player-hand").locator("button").first().click();
        await expect(page.getByRole("button", { name: "Niente", exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Niente", exact: true })).toHaveCSS("opacity", "1");
      } else {
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      for (const control of await page.locator("button:visible, input:visible").all()) {
        const bounds = await control.boundingBox();
        if (!bounds) continue;
        expect(bounds.x, `${path}: control left`).toBeGreaterThanOrEqual(-1);
        expect(bounds.x + bounds.width, `${path}: control right`).toBeLessThanOrEqual(viewport.width + 1);
      }
      await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll("/", "-") || "home"}.png`), fullPage: true });
    }
    await page.route("**/api/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(gameState({
      myHand: hand.slice(1),
      trick: { number: 1, cards: hand.slice(0, 4).map((card, index) => ({ ...card, userId: index + 1, signal: null })) },
      lastTrick: {
        roundNumber: 1, trickNumber: 1, winnerUserId: 3, onTableUntil: new Date(Date.now() - 20_000).toISOString(),
        cards: hand.slice(0, 4).map((card, index) => ({ ...card, userId: index + 1, signal: null })),
      },
    })) }));
    await page.goto("/game/ROOM");
    const cards = page.locator('[data-testid^="table-card-position"]');
    await expect(cards).toHaveCount(4);
    const bounds = await cards.evaluateAll((elements) => elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, right: rect.right, y: rect.y, bottom: rect.bottom };
    }));
    for (const card of bounds) {
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.right).toBeLessThanOrEqual(viewport.width);
    }
    for (let index = 0; index < bounds.length; index++) {
      for (const other of bounds.slice(index + 1)) {
        const card = bounds[index];
        expect(card.right <= other.x || other.right <= card.x || card.bottom <= other.y || other.bottom <= card.y).toBe(true);
      }
    }
    await page.screenshot({ path: testInfo.outputPath("played-cards.png"), fullPage: true });
    await page.getByRole("button", { name: "Ultima presa", exact: true }).click();
    const lastTrick = page.getByRole("dialog", { name: "Ultima presa" });
    await expect(lastTrick).toBeVisible();
    expect(await lastTrick.getByRole("list").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await lastTrick.screenshot({ path: testInfo.outputPath("last-trick.png") });
  });
}

test("production PWA installs its shell without caching private responses", async ({ page, context }) => {
  test.skip(process.env.E2E_PWA !== "true", "Requires production preview: E2E_PWA=true");
  await page.goto("/");
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.headers()["content-type"]).toContain("manifest");
  expect(await manifest.json()).toMatchObject({ display: "standalone", scope: "/", start_url: "/" });
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    return (await Promise.all(keys.map(async (key) => (await (await caches.open(key)).keys()).map((request) => request.url)))).flat();
  });
  expect(cached.some((url) => url.endsWith("/offline.html"))).toBe(true);
  expect(cached.some((url) => url.includes("/api/") || url.includes("/socket.io"))).toBe(false);
  await context.setOffline(true);
  await page.goto("/game/ROOM");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("CONNESSIONE");
  await expect(page.getByRole("button", { name: "Riprova" })).toBeVisible();
});

const phones = [
  { width: 844, height: 390 }, { width: 667, height: 375 }, { width: 932, height: 430 }, { width: 740, height: 360 },
];
// iPhone in landscape: the Dynamic Island takes the left edge, the home indicator the bottom.
const island = { left: 59, right: 59, bottom: 21 };
const withIsland = (page: import("@playwright/test").Page) =>
  page.addStyleTag({ content: `:root { --safe-l: ${island.left}px; --safe-r: ${island.right}px; --safe-b: ${island.bottom}px; }` });
const outsideSafeArea = (page: import("@playwright/test").Page, bottom: boolean) => page.evaluate(({ island, bottom }) =>
  [...document.querySelectorAll<HTMLElement>("button, input, a, [data-testid^=player-seat], [data-testid^=table-card], [role=dialog]")]
    .filter((element) => element.getClientRects().length && !element.matches(".club-skip, .new-game-scrim") && getComputedStyle(element).visibility !== "hidden")
    .map((element) => ({ name: element.getAttribute("aria-label") ?? element.dataset.testid ?? element.textContent?.trim().slice(0, 20), rect: element.getBoundingClientRect() }))
    .filter(({ rect }) => rect.width > 0 && (rect.left < island.left - 1 || rect.right > window.innerWidth - island.right + 1 || (bottom && rect.bottom > window.innerHeight - island.bottom + 1)))
    .map(({ name, rect }) => `${name}: ${Math.round(rect.left)}-${Math.round(rect.right)} ${Math.round(rect.bottom)}`),
{ island, bottom });
const touchScroll = async (page: import("@playwright/test").Page, distance: number) => {
  const client = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  await client.send("Input.synthesizeScrollGesture", { x: width / 2, y: height / 2, yDistance: -distance, gestureSourceType: "touch", speed: 1200 });
};
// A real finger: start, move in steps, optionally hold, lift.
const touchDrag = async (page: import("@playwright/test").Page, from: { x: number; y: number }, to: { x: number; y: number }, hold?: () => Promise<void>) => {
  const client = await page.context().newCDPSession(page);
  const send = (type: string, point?: { x: number; y: number }) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [{ x: point.x, y: point.y, id: 1 }] : [] });
  await send("touchStart", from);
  for (let step = 1; step <= 8; step++) {
    await send("touchMove", { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 });
  }
  await hold?.();
  await send("touchEnd");
};
const mockGame = (page: import("@playwright/test").Page, overrides: Parameters<typeof gameState>[0]) =>
  page.route("**/api/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(gameState(overrides)) }));
const fits = (page: import("@playwright/test").Page) => page.evaluate(() => {
  window.scrollTo(0, 200);
  return {
    scrolls: window.scrollY > 0 || document.documentElement.scrollHeight > window.innerHeight || document.documentElement.scrollWidth > window.innerWidth,
    outside: [...document.querySelectorAll<HTMLElement>("button, [data-testid^=player-seat], [data-testid^=table-card], [role=dialog]")]
      .filter((element) => element.getClientRects().length)
      .map((element) => ({ name: element.getAttribute("aria-label") ?? element.dataset.testid ?? element.textContent?.trim().slice(0, 20), rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.left < -1 || rect.top < -1 || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1)
      .map(({ name, rect }) => `${name}: ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.right)},${Math.round(rect.bottom)}`),
  };
});

for (const viewport of phones) {
  test.describe(`phone landscape ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("home fits one screen like the native app", async ({ page }, testInfo) => {
      await page.goto("/");
      await expect(page.getByTestId("hero-primary-action")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("home.png") });
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
    });

    test("table and signal picker fit without scrolling", async ({ page }, testInfo) => {
      await mockGame(page, {
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: [] },
      });
      await page.goto("/game/ROOM");
      await expect(page.getByTestId("player-hand").locator("button")).toHaveCount(10);
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
      await page.getByTestId("player-hand").locator("button").nth(4).click();
      await expect(page.getByRole("button", { name: "Niente", exact: true })).toHaveCSS("opacity", "1");
      await page.screenshot({ path: testInfo.outputPath("signals.png") });
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
    });

    test("table with played cards fits without scrolling", async ({ page }, testInfo) => {
      await mockGame(page, {
        myHand: hand.slice(1), playableCards: hand.slice(1), turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: hand.slice(0, 3).map((card, index) => ({ ...card, userId: index + 2, signal: null })) },
      });
      await page.goto("/game/ROOM");
      await expect(page.getByTestId("player-hand").locator("button")).toHaveCount(9);
      await page.screenshot({ path: testInfo.outputPath("played.png") });
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
    });

    test("Gioca scrolls with a finger and the + fans out three ways to play", async ({ page }, testInfo) => {
      const rooms = Array.from({ length: 8 }, (_, index) => ({ ...room, id: 10 + index, code: `AB${index}CDE` }));
      await page.route("**/api/rooms/available", (route) => route.fulfill({
        json: { availableRooms: rooms, activeGames: [{ ...room, id: 99, code: "MIATAV", started: true }] },
      }));
      await page.goto("/lobby");
      await withIsland(page);
      await expect(page.getByText("MIATAV")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
      for (let swipe = 0; swipe < 4; swipe++) await touchScroll(page, 900);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
      await expect(page.getByText("AB7CDE")).toBeInViewport();
      await page.screenshot({ path: testInfo.outputPath("gioca-scrolled.png") });

      await page.getByRole("button", { name: "Nuova partita" }).click();
      for (const name of ["Crea una stanza", "Allenati con i bot", "Entra con un codice"]) await expect(page.getByRole("button", { name })).toBeVisible();
      await page.waitForTimeout(700);
      await page.screenshot({ path: testInfo.outputPath("gioca-fab.png") });
      expect(await outsideSafeArea(page, true)).toEqual([]);
      await page.getByRole("button", { name: "Entra con un codice" }).click();
      const code = page.locator(".new-game-fab").getByLabel("Codice stanza");
      await code.fill("abc123");
      await expect(code).toHaveValue("ABC123");
      await page.screenshot({ path: testInfo.outputPath("gioca-code.png") });
      expect(await outsideSafeArea(page, true)).toEqual([]);
    });

    test("waiting room is one screen and keeps clear of the Dynamic Island", async ({ page }, testInfo) => {
      for (const path of ["/room/ROOM", "/practice"]) {
        await page.goto(path);
        await withIsland(page);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll("/", "-")}.png`) });
        expect(await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: window.innerHeight })), path).toEqual({ h: viewport.height, w: viewport.height });
        expect(await outsideSafeArea(page, true), path).toEqual([]);
      }
    });

    test("every screen keeps clear of the Dynamic Island", async ({ page }) => {
      for (const path of ["/", "/lobby", "/profile", "/leaderboard", "/game/ROOM"]) {
        await page.goto(path);
        await withIsland(page);
        await page.waitForTimeout(150);
        expect(await outsideSafeArea(page, path === "/" || path.startsWith("/game")), path).toEqual([]);
      }
    });

    test("other screens never overflow sideways", async ({ page }, testInfo) => {
      for (const path of ["/lobby", "/practice", "/room/ROOM", "/profile", "/leaderboard"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll("/", "-")}.png`) });
        expect(await page.evaluate(() => ({
          page: document.documentElement.scrollWidth <= window.innerWidth,
          cut: [...document.querySelectorAll("button, input, a")].filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.left < -1 || rect.right > window.innerWidth + 1);
          }).length,
        })), path).toEqual({ page: true, cut: 0 });
      }
    });

    test("dragging a card onto the table plays it, a short drag springs back, tap-tap works", async ({ page }) => {
      const plays: unknown[] = [];
      await page.route("**/api/games/ROOM/cards", async (route) => {
        plays.push(route.request().postDataJSON());
        await route.fulfill({ json: withCurrentServerTime(gameState({ myHand: hand.slice(1), playableCards: hand.slice(1), trick: { number: 1, cards: [] } })) });
      });
      await mockGame(page, {
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: [{ ...hand[9], userId: 4, signal: null }] },
      });
      await page.goto("/game/ROOM");
      const card = page.getByTestId("hand-card-coppe-sette");
      await expect(card).toBeVisible();
      const box = (await card.boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];

      // Too short: the card returns and nothing is sent.
      await touchDrag(page, { x, y }, { x, y: y - 30 }, async () => { await expect(page.locator(".arcade-drop-zone")).toBeVisible(); });
      await expect(card).not.toHaveAttribute("data-dragging", "true");
      await expect.poll(() => card.evaluate((element) => (element as HTMLElement).style.translate)).toBe("");
      expect(plays).toEqual([]);

      // Far enough: played at once, without a signal.
      await touchDrag(page, { x, y }, { x: x + 20, y: y - 140 });
      await expect.poll(() => plays.length).toBe(1);
      expect(plays[0]).toMatchObject({ suit: "coppe", value: "sette", signal: null });
    });

    test("holding a card changes nothing, and dragging it while leading offers the signals", async ({ page }) => {
      const plays: unknown[] = [];
      await page.route("**/api/games/ROOM/cards", async (route) => {
        plays.push(route.request().postDataJSON());
        await route.fulfill({ json: withCurrentServerTime(gameState({ myHand: hand.slice(1), playableCards: hand.slice(1), trick: { number: 1, cards: [] } })) });
      });
      await mockGame(page, {
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: [] },
      });
      await page.goto("/game/ROOM");
      const card = page.getByTestId("hand-card-coppe-sette");
      const box = (await card.boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const picker = page.getByRole("group", { name: /Vuoi dichiarare un segnale/ });

      // Holding still neither zooms the card nor plays it.
      const client = await page.context().newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
      await page.waitForTimeout(500);
      await expect(page.locator(".card-zoom")).toHaveCount(0);
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

      // Dropping the card on the table while leading selects it and offers the signals, it does not play it.
      await touchDrag(page, { x, y }, { x: x + 20, y: y - 140 }, async () => {
        await expect(page.locator(".arcade-drop-zone")).toContainText("SEGNALE");
        await expect(picker).toBeHidden();
      });
      await expect(picker).toBeVisible();
      await expect(card).toHaveAttribute("aria-pressed", "true");
      expect(plays).toEqual([]);

      await page.getByTestId("signal-option-busso").click();
      await expect.poll(() => plays.length).toBe(1);
      expect(plays[0]).toMatchObject({ suit: "coppe", value: "sette", signal: "busso" });
    });

    test("tap selects, second tap plays", async ({ page }) => {
      const plays: unknown[] = [];
      await page.route("**/api/games/ROOM/cards", async (route) => {
        plays.push(route.request().postDataJSON());
        await route.fulfill({ json: withCurrentServerTime(gameState({ myHand: hand.slice(1), playableCards: hand.slice(1) })) });
      });
      await mockGame(page, {
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        trick: { number: 1, cards: [{ ...hand[9], userId: 4, signal: null }] },
      });
      await page.goto("/game/ROOM");
      const card = page.getByTestId("hand-card-coppe-sette");
      await card.tap();
      await expect(card).toHaveAttribute("aria-pressed", "true");
      expect(plays).toEqual([]);
      await card.tap();
      await expect.poll(() => plays.length).toBe(1);
    });

    test("screens stack like the native app and the left edge swipes back", async ({ page }, testInfo) => {
      await page.goto("/");
      await page.getByTestId("hero-primary-action").click();
      // Both screens are on stage while the new one pushes in.
      await expect.poll(() => page.locator(".screen").count()).toBe(2);
      await page.screenshot({ path: testInfo.outputPath("push-mid.png") });
      await expect(page).toHaveURL(/\/lobby$/);
      await expect.poll(() => page.locator(".screen").count()).toBe(1);

      // A short drag from the edge springs back.
      await touchDrag(page, { x: 6, y: 200 }, { x: 60, y: 204 });
      await page.waitForTimeout(500);
      await expect(page).toHaveURL(/\/lobby$/);
      expect(await page.locator(".screen").evaluate((element) => getComputedStyle(element.parentElement!).transform)).toBe("none");

      // A long one goes back to the home page.
      await touchDrag(page, { x: 6, y: 200 }, { x: viewport.width * 0.7, y: 204 });
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByTestId("hero-primary-action")).toBeVisible();
      await expect.poll(() => page.locator(".screen").count()).toBe(1);
    });

    test("the table and the waiting room cannot be swiped away", async ({ page }) => {
      await mockGame(page, { myHand: hand, playableCards: [], turn: null });
      for (const path of ["/room/ROOM", "/game/ROOM"]) {
        await page.goto(path);
        await page.waitForTimeout(400);
        await touchDrag(page, { x: 6, y: 200 }, { x: viewport.width * 0.7, y: 204 });
        await page.waitForTimeout(400);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
      }
    });

    test("the connection notice never blocks the game menu", async ({ page }) => {
      socketsDown = true;
      const posts: string[] = [];
      await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        if (route.request().method() === "POST") { posts.push(path); return route.fulfill({ json: {} }); }
        route.fulfill({ json: path.endsWith("/me") ? { id: 1, username: "Giulia" } : withCurrentServerTime(gameState({
          isPractice: true, myHand: hand, playableCards: hand, trick: { number: 1, cards: [] },
          turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        })) });
      });
      await page.goto("/game/ROOM");
      await expect(page.locator(".connection-banner")).toBeVisible();
      const menu = (await page.getByTestId("game-menu-button").boundingBox())!;
      const point = { x: menu.x + menu.width / 2, y: menu.y + menu.height / 2 };
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid=game-menu-button]") !== null, point)).toBe(true);
      await page.touchscreen.tap(point.x, point.y);
      await expect(page.getByRole("menu")).toBeVisible();
      await page.waitForTimeout(150); // the menu is placed on its first frame
      const item = (await page.getByTestId("pause-practice-button").boundingBox())!;
      await page.touchscreen.tap(item.x + item.width / 2, item.y + item.height / 2);
      await expect(page.getByRole("alertdialog")).toBeVisible();
      const confirm = (await page.getByRole("alertdialog").getByRole("button").last().boundingBox())!;
      await page.touchscreen.tap(confirm.x + confirm.width / 2, confirm.y + confirm.height / 2);
      await expect.poll(() => posts.some((path) => path.endsWith("/pause"))).toBe(true);
    });

    test("the briscola is the suit only, never a card", async ({ page }) => {
      await mockGame(page, { myHand: hand, playableCards: hand, trick: { number: 1, cards: [] }, turn: null });
      await page.goto("/game/ROOM");
      const panel = page.getByTestId("briscola-panel");
      await expect(panel.locator("img")).toHaveCount(1);
      await expect(panel.locator("img")).toHaveAttribute("src", /\/images\/semi\/spade_seme\.png/);
    });

    test("an open table is clickable all over, not only on its button", async ({ page }) => {
      const open = { ...room, id: 21, code: "OPEN77", players: room.players.slice(0, 2) };
      await page.route("**/api/rooms/available", (route) => route.fulfill({ json: { availableRooms: [open], activeGames: [] } }));
      const joined: string[] = [];
      await page.route("**/api/rooms/OPEN77/join", (route) => { joined.push("OPEN77"); return route.fulfill({ json: { ...open, code: "OPEN77" } }); });
      await page.route("**/api/rooms/OPEN77", (route) => route.fulfill({ json: open }));
      await page.goto("/lobby");
      const row = page.getByRole("article", { name: "Stanza OPEN77" });
      await expect(row).toBeVisible();
      const box = (await row.boundingBox())!;
      // A tap on the code, far from the "Entra" button.
      await page.touchscreen.tap(box.x + 40, box.y + box.height / 2);
      await expect.poll(() => joined.length).toBe(1);
    });

    test("going back and returning to a screen does not replay or reload it", async ({ page }) => {
      await page.goto("/profile");
      await expect(page.getByRole("heading", { name: "I tuoi numeri." })).toBeVisible();
      await page.getByRole("button", { name: "Indietro" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator(".screen")).toHaveCount(1);
      // The landing page you go back to is already there: no entrance fade.
      expect(await page.locator(".club-hero-copy").evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
      await page.goto("/lobby");
      await page.getByRole("button", { name: "Menu account" }).tap();
      await page.getByRole("menuitem", { name: /Profilo/ }).tap();
      // Cached numbers: no skeleton and no entrance animation on the second visit.
      await expect(page.getByRole("heading", { name: "I tuoi numeri." })).toBeVisible();
      await expect(page.getByRole("status", { name: "Caricamento statistiche" })).toHaveCount(0);
    });

    test("last trick and game menu stay on screen", async ({ page }) => {
      await mockGame(page, {
        myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
        lastTrick: {
          roundNumber: 1, trickNumber: 1, winnerUserId: 3, onTableUntil: new Date(Date.now() - 20_000).toISOString(),
          cards: hand.slice(0, 4).map((card, index) => ({ ...card, userId: index + 1, signal: null })),
        },
      });
      await page.goto("/game/ROOM");
      await page.getByRole("button", { name: "Ultima presa", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Ultima presa" });
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
      await page.keyboard.press("Escape");
      await page.getByTestId("game-menu-button").click();
      await expect(page.getByRole("menuitem").first()).toBeVisible();
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
    });

    test("briscola dialog fits without inner scrolling", async ({ page }, testInfo) => {
      await mockGame(page, {
        status: "choosing_briscola", myHand: hand, playableCards: [],
        round: { number: 1, callerUserId: 1, briscola: null, cricca: false, deal: null },
        turn: { userId: 1, phase: "choose_briscola", startedAt: new Date().toISOString(), deadline: null },
      });
      await page.goto("/game/ROOM");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("briscola.png") });
      expect(await dialog.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
      expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
    });
  });
}

test("manifest allows any orientation", async ({ page }) => {
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(await manifest.json()).toMatchObject({ orientation: "any" });
});

test.describe("phone portrait table", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the signal bubbles float above the hand without moving the table", async ({ page }, testInfo) => {
    await mockGame(page, {
      myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
      trick: { number: 1, cards: [] },
    });
    await page.goto("/game/ROOM");
    const cards = page.getByTestId("player-hand").locator("button");
    await expect(cards).toHaveCount(10);
    await page.screenshot({ path: testInfo.outputPath("portrait-table.png") });
    await page.waitForTimeout(500);
    const before = await page.getByTestId("player-hand").boundingBox();
    await cards.nth(4).click();
    const picker = page.getByRole("group", { name: /Vuoi dichiarare un segnale/ });
    await expect(picker).toBeVisible();
    await page.waitForTimeout(900);
    await page.screenshot({ path: testInfo.outputPath("portrait-signals.png") });
    expect(await page.getByTestId("player-hand").boundingBox()).toEqual(before);
    const bounds = await picker.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(before!.y + 1);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
    expect(await fits(page)).toEqual({ scrolls: false, outside: [] });
  });

  test("sliding a finger over the hand lifts the card under it and release selects it", async ({ page }, testInfo) => {
    await mockGame(page, {
      myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
      trick: { number: 1, cards: [] },
    });
    await page.goto("/game/ROOM");
    const cards = page.getByTestId("player-hand").locator("button");
    await expect(cards).toHaveCount(10);
    const first = (await cards.first().boundingBox())!;
    const last = (await cards.last().boundingBox())!;
    const y = first.y + first.height / 2;
    await touchDrag(page, { x: first.x + 10, y }, { x: last.x + 20, y }, async () => {
      const lifted = page.locator(".hand-card-scrub");
      await expect(lifted).toHaveCount(1);
      await expect(lifted).toHaveAttribute("data-testid", "hand-card-coppe-re");
      await page.screenshot({ path: testInfo.outputPath("portrait-scrub.png") });
    });
    await expect(page.locator(".hand-card-scrub")).toHaveCount(0);
    await expect(page.getByTestId("hand-card-coppe-re")).toHaveAttribute("aria-pressed", "true");
  });

  test("the four played cards are fully visible and do not overlap", async ({ page }, testInfo) => {
    await mockGame(page, {
      myHand: hand.slice(1), playableCards: [], turn: { userId: 2, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
      trick: { number: 1, cards: [hand[0], hand[1], hand[2], hand[3]].map((card, index) => ({ ...card, userId: [2, 3, 4, 1][index], signal: index === 1 ? "busso" : null })) },
    });
    await page.goto("/game/ROOM");
    const cards = page.locator('[data-testid^="table-card-position"]');
    await expect(cards).toHaveCount(4);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: testInfo.outputPath("portrait-played.png") });
    const boxes = await cards.evaluateAll((elements) => elements.map((element) => {
      const inner = element.querySelector(".circolo-card") ?? element;
      const rect = inner.getBoundingClientRect();
      return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom };
    }));
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(390);
    }
    for (let a = 0; a < boxes.length; a++) for (const b of boxes.slice(a + 1)) {
      expect(boxes[a].right <= b.x + 1 || b.right <= boxes[a].x + 1 || boxes[a].bottom <= b.y + 1 || b.bottom <= boxes[a].y + 1).toBe(true);
    }
  });

  test("Gioca gives the screen to the rooms and starts a game from the floating +", async ({ page }) => {
    await page.goto("/lobby");
    await expect(page.getByText("ROOM", { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId("create-room-button")).toBeHidden();
    const fab = page.getByRole("button", { name: "Nuova partita" });
    await expect(fab).toBeVisible();
    const bounds = (await fab.boundingBox())!;
    const nav = (await page.locator(".arcade-mobile-nav").boundingBox())!;
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(nav.y);
    await fab.tap();
    for (const name of ["Crea una stanza", "Allenati con i bot", "Entra con un codice"]) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }
  });
});

test.describe("website hand", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("moving the mouse over the hand makes a smooth wave: the card under it peaks and the others fall off", async ({ page }, testInfo) => {
    await mockGame(page, {
      myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
      trick: { number: 1, cards: [] },
    });
    await page.goto("/game/ROOM");
    const cards = page.getByTestId("player-hand").locator("button");
    await expect(cards).toHaveCount(10);
    const box = (await cards.nth(5).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".hand-card-scrub")).toHaveAttribute("data-testid", "hand-card-coppe-sei");
    const wave = (index: number) => cards.nth(index).evaluate((element) => Number((element as HTMLElement).style.getPropertyValue("--wave")));
    expect(await wave(5)).toBeGreaterThan(0.95);
    expect(await wave(4)).toBeGreaterThan(0.1);
    expect(await wave(4)).toBeLessThan(0.9);
    expect(await wave(4)).toBeGreaterThan(await wave(3));
    expect(await wave(0)).toBeLessThan(0.05);
    await page.waitForTimeout(500);
    await page.screenshot({ path: testInfo.outputPath("hand-hover.png") });
    await page.mouse.move(640, 100);
    await expect(page.locator(".hand-card-scrub")).toHaveCount(0);
  });
});

test.describe("portrait hand with the signals open", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the picked card stays lifted and the wave cannot reach the signals above", async ({ page }, testInfo) => {
    await mockGame(page, {
      myHand: hand, playableCards: hand, turn: { userId: 1, phase: "play_card", startedAt: new Date().toISOString(), deadline: null },
      trick: { number: 1, cards: [] },
    });
    await page.goto("/game/ROOM");
    const cards = page.getByTestId("player-hand").locator("button");
    await expect(cards).toHaveCount(10);
    await cards.nth(5).click();
    const picker = page.getByRole("group", { name: /Vuoi dichiarare un segnale/ });
    await expect(picker).toBeVisible();
    await expect(cards.nth(5)).toHaveClass(/hand-card-selected/);
    const box = (await cards.nth(7).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(700);
    await page.screenshot({ path: testInfo.outputPath("hand-signals.png") });
    const pickerBox = (await picker.boundingBox())!;
    for (let index = 0; index < 10; index++) {
      const rect = (await cards.nth(index).boundingBox())!;
      expect(rect.y, `card ${index} stays under the signals`).toBeGreaterThanOrEqual(pickerBox.y + pickerBox.height - 1);
    }
  });
});
