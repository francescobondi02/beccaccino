import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker(openClients = 0) {
  const handlers = new Map<string, (event: unknown) => void>();
  const offline = new Response("Offline");
  const match = vi.fn().mockResolvedValue(offline);
  const fetch = vi.fn().mockRejectedValue(new Error("Offline"));
  const remove = vi.fn();
  runInNewContext(readFileSync(new URL("../pwa/service-worker.js", import.meta.url), "utf8"), {
    self: {
      location: { origin: "https://becca.test" },
      clients: { matchAll: vi.fn().mockResolvedValue(Array.from({ length: openClients }, () => ({}))), claim: vi.fn() },
      addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler),
    },
    caches: { match, open: vi.fn(), keys: vi.fn().mockResolvedValue(["becca-shell-old", "unrelated-cache"]), delete: remove },
    fetch,
    URL,
  });
  return { handlers, fetch, match, offline, remove };
}

describe("PWA service worker", () => {
  it("serves a previous build's cached chunk after another tab activates an update", async () => {
    const { handlers, offline, match } = worker(1);
    const request = { url: "https://becca.test/assets/old-build.js", method: "GET" };
    let response: Promise<Response> | undefined;
    handlers.get("fetch")!({ request, respondWith: (value: Promise<Response>) => { response = value; } });
    expect(await response).toBe(offline);
    expect(match).toHaveBeenCalledWith(request);
  });

  it.each([0, 1])("cleans old caches only without open tabs (%i open)", async (openClients) => {
    const { handlers, remove } = worker(openClients);
    let activation: Promise<unknown> | undefined;
    handlers.get("activate")!({ waitUntil: (value: Promise<unknown>) => { activation = value; } });
    await activation;
    if (openClients) expect(remove).not.toHaveBeenCalled();
    else expect(remove).toHaveBeenCalledWith("becca-shell-old");
    expect(remove).not.toHaveBeenCalledWith("unrelated-cache");
  });

  it.each([
    { url: "https://becca.test/api/users/me", method: "GET" },
    { url: "https://becca.test/socket.io/?transport=polling", method: "GET" },
    { url: "https://becca.test/api/games/ABC/cards", method: "POST" },
    { url: "https://elsewhere.test/assets/app.js", method: "GET" },
  ])("never intercepts private or external requests: $url $method", (request) => {
    const { handlers, fetch, match } = worker();
    const respondWith = vi.fn();
    handlers.get("fetch")!({ request, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(match).not.toHaveBeenCalled();
  });

  it("shows the offline page, never cached game state, for failed navigation", async () => {
    const { handlers, offline, match } = worker();
    let response: Promise<Response> | undefined;
    handlers.get("fetch")!({
      request: { url: "https://becca.test/game/ABC", method: "GET", mode: "navigate" },
      respondWith: (value: Promise<Response>) => { response = value; },
    });
    expect(await response).toBe(offline);
    expect(match).toHaveBeenCalledWith("/offline.html");
  });
});
