import request from "supertest";

import { prisma } from "../../src/db";
import * as mailer from "../../src/services/mailer";
import { clearDatabase } from "../helpers/database";
import { getServer } from "../helpers/serverHarness";

const sent = jest.spyOn(mailer, "sendMail");

const credentials = { username: "alice", email: "alice@example.com", password: "old-secret" };

// The request answers before the mail goes out.
async function nextMailTo(email: string) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const mail = sent.mock.calls.map(([m]) => m).filter((m) => m.to === email).pop();
  return mail as { to: string; text: string } | undefined;
}
const tokenIn = (mail: { text: string }) => /token=([\w-]+)/.exec(mail.text)![1];
const forgot = (email: string) => request(getServer()).post("/api/users/forgot-password").send({ email });
const reset = (token: string, password: string) => request(getServer()).post("/api/users/reset-password").send({ token, password });
const login = (email: string, password: string) => request(getServer()).post("/api/users/login").send({ email, password });

beforeEach(async () => {
  await clearDatabase();
  sent.mockReset().mockResolvedValue(undefined);
  await request(getServer()).post("/api/users/register").send(credentials);
});

describe("Password reset", () => {
  it("emails a one-time link and the new password replaces the old one", async () => {
    expect((await forgot("Alice@Example.com")).statusCode).toBe(202);
    const mail = await nextMailTo("alice@example.com");
    expect(mail?.text).toContain("/reset-password?token=");

    expect((await reset(tokenIn(mail!), "brand-new-pass")).statusCode).toBe(200);
    expect((await login(credentials.email, "brand-new-pass")).statusCode).toBe(200);
    expect((await login(credentials.email, "old-secret")).statusCode).toBe(401);
  });

  it("answers the same for an unknown email and sends nothing", async () => {
    const res = await forgot("nobody@example.com");
    expect(res.statusCode).toBe(202);
    expect(res.body).toEqual({ status: "sent" });
    expect(await nextMailTo("nobody@example.com")).toBeUndefined();
  });

  it("stores only a hash and a link works once", async () => {
    await forgot(credentials.email);
    const token = tokenIn((await nextMailTo(credentials.email))!);
    const stored = await prisma.passwordResetToken.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).not.toContain(token);

    expect((await reset(token, "brand-new-pass")).statusCode).toBe(200);
    expect((await reset(token, "another-pass1")).statusCode).toBe(400);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it("rejects an expired, unknown or malformed link and a weak password", async () => {
    await forgot(credentials.email);
    const token = tokenIn((await nextMailTo(credentials.email))!);

    expect((await reset("x".repeat(43), "brand-new-pass")).statusCode).toBe(400);
    expect((await reset("short", "brand-new-pass")).statusCode).toBe(400);
    expect((await reset(token, "abc")).statusCode).toBe(400);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(token, "brand-new-pass")).statusCode).toBe(400);
    expect((await login(credentials.email, "old-secret")).statusCode).toBe(200);
  });

  it("does not send a second email within the cooldown and a newer link replaces the older one", async () => {
    await forgot(credentials.email);
    await forgot(credentials.email);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sent).toHaveBeenCalledTimes(1);

    await prisma.passwordResetToken.updateMany({ data: { createdAt: new Date(Date.now() - 120_000) } });
    const first = tokenIn((await nextMailTo(credentials.email))!);
    await forgot(credentials.email);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sent).toHaveBeenCalledTimes(2);
    expect((await reset(first, "brand-new-pass")).statusCode).toBe(400);
  });

  it("ends the sessions issued before the reset", async () => {
    const session = await login(credentials.email, "old-secret");
    const cookie = session.headers["set-cookie"];
    expect((await request(getServer()).get("/api/users/me").set("Cookie", cookie)).statusCode).toBe(200);

    await new Promise((resolve) => setTimeout(resolve, 1100));
    await forgot(credentials.email);
    await reset(tokenIn((await nextMailTo(credentials.email))!), "brand-new-pass");

    expect((await request(getServer()).get("/api/users/me").set("Cookie", cookie)).statusCode).toBe(401);
    const fresh = await login(credentials.email, "brand-new-pass");
    expect((await request(getServer()).get("/api/users/me").set("Cookie", fresh.headers["set-cookie"])).statusCode).toBe(200);
  });

  it("lets a Google-only account choose a password", async () => {
    await prisma.user.create({ data: { username: "gina", email: "gina@example.com", googleId: "g-123", password: null } });
    await forgot("gina@example.com");
    const mail = await nextMailTo("gina@example.com");
    expect((await reset(tokenIn(mail!), "gina-password")).statusCode).toBe(200);
    expect((await login("gina@example.com", "gina-password")).statusCode).toBe(200);
  });

  it("sends nothing to a deleted account", async () => {
    await prisma.user.update({ where: { username: "alice" }, data: { deletedAt: new Date() } });
    await forgot(credentials.email);
    expect(await nextMailTo(credentials.email)).toBeUndefined();
  });
});
