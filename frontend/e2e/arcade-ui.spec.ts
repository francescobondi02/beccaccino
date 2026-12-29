import { test, expect } from "./helpers/fixtures";
import { cardsOf, gameState, iso, withCurrentServerTime, score } from "./helpers/gameState";

const fullHand = cardsOf("coppe", ["asso", "due", "tre", "quattro", "cinque", "sei", "sette", "fante", "cavallo", "re"]);

test.describe("Arcade interface", () => {
  for (const { duration, elapsed, reducedMotion } of [
    { duration: 60_000, elapsed: 0, reducedMotion: "no-preference" },
    { duration: 90_000, elapsed: 15_000, reducedMotion: "no-preference" },
    { duration: 60_000, elapsed: 15_000, reducedMotion: "reduce" },
  ] as const) {
    test(`keeps the turn clock aligned through a ${duration / 1000}s turn (${reducedMotion})`, async ({ page }) => {
      await page.clock.install();
      await page.emulateMedia({ reducedMotion });
      await page.routeWebSocket(/\/socket\.io\//, () => {});
      await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
      const now = await page.evaluate(() => Date.now());
      const state = gameState({
        turn: { userId: 2, phase: "play_card", startedAt: iso(now - elapsed), deadline: iso(now - elapsed + duration) },
      });
      await page.route("**/games/ROOM/state", (route) => route.fulfill({ json: state }));
      await page.goto("/game/ROOM");
      const clock = page.getByRole("timer");
      await expect(clock).toBeVisible();
      const mountedAt = await page.evaluate(() => Date.now());
      let advanced = 0;
      for (const target of [duration / 2, duration - 1000, duration]) {
        await page.clock.runFor(target - elapsed - advanced);
        advanced = target - elapsed;
        const actualElapsed = await page.evaluate(() => Date.now()) - mountedAt + elapsed;
        await expect(clock).toHaveText(`${Math.max(0, Math.ceil((duration - actualElapsed) / 1000))}s`);
        const progress = await clock.evaluate((element, time) => {
          // CSS animations use the document timeline, not Playwright's fake clock.
          for (const animation of element.getAnimations({ subtree: true })) {
            if (animation instanceof CSSAnimation && ["turn-clock-drain", "turn-clock-sweep"].includes(animation.animationName)) {
              animation.pause();
              animation.currentTime = time;
            } else if (animation instanceof CSSTransition) {
              animation.finish();
            }
          }
          const wedge = element.querySelector(".turn-clock-wedge")!;
          const hand = element.querySelector(".turn-clock-hand")!;
          return {
            offset: parseFloat(getComputedStyle(wedge).strokeDashoffset),
            angle: parseFloat(getComputedStyle(hand).rotate),
          };
        }, advanced);
        const fraction = Math.min(1, actualElapsed / duration);
        expect(progress.offset).toBeCloseTo(-fraction * 100, 0);
        expect(progress.angle).toBeCloseTo(fraction * 360, 0);
      }
    });
  }

  test("makes the last trick readable in play order without clipping long names", async ({ page }, testInfo) => {
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    const state = gameState({
      lastTrick: {
        roundNumber: 1, trickNumber: 1, winnerUserId: 3, onTableUntil: iso(Date.now() - 10_000),
        cards: cardsOf("coppe", ["asso", "due", "tre", "quattro"]).map((card, index) => ({
          ...card, userId: index + 1, signal: null,
        })),
      },
    });
    state.players[1].username = "UnNomeGiocatoreMoltoLungo";
    await page.route("**/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(state) }));
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 600 }]) {
      await page.setViewportSize(viewport);
      await page.goto("/game/ROOM");
      const trigger = page.getByRole("button", { name: "Ultima presa" });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Ultima presa" });
      await expect(dialog).toBeVisible();
      await dialog.screenshot({ path: testInfo.outputPath(`last-trick-${viewport.width}.png`) });
      await expect(dialog.getByText("Tu", { exact: true })).toHaveCSS("font-size", "16px");
      await expect(dialog.getByText("UnNomeGiocatoreMoltoLungo", { exact: true })).toHaveCSS("font-size", "16px");
      await expect(dialog.getByRole("listitem")).toHaveText(["Tu", "UnNomeGiocatoreMoltoLungo", "Marta", "Diego"]);
      expect(await dialog.getByRole("list").getByRole("img").evaluateAll((images) =>
        images.map((image) => image.getAttribute("alt")),
      )).toEqual(["asso di coppe", "due di coppe", "tre di coppe", "quattro di coppe"]);
      expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      const bounds = await dialog.boundingBox();
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    }
  });

  test("shows the round recap before dealing without restarting it on reload", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    let readyAt = 0;
    await page.route("**/games/ROOM/state", (route) => {
      if (!readyAt) readyAt = Date.now() + 8000;
      return route.fulfill({ json: withCurrentServerTime(gameState({
        status: "choosing_briscola",
        round: {
          number: 2, callerUserId: 1, briscola: null, cricca: false,
          deal: { animationEndsAt: iso(readyAt - 1600), reviewEndsAt: iso(readyAt) },
        },
        trick: null, myHand: fullHand,
        turn: { userId: 1, phase: "choose_briscola", startedAt: iso(readyAt), deadline: iso(readyAt + 90_000) },
        score: score(6, 5),
        roundSummary: { roundNumber: 1, score: score(6, 5), winnerTeam: 0, visibleUntil: iso(readyAt - 4000) },
      })) });
    });
    await page.goto("/game/ROOM");
    const recap = page.getByRole("dialog", { name: "Smazzata 1 conclusa" });
    await expect(recap).toBeVisible();
    await expect(recap.getByText("Totale: 6 punti")).toBeVisible();
    await expect(recap.getByText("Prossima briscola: Giulia")).toBeVisible();
    await expect(recap.getByRole("button", { name: "Chiudi", exact: true })).toBeHidden();
    await recap.getByTestId("pause-practice-button").click({ trial: true });
    await expect(page.getByTestId("card-deal")).toHaveCount(0);
    await page.reload();
    await expect(recap).toBeVisible();
    await expect(recap).toBeHidden();
    expect(Date.now()).toBeGreaterThanOrEqual(readyAt - 4200);
    await expect(page.getByTestId("card-deal")).toBeAttached();
    await expect(page.getByRole("dialog", { name: "Scegli la briscola" })).toBeVisible();
    expect(Date.now()).toBeGreaterThanOrEqual(readyAt - 200);
    expect(Date.now()).toBeLessThan(readyAt + 1800);
  });

  test("keeps full-page results after reload with optional tied awards", async ({ page }) => {
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    const state = gameState({
      status: "finished", trick: null, score: score(7, 4),
      result: {
        winnerTeam: 0, totalRounds: 1, finalScores: { team0: 7, team1: 4 }, roundsWon: { team0: 1, team1: 0 },
        statistics: {
          players: ["Giulia", "Luca", "Marta", "Diego"].map((username, seat) => ({
            username, team: seat % 2 === 0 ? 0 : 1, tricksWon: seat < 2 ? 5 : 0,
            busso: seat < 2 ? 2 : 0, acesCaptured: seat === 2 ? 2 : 0, acesLost: seat === 1 ? 2 : 0,
          })),
          rounds: [{ number: 1, winnerTeam: 0, score: score(7, 4) }],
        },
      },
    });
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    await page.route("**/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(state) }));
    const [width, height] = [1440, 844];
    await page.setViewportSize({ width, height });
    await page.goto("/game/ROOM");
    await expect(page.getByTestId("game-result-page")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Giulia, Luca", { exact: true })).toBeVisible();
    await page.getByText("Punteggi delle smazzate", { exact: true }).click();
    await expect(page.getByRole("cell", { name: "7 punti", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Torna alla lobby" }).click({ trial: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(page.getByTestId("game-result-page")).toBeVisible();
    state.result!.statistics.players.forEach((player) => {
      player.busso = 0; player.acesCaptured = 0; player.acesLost = 0;
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Premi della partita" })).toHaveCount(0);
    state.result!.statistics.players[0].busso = 2;
    state.result!.statistics.players[1].busso = 2;
  });

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`deals to four players before trump selection (${reducedMotion})`, async ({ page }) => {
      // REST fixtures have no authenticated Socket.IO session.
      await page.routeWebSocket(/\/socket\.io\//, () => {});
      await page.emulateMedia({ reducedMotion });
      await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
      let readyAt = 0;
      await page.route("**/games/ROOM/state", (route) => {
        if (!readyAt) readyAt = Date.now() + 4000;
        return route.fulfill({ json: withCurrentServerTime(gameState({
          status: "choosing_briscola",
          round: {
            number: 1, callerUserId: 1, briscola: null, cricca: false,
            deal: { animationEndsAt: iso(readyAt - 1600), reviewEndsAt: iso(readyAt) },
          },
          trick: null, myHand: fullHand,
          turn: { userId: 1, phase: "choose_briscola", startedAt: iso(readyAt), deadline: iso(readyAt + 90_000) },
        })) });
      });

      const width = 1440;
      readyAt = 0;
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/game/ROOM");
      const trump = page.getByRole("dialog", { name: "Scegli la briscola" });
      await expect(page.getByTestId("card-deal")).toBeAttached();
      await expect(trump).toBeHidden();
      await expect(page.getByTestId("choose-trump-button")).toBeDisabled();
      for (const position of ["bottom", "top", "left", "right"]) {
        await expect(page.locator(`.arcade-dealt-card[data-position="${position}"]`)).toHaveCount(10);
      }
      if (reducedMotion === "reduce") {
        await expect(page.locator(".arcade-dealt-card").first()).toBeHidden();
      }
      await page.getByTestId("game-menu-button").click({ trial: true });
      await expect(page.getByText("Guarda le tue carte", { exact: true })).toBeVisible();
      await expect(page.getByTestId("player-hand").getByRole("button")).toHaveCount(10);
      await expect(trump).toBeHidden();
      await page.reload();
      await expect(page.getByTestId("card-deal")).toHaveCount(0);
      await expect(trump).toBeVisible();
      expect(Date.now()).toBeLessThan(readyAt + 1800);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }

  for (const exit of ["brand", "back", "logout"]) {
    test(`leaves a waiting room through ${exit} without leaving on reload`, async ({ page }) => {
      const departures: string[] = [];
      await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
      await page.route("**/rooms/available", (route) => route.fulfill({
        json: { availableRooms: [], activeGames: [] },
      }));
      await page.route("**/rooms", (route) => route.fulfill({ json: { code: "ROOM" } }));
      await page.route("**/rooms/ROOM", (route) => route.fulfill({ json: {
        id: 20, code: "ROOM", started: false, finished: false, isPractice: false, botTier: null, pausedAt: null,
        players: [{
          id: 10, userId: 1, seat: 0, team: 0, isReady: true, botModel: null, abandonedAt: null,
          user: { id: 1, username: "Giulia" },
        }],
      } }));
      await page.route("**/rooms/ROOM/leave", (route) => {
        departures.push("leave");
        return route.fulfill({ json: { success: true } });
      });
      await page.route("**/users/logout", (route) => {
        departures.push("logout");
        return route.fulfill({ json: { success: true } });
      });

      await page.goto("/lobby");
      await page.getByTestId("create-room-button").click();
      await expect(page).toHaveURL(/\/room\/ROOM$/);
      await expect(page.getByTestId("ready-button")).toBeVisible();
      await page.reload();
      await expect(page.getByTestId("ready-button")).toBeVisible();
      expect(departures).toEqual([]);

      if (exit === "brand") {
        await page.getByRole("button", { name: "Beccaccino, torna alla home" }).click();
      } else if (exit === "back") {
        await page.goBack();
      } else {
        await page.getByRole("button", { name: "Menu account" }).click();
        await page.getByRole("menuitem", { name: "Esci" }).click();
      }
      await expect(page).toHaveURL(exit === "back" ? /\/lobby$/ : /\/$/);
      await expect(page.locator(".arcade-lobby")).toBeVisible();
      await expect.poll(() => departures).toEqual(exit === "logout" ? ["leave", "logout"] : ["leave"]);
    });
  }

  test("keeps the table and hand space fixed after the last card", async ({ page }) => {
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    const card = cardsOf("coppe", ["asso"]);
    const state = gameState({
      trick: { number: 10, cards: [] }, myHand: card,
      turn: { userId: 2, phase: "play_card", startedAt: iso(Date.now()), deadline: null },
    });
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    await page.route("**/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(state) }));

    for (const viewport of [
      { width: 1920, height: 1080 }, { width: 1280, height: 800 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      state.myHand = card;
      await page.goto("/game/ROOM");
      const hand = page.getByTestId("player-hand");
      await expect(hand.getByRole("button")).toHaveCount(1);
      await expect(page.locator(".arcade-arena")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const occupied = {
        arena: await page.locator(".arcade-arena").boundingBox(),
        hand: await hand.boundingBox(),
        seat: await page.getByTestId("player-seat-bottom").boundingBox(),
      };
      await page.getByTestId("game-menu-button").click({ trial: true });
      const tools = await page.locator(".arcade-game-tools").boundingBox();
      const seat = await page.getByTestId("player-seat-bottom").boundingBox();
      if (!seat || !tools) throw new Error("Missing player seat or practice controls");
      expect.soft(
        seat.x + seat.width <= tools.x ||
        seat.x >= tools.x + tools.width ||
        seat.y + seat.height <= tools.y ||
        seat.y >= tools.y + tools.height,
        `Practice controls cover the player at ${viewport.width}px`,
      ).toBe(true);
      state.myHand = [];
      await page.reload();
      await expect(page.getByTestId("game-layout")).toBeVisible();
      await expect(hand.getByRole("button")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      expect.soft(await page.locator(".arcade-arena").boundingBox(), `Table moved at ${viewport.width}px`).toEqual(occupied.arena);
      expect.soft(await hand.boundingBox(), `Hand collapsed at ${viewport.width}px`).toEqual(occupied.hand);
      expect.soft(await page.getByTestId("player-seat-bottom").boundingBox()).toEqual(occupied.seat);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

  test("requires briscola but allows cancelling and changing a leading card", async ({ page }) => {
    const cards = cardsOf("coppe", ["asso", "tre"]);
    let state = gameState({
      isPractice: false, status: "choosing_briscola",
      round: { number: 1, callerUserId: 1, briscola: null, cricca: false, deal: null },
      trick: null, myHand: cards,
      turn: { userId: 1, phase: "choose_briscola", startedAt: iso(Date.now()), deadline: null },
    });
    const plays: unknown[] = [];
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    await page.route("**/games/ROOM/state", (route) => route.fulfill({ json: withCurrentServerTime(state) }));
    await page.route("**/games/ROOM/briscola", (route) => {
      state = {
        ...state, version: 2, status: "playing", round: { ...state.round, briscola: "spade" },
        trick: { number: 1, cards: [] }, playableCards: cards,
        turn: { userId: 1, phase: "play_card", startedAt: iso(Date.now()), deadline: null },
      };
      return route.fulfill({ json: withCurrentServerTime(state) });
    });
    await page.route("**/games/ROOM/cards", (route) => {
      plays.push(route.request().postDataJSON());
      return route.fulfill({ json: withCurrentServerTime(state) });
    });

    await page.goto("/game/ROOM");
    const trump = page.getByRole("dialog", { name: "Scegli la briscola" });
    await expect(trump).toBeVisible();
    await expect(trump.getByRole("button", { name: "Chiudi" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.mouse.click(8, 8);
    await expect(trump).toBeVisible();
    await trump.getByTestId("suit-button-spade").click();
    await expect(trump).toBeHidden();
    await page.reload();

    // Opening the trick: a card is picked first, then the signal bubbles bud out of the player's pill.
    const picker = page.getByRole("group", { name: /Vuoi dichiarare un segnale/ });
    await expect(picker).toBeHidden();
    await page.getByTestId("hand-card-coppe-asso").click();
    await expect(picker).toBeVisible();
    expect(plays).toHaveLength(0);

    // Changing your mind: picking the same card again or clicking the pill backs out without playing.
    await page.getByTestId("hand-card-coppe-asso").click();
    await expect(picker).toBeHidden();
    await page.getByTestId("hand-card-coppe-asso").click();
    await page.getByTestId("player-seat-bottom").click();
    await expect(picker).toBeHidden();
    expect(plays).toHaveLength(0);

    await page.getByTestId("hand-card-coppe-tre").click();
    await page.getByTestId("signal-option-volo").click();
    await expect.poll(() => plays).toEqual([
      { suit: "coppe", value: "tre", signal: "volo" },
    ]);
  });

  test("uses wide monitors without adding horizontal overflow", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({
      status: 401, json: { error: "Not authenticated" },
    }));
    await page.goto("/");
    for (const width of [1920, 2560, 3440]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const selector of [".arcade-header-inner", ".arcade-live-hero .club-main", ".arcade-bottom-note", ".arcade-lobby > .club-footer"]) {
        const bounds = await page.locator(selector).boundingBox();
        if (!bounds) throw new Error(`Missing home section: ${selector}`);
        expect(bounds.width, `${selector} is capped at ${width}px`).toBeGreaterThanOrEqual(width * .9);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

  test("keeps account text white while preserving the hover overlay", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({
      json: { id: 1, username: "Giulia" },
    }));
    await page.route("**/rooms/available", (route) => route.fulfill({
      json: { availableRooms: [], activeGames: [] },
    }));
    await page.setViewportSize({ width: 2560, height: 1080 });
    await page.goto("/");
    const account = page.getByRole("button", { name: "Menu account" });
    const username = page.locator(".arcade-header").getByText("Giulia", { exact: true });
    await expect(username).toBeVisible();
    const foreground = await page.locator("body").evaluate((element) => getComputedStyle(element).color);
    const background = await account.evaluate((element) => getComputedStyle(element).backgroundColor);
    await account.hover();
    await account.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    await expect(username).toHaveCSS("color", foreground);
    await expect(account).not.toHaveCSS("background-color", background);
    await account.click();
    await expect(page.getByRole("menuitem", { name: /Profilo/ })).toBeVisible();
    await expect(username).toHaveCSS("color", foreground);
  });

  test("keeps room borders inside the scroll area", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({
      json: { id: 1, username: "Giulia" },
    }));
    await page.route("**/rooms/available", (route) => route.fulfill({
      json: {
        availableRooms: Array.from({ length: 6 }, (_, index) => ({
          id: index + 1, code: `BECCA${index}`, players: [],
        })),
        activeGames: [
          { id: 20, code: "PAUSA1", isPractice: true, pausedAt: "2026-10-24T10:00:00Z", players: [] },
          { id: 21, code: "GIOCO1", isPractice: false, pausedAt: null, players: [] },
        ],
      },
    }));
    await page.goto("/lobby");
    const scroll = page.locator(".arcade-live-rooms .overflow-y-auto");
    const width = 1440;
    await page.setViewportSize({ width, height: 900 });
    for (const code of ["PAUSA1", "GIOCO1", "BECCA0"]) {
      const card = page.locator(".arcade-room-row").filter({ hasText: code });
      await card.hover();
      await card.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
      const area = await scroll.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return { left: bounds.left, right: bounds.left + element.clientWidth };
      });
      const bounds = await card.boundingBox();
      if (!bounds) throw new Error("Missing hovered room card");
      expect(bounds.x, `Left border clipped at ${width}px`).toBeGreaterThanOrEqual(area.left);
      expect(bounds.x + bounds.width, `Right border clipped at ${width}px`).toBeLessThanOrEqual(area.right);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator(".arcade-live-rooms").screenshot({ path: test.info().outputPath(`room-hover-${width}.png`) });
  });

  test("shows responsive personal stats and ordered rankings with long names", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({
      json: { id: 1, username: "Giulia" },
    }));
    await page.route("**/users/me/stats", (route) => route.fulfill({
      json: {
        totalGames: 28, wins: 17, winRate: 61, totalPoints: 892,
        recentGames: [
          { id: 1, code: "UNO", date: "2026-10-24T12:00:00Z", result: "Vittoria", myTeamPoints: 41, opponentTeamPoints: 29, teammates: ["Luca"], opponents: ["Marta", "Diego"] },
          { id: 2, code: "DUE", date: "2026-10-23T12:00:00Z", result: "Sconfitta", myTeamPoints: 33, opponentTeamPoints: 42, teammates: ["Giocatore_con_un_nome_molto_lungo"], opponents: ["Francesco", "Giocatore_con_un_nome_molto_lungo"] },
        ],
      },
    }));
    const names = ["Giulia", "Giocatore_con_un_nome_molto_lungo", "Luca", "Marta", "Giocatore_con_un_nome_molto_lungo_2"];
    await page.route("**/users/leaderboard", (route) => route.fulfill({
      json: { leaderboard: names.map((username, index) => ({
        username, wins: 17 - index, totalGames: 28, winRate: 61 - index * 4, totalPoints: 892 - index * 30,
      })) },
    }));
    const width = 1440;
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "Il mio profilo", exact: true })).toBeVisible();
    await expect(page.locator(".arcade-stat")).toHaveCount(4);
    await expect(page.locator(".arcade-match-row")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`personal-dashboard-${width}.png`), fullPage: true, animations: "disabled" });

    await page.goto("/leaderboard");
    const podium = page.getByRole("list", { name: "Podio", exact: true });
    await expect(podium.getByRole("listitem")).toHaveCount(3);
    await expect(podium.getByRole("heading")).toHaveText(names.slice(0, 3));
    const rest = page.getByRole("list", { name: "Classifica dal quarto posto" });
    await expect(rest.getByRole("heading")).toHaveText(names.slice(3));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`rankings-dashboard-${width}.png`), fullPage: true, animations: "disabled" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile");
    await expect(page.locator(".arcade-stat").first()).toHaveCSS("animation-name", "none");
    await page.getByText("Gestione account", { exact: true }).click();
    await page.getByRole("button", { name: "Elimina account", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Questa azione non può essere annullata");
    await page.getByRole("button", { name: "Annulla", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Il mio profilo", exact: true })).toBeVisible();
  });

  test("renders the arcade lobby without layout switches", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-ui", "arcade");
    await expect(page.getByTestId("open-auth-button")).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("NON È SOLO FORTUNA.");
    await expect(page.getByText(/dati demo|tavoli dimostrativi/i)).toHaveCount(0);
    await expect(page.getByTestId("create-room-button")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /interfaccia/i })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Navigazione principale" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Classifica" })).toHaveCount(0);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-ui", "arcade");
    await page.getByTestId("open-auth-button").click();
    await expect(page.getByTestId("auth-dialog")).toBeVisible();
    await page.getByRole("button", { name: "Chiudi", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("NON È SOLO FORTUNA.");
  });

  test("keeps rules accessible and uses system motion preferences without public effects controls", async ({ page }) => {
    await page.goto("/");
    const rules = page.getByRole("link", { name: /Come si gioca/ });
    await expect(rules).toHaveAttribute("href", "https://it.wikipedia.org/wiki/Marafone#Regole");
    await expect(rules).toHaveAttribute("target", "_blank");
    await rules.focus();
    await expect(rules).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pausa effetti", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Attiva effetti", exact: true })).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".arcade-live-hero")).toHaveAttribute("data-motion", "off");
  });

  test("fits the real homepage and login dialog", async ({ page }) => {
    const width = 1440;
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".club-fan svg[data-landing-card]")).toHaveCount(5);
    await expect(page.locator(".club-fan img, .club-fan image, .club-fan text")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator(".club-fan-card").last()).toHaveCSS("opacity", "1");
    await page.screenshot({ path: test.info().outputPath(`arcade-home-${width}.png`), fullPage: true });
    await page.getByTestId("open-auth-button").click();
    const dialog = page.getByTestId("auth-dialog");
    await expect(dialog).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds?.x).toBeGreaterThanOrEqual(0);
    expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Chiudi", exact: true }).click();
  });

  test("gives both landing play buttons the same hover effect and fades into the lobby", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    await page.route("**/rooms/available", (route) => route.fulfill({ json: { availableRooms: [], activeGames: [] } }));
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const buttons = page.getByRole("button", { name: "FAMMI GIOCARE", exact: true });
    const hovered = [];
    for (const index of [0, 1]) {
      const button = buttons.nth(index);
      await button.scrollIntoViewIfNeeded();
      await button.hover();
      await expect(button).toHaveCSS("transform", "matrix(1, 0, 0, 1, -2, -2)");
      hovered.push(await button.evaluate((element) => {
        const style = getComputedStyle(element);
        return { shadow: style.boxShadow, cursor: style.cursor };
      }));
    }
    expect(hovered[0]).toEqual(hovered[1]);
    const bannerBackground = await page.locator(".arcade-bottom-note").evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(hovered[1].shadow.startsWith(bannerBackground)).toBe(false);
    await buttons.nth(1).click();
    // The navbar lives outside the sliding page, so it never moves during the transition.
    await expect(page.locator("body > header.arcade-header")).toHaveCount(1);
    const header = page.locator("body > header.arcade-header");
    await expect(page).toHaveURL("/lobby");
    expect((await header.boundingBox())!.x).toBe(0);
    await expect(page.getByRole("heading", { level: 1, name: "SCEGLI COME GIOCARE." })).toBeVisible();
    await expect(page.locator(".arcade-lobby").first()).toHaveCSS("transform", "none");
    await page.getByRole("button", { name: "Beccaccino, torna alla home" }).click();
    await expect(page).toHaveURL("/");
    // Both screens are on stage while the page slides; wait for the stack to settle.
    await expect(page.locator(".screen")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  });

  test("shows a pointer on every pressable control and not-allowed on disabled ones", async ({ page }) => {
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    await page.goto("/practice");
    const cursorOf = (locator: ReturnType<typeof page.locator>) => locator.evaluate((element) => getComputedStyle(element).cursor);
    expect(await cursorOf(page.getByTestId("start-practice-button"))).toBe("pointer");
    expect(await cursorOf(page.getByRole("button", { name: "Torna alla lobby" }))).toBe("pointer");
    expect(await cursorOf(page.getByRole("button", { name: "Menu account" }))).toBe("pointer");
    expect(await cursorOf(page.locator(".waiting-room-difficulty label").first())).toBe("pointer");
    await page.getByRole("button", { name: "Menu account" }).click();
    expect(await cursorOf(page.getByRole("menuitem", { name: "Profilo" }))).toBe("pointer");
  });

  test("keeps landing text readable and both play buttons consistent", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".club-hero-copy")).toHaveCSS("opacity", "1");
    await expect(page.locator(".club-fan-card").last()).toHaveCSS("opacity", "1");
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 600 }]) {
      await page.setViewportSize(viewport);
      const buttons = page.getByRole("button", { name: "FAMMI GIOCARE", exact: true });
      await expect(buttons).toHaveCount(2);
      const styles = await buttons.evaluateAll((elements) => elements.map((element) => {
        const style = getComputedStyle(element);
        return { font: style.font, color: style.color, background: style.backgroundColor, shadow: style.boxShadow };
      }));
      expect(styles[0]).toEqual(styles[1]);
      expect(parseFloat(await buttons.first().evaluate((element) => getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
      expect(parseFloat(await page.locator(".club-hero-copy > p:not(.club-wordmark)").evaluate((element) => getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(18);
      expect(parseFloat(await page.locator(".club-hero-note").evaluate((element) => getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(14);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const title = await page.locator("#club-title").boundingBox();
      const artwork = await page.locator(".club-hero-art").boundingBox();
      expect(title!.x + title!.width).toBeLessThanOrEqual(artwork!.x);
      await page.screenshot({ path: test.info().outputPath(`landing-readable-${viewport.width}.png`), fullPage: true });
    }
  });

  test("separates the landing page from signed-in rooms", async ({ page }) => {
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/users/me", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    let roomRequests = 0;
    await page.route("**/rooms/available", (route) => {
      roomRequests++;
      return route.fulfill({ json: {
      availableRooms: [
        { id: 10, code: "OPEN01", players: [{ id: 1, user: { username: "Giulia" } }] },
        { id: 11, code: "FULL01", players: ["Giulia", "Luca", "Marta", "Diego"].map((username, id) => ({ id, user: { username } })) },
      ],
      activeGames: [],
      } });
    });
    await page.goto("/");
    await expect(page.getByTestId("hero-primary-action")).toBeVisible();
    await expect(page.getByTestId("create-room-button")).toHaveCount(0);
    expect(roomRequests).toBe(0);
    await page.getByTestId("hero-primary-action").click();
    await expect(page).toHaveURL("/lobby");
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 600 }]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 0));
      const heading = page.getByRole("heading", { level: 1, name: "SCEGLI COME GIOCARE." });
      await expect(heading).toBeInViewport();
      await expect(page.getByTestId("hero-primary-action")).toHaveCount(0);
      await expect(page.getByTestId("create-room-button")).toBeInViewport();
      const join = page.getByRole("button", { name: "Entra", exact: true });
      await join.scrollIntoViewIfNeeded();
      expect((await join.boundingBox())!.width).toBeGreaterThanOrEqual(180);
      await expect(page.getByRole("button", { name: "Piena", exact: true })).toBeDisabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator(".arcade-live-rooms").screenshot({ path: test.info().outputPath(`lobby-rooms-${viewport.width}.png`) });
    }
    await page.getByRole("button", { name: "Beccaccino, torna alla home" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator(".screen")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("NON È SOLO FORTUNA.");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("create-room-button")).toHaveCount(0);
    await page.locator(".arcade-bottom-note").getByRole("button", { name: "FAMMI GIOCARE" }).click();
    await expect(page).toHaveURL("/lobby");
    await expect(page.locator(".screen")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath("rooms-page-1024.png"), fullPage: true });
    const codeInput = await page.getByTestId("room-code-input").boundingBox();
    const codeButton = await page.getByTestId("join-by-code-button").boundingBox();
    expect(codeInput?.height).toBeGreaterThanOrEqual(44);
    expect(codeInput?.height).toBe(codeButton?.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Menu account" }).click();
    await expect(page.getByRole("menuitem", { name: "Classifica" })).toBeVisible();
  });

  test("protects rooms and preserves invitations through sign-in", async ({ page }) => {
    await page.routeWebSocket(/\/socket\.io\//, () => {});
    await page.route("**/users/me", (route) => route.fulfill({
      status: 401, json: { error: "Not authenticated" },
    }));
    await page.route("**/users/login", (route) => route.fulfill({ json: { id: 1, username: "Giulia" } }));
    let roomRequests = 0;
    await page.route("**/rooms/available", (route) => {
      roomRequests++;
      return route.fulfill({ json: { availableRooms: [], activeGames: [] } });
    });

    await page.goto("/lobby?join=ABC123");
    await expect(page.getByTestId("auth-dialog")).toBeVisible();
    await expect(page.getByTestId("create-room-button")).toHaveCount(0);
    expect(roomRequests).toBe(0);
    await page.getByTestId("email-input").fill("giulia@example.com");
    await page.getByTestId("password-input").fill("password");
    await page.getByTestId("auth-submit-button").click();
    await expect(page).toHaveURL("/lobby?join=ABC123");
    await expect(page.getByTestId("room-code-input")).toHaveValue("ABC123");
    await expect(page.getByText("Nessuna stanza disponibile al momento")).toBeVisible();
    expect(roomRequests).toBeGreaterThan(0);
    const signedInRequests = roomRequests;
    await page.reload();
    await expect(page.getByTestId("auth-dialog")).toBeVisible();
    await expect(page.getByTestId("create-room-button")).toHaveCount(0);
    expect(roomRequests).toBe(signedInRequests);
  });

  test("keeps profile, rankings, and practice in the new layout", async ({ createBot }) => {
    const player = await createBot(`UI_${Date.now().toString(36)}`);
    await player.register();
    const width = 1440;
    await player.page.setViewportSize({ width, height: 900 });
    for (const [route, title] of [
      ["/profile", "Il mio profilo"],
      ["/leaderboard", "Classifica generale"],
      ["/practice", "Allenati contro i bot"],
    ]) {
      await player.page.goto(route);
      await expect(player.page.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(player.page.locator("html")).toHaveAttribute("data-ui", "arcade");
      expect(await player.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await player.page.screenshot({ path: test.info().outputPath(`arcade${route.replace("/", "-")}-${width}.png`), fullPage: true });
    }
  });
});
