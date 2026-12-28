import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker(openClients = 0, visibility = "hidden") {
  const handlers = new Map<string, (event: unknown) => void>();
  const offline = new Response("Offline");
  const match = vi.fn().mockResolvedValue(offline);
  const fetch = vi.fn().mockRejectedValue(new Error("Offline"));
  const remove = vi.fn();
  const showNotification = vi.fn().mockResolvedValue(undefined);
  runInNewContext(readFileSync(new URL("../pwa/service-worker.js", import.meta.url), "utf8"), {
    self: {
      location: { origin: "https://becca.test" },
      clients: { matchAll: vi.fn().mockResolvedValue(Array.from({ length: openClients }, () => ({ visibilityState: visibility }))), claim: vi.fn() },
      registration: { showNotification },
      addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler),
    },
    caches: { match, open: vi.fn(), keys: vi.fn().mockResolvedValue(["becca-shell-old", "unrelated-cache"]), delete: remove },
    fetch,
    URL,
  });
  return { handlers, fetch, match, offline, remove, showNotification };
}

async function receivePush(handlers: Map<string, (event: unknown) => void>) {
  let pending: Promise<unknown> | undefined;
  handlers.get("push")!({
    data: { json: () => ({ title: "È il tuo turno", body: "Il tavolo ti aspetta.", url: "/game/ABC", tag: "ABC" }) },
    waitUntil: (value: Promise<unknown>) => { pending = value; },
  });
  await pending;
}

describe("PWA installability", () => {
  const manifest = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
  const exists = (src: string) => existsSync(new URL(`../public${src}`, import.meta.url));

  it("ships every icon, with separate any and maskable purposes", () => {
    const purposes = manifest.icons.map((icon: { purpose: string }) => icon.purpose);
    expect(purposes).toEqual(expect.arrayContaining(["any", "maskable"]));
    expect(purposes).not.toContain("any maskable");
    for (const { src } of manifest.icons) expect(exists(src), src).toBe(true);
    for (const shortcut of manifest.shortcuts) for (const { src } of shortcut.icons) expect(exists(src), src).toBe(true);
  });

  it("links existing iOS icon and splash images", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const hrefs = [...html.matchAll(/rel="apple-(?:touch-icon|touch-startup-image)" href="([^"]+)"/g)].map((match) => match[1]);
    expect(hrefs.length).toBeGreaterThan(1);
    for (const href of hrefs) expect(exists(href), href).toBe(true);
  });
});

describe("PWA push", () => {
  it("shows the notification only when no BECCA window is visible", async () => {
    const hidden = worker(1, "hidden");
    await receivePush(hidden.handlers);
    expect(hidden.showNotification).toHaveBeenCalledWith("È il tuo turno", expect.objectContaining({ tag: "ABC", data: { url: "/game/ABC" } }));

    const visible = worker(1, "visible");
    await receivePush(visible.handlers);
    expect(visible.showNotification).not.toHaveBeenCalled();
  });
});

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
