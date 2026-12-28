import { parsePushKeys } from "../../src/http/input/push";

describe("Push subscription input", () => {
  const valid = { endpoint: "https://push.example/abc", keys: { p256dh: "key", auth: "secret" } };

  it("reads a PushSubscription JSON body", () => {
    expect(parsePushKeys(valid)).toEqual({ endpoint: valid.endpoint, p256dh: "key", auth: "secret" });
  });

  it.each([
    ["no body", undefined],
    ["http endpoint", { ...valid, endpoint: "http://push.example/abc" }],
    ["missing keys", { endpoint: valid.endpoint }],
    ["empty auth", { ...valid, keys: { p256dh: "key", auth: "" } }],
    ["oversized endpoint", { ...valid, endpoint: `https://${"a".repeat(1100)}` }],
  ])("rejects %s", (_name, body) => {
    expect(() => parsePushKeys(body as never)).toThrow();
  });
});
