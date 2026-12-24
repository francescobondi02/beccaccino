import { test, expect } from "./helpers/fixtures";

// CI uses GAME_WIN_POINTS=5; the default target of 41 also fits the timeout.
test("4 players play a full game to the result page", async ({ createBot }) => {
  test.setTimeout(600_000);
  const suffix = Date.now().toString(36);
  const players = await Promise.all(
    ["Alice", "Bob", "Carol", "Dave"].map((name) => createBot(`${name}_${suffix}`)),
  );
  const [alice, bob, carol, dave] = players;
  for (const player of players) await player.register();

  const roomCode = await alice.createRoom();
  for (const player of [bob, carol, dave]) {
    await player.page.goto("/");
    await player.joinRoomByCode(roomCode);
  }
  await alice.chooseTeam(0);
  await carol.chooseTeam(0);
  await bob.chooseTeam(1);
  await dave.chooseTeam(1);
  for (const player of players) await player.setReady();
  for (const player of players) await player.waitForGameTableLoad();

  const finished = alice.page.getByTestId("game-result-page");
  while (!(await finished.isVisible())) {
    let activePlayer = -1;
    await expect.poll(async () => {
      if (await finished.isVisible()) return true;
      for (let index = 0; index < players.length; index++) {
        const player = players[index];
        if (await player.page.locator('[data-testid^="suit-button-"]').first().isVisible()
          || await player.isMyTurn()) {
          activePlayer = index;
          return true;
        }
      }
      return false;
    }, { timeout: 20_000, message: "a player can act or the game finishes" }).toBe(true);
    if (activePlayer === -1) break;
    const player = players[activePlayer];
    const suit = player.page.locator('[data-testid^="suit-button-"]').first();
    if (await suit.isVisible()) await player.chooseTrumpSuit("denara");
    else await player.playFirstAvailableCard();
  }
  for (const player of players) {
    await expect(player.page.getByTestId("game-result-page")).toBeVisible();
  }
});
