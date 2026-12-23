import { test, expect } from "./helpers/fixtures";

// Run with the real local bot service, as for practice-pause-resume.spec.ts.
for (const tier of ["medio", "forte", "esperto"]) {
  test(`a player can start and play multiplayer with ${tier} bots`, async ({ createBot }) => {
    test.setTimeout(120_000);
    const player = await createBot(`mix_${tier}_${Date.now().toString(36)}`);
    await player.register();
    const code = await player.createRoom();

    try {
      await player.chooseTeam(0);
      const botToggle = player.page.getByRole("switch", { name: "Completa i posti liberi con bot" });
      await botToggle.click();
      await expect(botToggle).toBeChecked();
      const tiers = player.page.getByRole("group", { name: "Difficoltà dei bot" });
      await expect(tiers.getByRole("radio")).toHaveCount(3);
      await expect(tiers.getByRole("radio", { name: "Neonato", exact: true })).toBeChecked();
      const difficulty = tiers.locator(`input[value="${tier}"]`);
      await difficulty.click();
      await expect(difficulty).toBeChecked();
      await expect(player.page.getByText("Bot alla partenza")).toHaveCount(3);
      await player.setReady();
      await player.waitForGameTableLoad();

      // Reload exercises session restoration and rejoining a started match.
      await player.page.reload();
      await player.waitForGameTableLoad();
      await expect.poll(async () => {
        const briscola = player.page.getByTestId("suit-button-denara");
        if (await briscola.isVisible()) await briscola.click();
        return player.isMyTurn();
      }, { timeout: 30_000 }).toBe(true);
      await player.playFirstAvailableCard();
      const state = await player.page.request.get(`/api/games/${code}/state`);
      expect(state.ok()).toBe(true);
      expect((await state.json()).myHand).toHaveLength(9);
    } finally {
      // Leaving stops the test user's participation even after a failed assertion.
      await player.page.request.post(`/api/rooms/${code}/leave`, { data: {} });
    }
  });
}
