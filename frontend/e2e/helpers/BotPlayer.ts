import {
  expect,
  type BrowserContext,
  type Page,
} from "@playwright/test";

/**
 * BotPlayer encapsulates a single player's browser session.
 * Each bot gets its own BrowserContext (isolated cookies/session)
 * and exposes high-level actions for the game flow.
 */
export class BotPlayer {
  readonly page: Page;
  readonly context: BrowserContext;
  readonly name: string;

  private constructor(page: Page, context: BrowserContext, name: string) {
    this.page = page;
    this.context = context;
    this.name = name;
  }

  static async create(
    browser: import("@playwright/test").Browser,
    name: string,
  ): Promise<BotPlayer> {
    const context = await browser.newContext();
    const page = await context.newPage();
    return new BotPlayer(page, context, name);
  }

  // ------------------------------------------------------------------
  // Authentication
  // ------------------------------------------------------------------

  async register(): Promise<void> {
    await this.page.goto("/");
    await this.page.getByTestId("open-auth-button").click();
    await this.page.getByTestId("auth-dialog").waitFor({ state: "visible" });

    // Switch to register mode
    await this.page.getByTestId("toggle-auth-mode").click();

    await this.page.getByTestId("email-input").fill(`${this.name.toLowerCase()}@example.com`);
    await this.page.getByTestId("username-input").fill(this.name);
    await this.page.getByTestId("password-input").fill("test123");
    await this.page.getByTestId("auth-submit-button").click();

    // Wait for auth to complete (dialog closes)
    await this.page.getByTestId("auth-dialog").waitFor({ state: "hidden" });
  }

  // ------------------------------------------------------------------
  // Room Management
  // ------------------------------------------------------------------

  async createRoom(): Promise<string> {
    await this.page.goto("/lobby");
    await this.page.getByTestId("create-room-button").click();
    // Navigates to /room/:code
    await this.page.waitForURL(/\/room\//);
    const url = this.page.url();
    const roomCode = url.split("/room/")[1];
    return roomCode;
  }

  async joinRoomByCode(code: string): Promise<void> {
    await this.page.goto("/lobby");
    await this.page.getByTestId("room-code-input").fill(code);
    await this.page.getByTestId("join-by-code-button").click();
    await this.page.waitForURL(/\/room\//);
  }

  // ------------------------------------------------------------------
  // GameRoom (Waiting Room)
  // ------------------------------------------------------------------

  // Sit in a free seat of the team: even seats are team 0, odd seats team 1.
  async chooseTeam(team: 0 | 1): Promise<void> {
    const mine = this.page.locator(`[data-me="true"][data-team="${team}"]`);
    if (!(await mine.isVisible())) {
      await this.page
        .locator(`[data-testid="seat-${team}-button"], [data-testid="seat-${team + 2}-button"]`)
        .first()
        .click();
    }
    await expect(mine).toBeVisible();
  }

  async setReady(): Promise<void> {
    await this.page.getByTestId("ready-button").click();
  }

  async waitForGameStart(): Promise<void> {
    // Game starts redirect to /game/:code after a 5s delay
    await this.page.waitForURL(/\/game\//, { timeout: 15_000 });
  }

  // ------------------------------------------------------------------
  // GameTable (Active Game)
  // ------------------------------------------------------------------

  async waitForGameTableLoad(): Promise<void> {
    await this.page
      .getByTestId("game-table-page")
      .waitFor({ state: "visible", timeout: 15_000 });
  }

  async isMyTurn(): Promise<boolean> {
    // True only if there's at least one playable card visible
    const count = await this.page.locator('[data-playable="true"]').count();
    return count > 0;
  }

  async chooseTrumpSuit(suit: string): Promise<void> {
    await this.page
      .getByTestId(`suit-button-${suit}`)
      .waitFor({ state: "visible", timeout: 10_000 });
    await this.page.getByTestId(`suit-button-${suit}`).click({ timeout: 10_000 });
    // Radix keeps the closing dialog mounted during its exit animation.
    // A turn driver must not mistake it for another briscola choice.
    await expect(this.page.getByTestId(`suit-button-${suit}`)).toHaveCount(0);
  }

  async playFirstAvailableCard(): Promise<void> {
    const playableCard = this.page.locator('[data-playable="true"]').first();
    await playableCard.waitFor({ state: "visible", timeout: 20_000 });

    const cardTestId = await playableCard.getAttribute("data-testid");
    if (!cardTestId) {
      throw new Error("Playable card is missing its test id");
    }

    const tableCards = this.page
      .getByTestId("game-table-center")
      .locator('[data-testid^="card-"]');
    const leadsTrick = (await tableCards.count()) === 0;

    await playableCard.click();

    // The player who leads picks a card first, then says nothing through the bubbles on their pill.
    if (leadsTrick) {
      const none = this.page.getByTestId("signal-option-none");
      await expect(none).toBeVisible();
      await none.click();
    }

    await expect(this.page.getByTestId(cardTestId)).toHaveCount(0);
  }

  // ------------------------------------------------------------------
  // Cleanup
  // ------------------------------------------------------------------

  async close(): Promise<void> {
    await this.context.close();
  }
}
