import request from "supertest";

import { prisma } from "../../src/db";
import * as googleIdentity from "../../src/services/googleIdentity";
import { claimHandoff, createHandoff } from "../../src/services/googleHandoff";
import { clearDatabase } from "../helpers/database";
import { getServer } from "../helpers/serverHarness";

const verify = jest.spyOn(googleIdentity, "verifyGoogleCredential");
const alice = { sub: "google-alice", email: "alice@example.com", name: "Alice Rossi" };

const start = async () => (await request(getServer()).post("/api/users/google/handoff")).body as { code: string; secret: string };
const claim = (code: string, secret: string) =>
  request(getServer()).post("/api/users/google/handoff/claim").send({ code, secret });
const confirm = (handoffCode: string, extra: Record<string, unknown> = {}) =>
  request(getServer()).post("/api/users/google").send({ credential: "token", handoffCode, ...extra });

beforeEach(async () => {
  await clearDatabase();
  verify.mockReset().mockResolvedValue(alice);
});

describe("Google sign-in handed off to the installed app", () => {
  it("signs the app in once the browser confirms the code", async () => {
    const { code, secret } = await start();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    const waiting = await claim(code, secret);
    expect(waiting.statusCode).toBe(202);
    expect(waiting.headers["set-cookie"]).toBeUndefined();

    const confirmed = await confirm(code);
    expect(confirmed.statusCode).toBe(200);
    expect(confirmed.body).toEqual({ handoff: "approved" });
    expect(confirmed.headers["set-cookie"]).toBeUndefined();

    const done = await claim(code, secret);
    expect(done.statusCode).toBe(200);
    expect(done.body).toMatchObject({ username: "Alice Rossi", email: "alice@example.com" });
    expect(done.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(done.headers["cache-control"]).toBe("no-store");
  });

  it("accepts the code as typed, in any case and with a dash", async () => {
    const { code } = await start();

    const res = await confirm(`${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase());

    expect(res.statusCode).toBe(200);
  });

  it("gives the session to the app only once", async () => {
    const { code, secret } = await start();
    await confirm(code);
    await claim(code, secret);

    expect((await claim(code, secret)).statusCode).toBe(410);
  });

  it("refuses to collect a session without the secret", async () => {
    const { code } = await start();
    await confirm(code);

    const res = await claim(code, "0".repeat(48));

    expect(res.statusCode).toBe(410);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("creates no account for an unknown or already used code", async () => {
    const unknown = await confirm("ABCDEF");
    expect(unknown.statusCode).toBe(410);

    const { code } = await start();
    await confirm(code);
    const reused = await confirm(code);
    expect(reused.statusCode).toBe(410);
    expect(await prisma.user.count()).toBe(1);
  });

  it("rejects a malformed code and a bad Google credential", async () => {
    expect((await confirm("12")).statusCode).toBe(400);

    verify.mockRejectedValue(new Error("forged"));
    const { code } = await start();
    const res = await confirm(code);
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect((await claim(code, (await start()).secret)).statusCode).toBe(410);
  });

  it("goes through the link step when a password account has the same email", async () => {
    const existing = await request(getServer())
      .post("/api/users/register")
      .send({ username: "mallory", email: "alice@example.com", password: "secure123" });
    const { code, secret } = await start();

    const needsLink = await confirm(code);
    expect(needsLink.statusCode).toBe(409);
    expect(needsLink.body.code).toBe("google_email_in_use");
    expect((await claim(code, secret)).statusCode).toBe(202);

    const wrong = await request(getServer())
      .post("/api/users/google/link")
      .send({ credential: "token", password: "nope", handoffCode: code });
    expect(wrong.statusCode).toBe(401);

    const linked = await request(getServer())
      .post("/api/users/google/link")
      .send({ credential: "token", password: "secure123", handoffCode: code });
    expect(linked.statusCode).toBe(200);
    expect(linked.body).toEqual({ handoff: "approved" });

    const done = await claim(code, secret);
    expect(done.body.id).toBe(existing.body.id);
  });

  it("drops a sign-in that was never confirmed", () => {
    const { code, secret } = createHandoff(1_000);

    expect(claimHandoff(code, secret, 1_000 + 60_000)).toEqual({ status: "pending" });
    expect(() => claimHandoff(code, secret, 1_000 + 6 * 60_000)).toThrow(/expired/i);
  });
});
