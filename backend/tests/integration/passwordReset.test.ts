import request from "supertest";

import { prisma } from "../../src/db";
import * as mailer from "../../src/services/mailer";
import { clearDatabase } from "../helpers/database";
import { getServer } from "../helpers/serverHarness";

const sent = jest.spyOn(mailer, "sendMail");

const credentials = { username: "alice", email: "alice@example.com", password: "old-secret" };
const WRONG = "000000";

// The request answers before the mail goes out.
async function codeSentTo(email: string) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const mail = sent.mock.calls.map(([m]) => m).filter((m) => m.to === email).pop();
  return mail ? { mail, code: /\b(\d{6})\b/.exec(mail.subject)![1] } : undefined;
}
const forgot = (email: string) => request(getServer()).post("/api/users/forgot-password").send({ email });
const verify = (email: string, code: string) => request(getServer()).post("/api/users/reset-password/verify").send({ email, code });
const reset = (ticket: string, password: string) => request(getServer()).post("/api/users/reset-password").send({ ticket, password });
const login = (email: string, password: string) => request(getServer()).post("/api/users/login").send({ email, password });

beforeEach(async () => {
  await clearDatabase();
  sent.mockReset().mockResolvedValue(undefined);
  await request(getServer()).post("/api/users/register").send(credentials);
});

describe("Password reset with a code", () => {
  it("mails a 6 digit code that clients can pick up, and the flow signs the person in with the new password", async () => {
    expect((await forgot("Alice@Example.com")).statusCode).toBe(202);
    const { mail, code } = (await codeSentTo("alice@example.com"))!;
    expect(code).toMatch(/^\d{6}$/);
    expect(mail.subject).toContain("codice di verifica");
    expect(mail.text).toContain(`Il tuo codice di verifica BECCA è ${code}`);
    expect(mail.html).toContain(`>${code}</td>`);

    const ticket = (await verify("alice@example.com", code)).body.ticket;
    expect(ticket).toBeDefined();
    const done = await reset(ticket, "brand-new-pass");
    expect(done.statusCode).toBe(200);
    expect(done.body).toMatchObject({ username: "alice" });
    expect(done.headers["set-cookie"][0]).toContain("authToken");
    expect((await login(credentials.email, "brand-new-pass")).statusCode).toBe(200);
    expect((await login(credentials.email, "old-secret")).statusCode).toBe(401);
  });

  it("answers the same for an unknown email and sends nothing", async () => {
    const res = await forgot("nobody@example.com");
    expect(res.statusCode).toBe(202);
    expect(res.body).toEqual({ status: "sent" });
    expect(await codeSentTo("nobody@example.com")).toBeUndefined();
    expect((await verify("nobody@example.com", "123456")).statusCode).toBe(400);
  });

  it("stores no readable code or ticket", async () => {
    await forgot(credentials.email);
    const { code } = (await codeSentTo(credentials.email))!;
    const [row] = await prisma.passwordResetToken.findMany();
    expect(row.codeHash).not.toContain(code);
    const ticket = (await verify(credentials.email, code)).body.ticket;
    const [after] = await prisma.passwordResetToken.findMany();
    expect(after.codeHash).toBeNull();
    expect(after.ticketHash).not.toContain(ticket);
  });

  it("allows 5 guesses, then the code is gone even if the next guess is right", async () => {
    await forgot(credentials.email);
    const { code } = (await codeSentTo(credentials.email))!;
    const wrong = code === WRONG ? "111111" : WRONG;
    for (let attempt = 0; attempt < 5; attempt++) expect((await verify(credentials.email, wrong)).statusCode).toBe(400);
    expect((await verify(credentials.email, code)).statusCode).toBe(400);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it("rejects a malformed or expired code, and a code works only once", async () => {
    await forgot(credentials.email);
    const { code } = (await codeSentTo(credentials.email))!;
    expect((await verify(credentials.email, "12345")).statusCode).toBe(400);
    expect((await verify(credentials.email, "abcdef")).statusCode).toBe(400);

    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await verify(credentials.email, code)).statusCode).toBe(400);

    await prisma.passwordResetToken.deleteMany();
    await prisma.user.findFirstOrThrow(); // keep the account
    await forgot(credentials.email);
    const second = (await codeSentTo(credentials.email))!.code;
    expect((await verify(credentials.email, second)).statusCode).toBe(200);
    expect((await verify(credentials.email, second)).statusCode).toBe(400);
  });

  it("rejects a bad ticket, an expired ticket and a weak password; a ticket works once", async () => {
    await forgot(credentials.email);
    const { code } = (await codeSentTo(credentials.email))!;
    const ticket = (await verify(credentials.email, code)).body.ticket;

    expect((await reset("x".repeat(43), "brand-new-pass")).statusCode).toBe(400);
    expect((await reset(ticket, "abc")).statusCode).toBe(400);
    expect((await reset(ticket, "brand-new-pass")).statusCode).toBe(200);
    expect((await reset(ticket, "another-pass1")).statusCode).toBe(400);

    await forgot(credentials.email);
    await prisma.passwordResetToken.updateMany({ data: { createdAt: new Date(Date.now() - 120_000) } });
    await forgot(credentials.email);
    const next = (await codeSentTo(credentials.email))!.code;
    const expired = (await verify(credentials.email, next)).body.ticket;
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(expired, "yet-another1")).statusCode).toBe(400);
  });

  it("does not send a second email within the cooldown, and a newer code replaces the older one", async () => {
    await forgot(credentials.email);
    await forgot(credentials.email);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sent).toHaveBeenCalledTimes(1);

    await prisma.passwordResetToken.updateMany({ data: { createdAt: new Date(Date.now() - 120_000) } });
    const first = (await codeSentTo(credentials.email))!.code;
    await forgot(credentials.email);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sent).toHaveBeenCalledTimes(2);
    const second = (await codeSentTo(credentials.email))!.code;
    if (first !== second) expect((await verify(credentials.email, first)).statusCode).toBe(400);
  });

  it("ends the sessions issued before the reset", async () => {
    const session = await login(credentials.email, "old-secret");
    const cookie = session.headers["set-cookie"];
    expect((await request(getServer()).get("/api/users/me").set("Cookie", cookie)).statusCode).toBe(200);

    await new Promise((resolve) => setTimeout(resolve, 1100));
    await forgot(credentials.email);
    const { code } = (await codeSentTo(credentials.email))!;
    const ticket = (await verify(credentials.email, code)).body.ticket;
    const done = await reset(ticket, "brand-new-pass");

    expect((await request(getServer()).get("/api/users/me").set("Cookie", cookie)).statusCode).toBe(401);
    expect((await request(getServer()).get("/api/users/me").set("Cookie", done.headers["set-cookie"])).statusCode).toBe(200);
  });

  it("lets a Google-only account choose a password", async () => {
    await prisma.user.create({ data: { username: "gina", email: "gina@example.com", googleId: "g-123", password: null } });
    await forgot("gina@example.com");
    const { code } = (await codeSentTo("gina@example.com"))!;
    const ticket = (await verify("gina@example.com", code)).body.ticket;
    expect((await reset(ticket, "gina-password")).statusCode).toBe(200);
    expect((await login("gina@example.com", "gina-password")).statusCode).toBe(200);
  });

  it("sends nothing to a deleted account", async () => {
    await prisma.user.update({ where: { username: "alice" }, data: { deletedAt: new Date() } });
    await forgot(credentials.email);
    expect(await codeSentTo(credentials.email)).toBeUndefined();
  });
});
