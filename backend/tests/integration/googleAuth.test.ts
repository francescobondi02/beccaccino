import request from "supertest";

import { prisma } from "../../src/db";
import { unauthorized } from "../../src/http/errors";
import * as googleIdentity from "../../src/services/googleIdentity";
import { clearDatabase } from "../helpers/database";
import { getServer } from "../helpers/serverHarness";

const verify = jest.spyOn(googleIdentity, "verifyGoogleCredential");

const alice = { sub: "google-alice", email: "alice@example.com", name: "Alice Rossi" };

const signIn = (credential = "token") =>
  request(getServer()).post("/api/users/google").send({ credential });

beforeEach(async () => {
  await clearDatabase();
  verify.mockReset().mockResolvedValue(alice);
});

describe("Google sign-in", () => {
  it("creates an account on first sign-in and sets the auth cookie", async () => {
    const res = await signIn();

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ username: "Alice Rossi", email: "alice@example.com" });
    expect(res.body.password).toBeUndefined();
    expect(res.headers["set-cookie"][0]).toContain("HttpOnly");
  });

  it("signs the same Google account into the same user", async () => {
    const first = await signIn();
    const second = await signIn();

    expect(second.body.id).toBe(first.body.id);
    expect(await prisma.user.count()).toBe(1);
  });

  describe("when a password account already has the Google email", () => {
    const registerMallory = () =>
      request(getServer())
        .post("/api/users/register")
        .send({ username: "mallory", password: "secure123", email: "alice@example.com" });
    const link = (password: string) =>
      request(getServer()).post("/api/users/google/link").send({ credential: "token", password });

    it("asks to link instead of silently creating a second account", async () => {
      await registerMallory();

      const res = await signIn();

      expect(res.statusCode).toBe(409);
      expect(res.body).toMatchObject({ code: "google_email_in_use", username: "mallory" });
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(await prisma.user.count()).toBe(1);
    });

    it("creates a separate account when the user asks for one", async () => {
      const existing = await registerMallory();

      const res = await request(getServer()).post("/api/users/google").send({ credential: "token", createNew: true });

      expect(res.statusCode).toBe(200);
      expect(res.body.id).not.toBe(existing.body.id);
      expect(res.body.email).toBeNull();
    });

    it("links Google to the password account with its password", async () => {
      const existing = await registerMallory();

      const res = await link("secure123");

      expect(res.statusCode).toBe(200);
      expect(res.body.id).toBe(existing.body.id);
      expect(res.headers["set-cookie"][0]).toContain("HttpOnly");
      const again = await signIn();
      expect(again.statusCode).toBe(200);
      expect(again.body.id).toBe(existing.body.id);
      expect(await prisma.user.count()).toBe(1);
    });

    it("keeps the password working after linking", async () => {
      await registerMallory();
      await link("secure123");

      const res = await request(getServer())
        .post("/api/users/login")
        .send({ email: "alice@example.com", password: "secure123" });

      expect(res.statusCode).toBe(200);
    });

    it("does not link with a wrong password", async () => {
      await registerMallory();

      const res = await link("wrong-password");

      expect(res.statusCode).toBe(401);
      expect((await prisma.user.findFirst({ where: { username: "mallory" } }))?.googleId).toBeNull();
    });

    it("has nothing to link when no password account has that email", async () => {
      const res = await link("secure123");

      expect(res.statusCode).toBe(401);
    });
  });

  it("gives a unique username when the name is taken", async () => {
    await request(getServer()).post("/api/users/register").send({ username: "Alice Rossi", email: "other@example.com", password: "secure123" });

    const res = await signIn();

    expect(res.statusCode).toBe(200);
    expect(res.body.username).toMatch(/^Alice Rossi_\d{4}$/);
  });

  it("keeps generated usernames within the length cap", async () => {
    verify.mockResolvedValue({ ...alice, name: "A very long display name indeed" });

    const res = await signIn();

    expect(res.body.username.length).toBeLessThanOrEqual(20);
  });

  it("cannot sign in to a Google-only account with a password", async () => {
    await signIn();

    const res = await request(getServer())
      .post("/api/users/login")
      .send({ email: "alice@example.com", password: "anything" });

    expect(res.statusCode).toBe(401);
  });

  it("frees the Google account when the user deletes their account", async () => {
    const first = await signIn();
    const cookie = first.headers["set-cookie"];
    await request(getServer()).delete("/api/users/me").set("Cookie", cookie).expect(200);

    const again = await signIn();

    expect(again.body.id).not.toBe(first.body.id);
  });

  it("rejects an invalid credential", async () => {
    verify.mockRejectedValue(unauthorized("Invalid Google credential"));

    const res = await signIn("forged");

    expect(res.statusCode).toBe(401);
    expect(await prisma.user.count()).toBe(0);
  });

  it("rejects a missing credential", async () => {
    const res = await request(getServer()).post("/api/users/google").send({});

    expect(res.statusCode).toBe(400);
    expect(verify).not.toHaveBeenCalled();
  });
});
