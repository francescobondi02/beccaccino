import request from "supertest";

import { prisma } from "../../src/db";
import { clearDatabase } from "../helpers/database";
import { getServer } from "../helpers/serverHarness";

beforeEach(async () => {
  await clearDatabase();
});

describe("Auth Lifecycle", () => {
  const credentials = { username: "testuser", email: "testuser@example.com", password: "secure123" };

  describe("Registration", () => {
    it("registers successfully and returns user without password", async () => {
      const res = await request(getServer())
        .post("/api/users/register")
        .send(credentials);

      expect(res.statusCode).toBe(201);
      expect(res.body.username).toBe("testuser");
      expect(res.body.id).toBeDefined();
      expect(res.body.password).toBeUndefined();
    });

    it("sets an httpOnly auth cookie on registration", async () => {
      const res = await request(getServer())
        .post("/api/users/register")
        .send(credentials);

      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain("authToken");
      expect(cookies[0]).toContain("HttpOnly");
    });

    it("rejects registration with missing username", async () => {
      const res = await request(getServer())
        .post("/api/users/register")
        .send({ password: "123456" });

      expect(res.statusCode).toBe(400);
    });

    it("rejects registration with missing password", async () => {
      const res = await request(getServer())
        .post("/api/users/register")
        .send({ username: "user" });

      expect(res.statusCode).toBe(400);
    });

    it("rejects registration with short password (< 6 chars)", async () => {
      const res = await request(getServer())
        .post("/api/users/register")
        .send({ username: "user", password: "abc" });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toMatch(/6 characters/i);
    });

    it("rejects duplicate username", async () => {
      await request(getServer()).post("/api/users/register").send(credentials);

      const res = await request(getServer())
        .post("/api/users/register")
        .send({ username: "testuser", email: "other@example.com", password: "different" });

      expect(res.statusCode).toBe(409);
      expect(res.body.error).toMatch(/already/i);
    });
  });

  describe("Login", () => {
    beforeEach(async () => {
      await request(getServer()).post("/api/users/register").send(credentials);
    });

    it("logs in successfully with correct credentials", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send(credentials);

      expect(res.statusCode).toBe(200);
      expect(res.body.username).toBe("testuser");
      expect(res.body.password).toBeUndefined();
    });

    it("sets a same-site auth cookie on login", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send(credentials);

      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/^authToken=.*HttpOnly.*SameSite=Lax/);
    });

    it("rejects login with wrong password", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send({ email: "testuser@example.com", password: "wrongpass" });

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it("rejects login with an unknown email", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send({ email: "ghost@example.com", password: "nope123" });

      expect(res.statusCode).toBe(401);
    });

    it("rejects login with missing fields", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send({ email: "testuser@example.com" });

      expect(res.statusCode).toBe(400);
    });

    it("does not log in by username on the web", async () => {
      const res = await request(getServer())
        .post("/api/users/login")
        .send({ username: "testuser", password: "secure123" });

      expect(res.statusCode).toBe(400);
    });
  });

  describe("GET /api/users/me (session check)", () => {
    describe("Native registration", () => {
      it("creates the account and returns a bearer session without a cookie", async () => {
        const registration = await request(getServer())
          .post("/api/users/native/register")
          .send(credentials);

        expect(registration.statusCode).toBe(201);
        expect(registration.headers["set-cookie"]).toBeUndefined();
        expect(registration.headers["cache-control"]).toBe("no-store");
        expect(registration.body.user.username).toBe(credentials.username);
        expect(registration.body.user.password).toBeUndefined();

        const me = await request(getServer())
          .get("/api/users/me")
          .set("Authorization", `Bearer ${registration.body.token}`);
        expect(me.statusCode).toBe(200);
        expect(me.body.id).toBe(registration.body.user.id);
      });

      it.each([
        ["duplicate username", credentials, 409],
        ["short username", { username: "ab", password: "secure123" }, 400],
        ["short password", { username: "newuser", password: "abc" }, 400],
        ["missing password", { username: "newuser" }, 400],
      ])("rejects %s like browser registration", async (_case, body, status) => {
        await request(getServer()).post("/api/users/register").send(credentials);

        const response = await request(getServer())
          .post("/api/users/native/register")
          .send(body);
        expect(response.statusCode).toBe(status);
        expect(response.body.token).toBeUndefined();
        expect(response.headers["set-cookie"]).toBeUndefined();
      });
    });

    describe("Native login", () => {
      beforeEach(async () => {
        await request(getServer()).post("/api/users/register").send(credentials);
      });

      it("returns a bearer session without changing the browser cookie contract", async () => {
        const login = await request(getServer())
          .post("/api/users/native/login")
          .send(credentials);

        expect(login.statusCode).toBe(200);
        expect(login.headers["set-cookie"]).toBeUndefined();
        expect(login.headers["cache-control"]).toBe("no-store");
        expect(login.body.user.username).toBe(credentials.username);
        expect(login.body.user.password).toBeUndefined();
        expect(typeof login.body.token).toBe("string");

        const me = await request(getServer())
          .get("/api/users/me")
          .set("Authorization", `Bearer ${login.body.token}`);
        expect(me.statusCode).toBe(200);
        expect(me.body.id).toBe(login.body.user.id);

        const browser = await request(getServer())
          .post("/api/users/login")
          .send(credentials);
        expect(browser.statusCode).toBe(200);
        expect(browser.body.token).toBeUndefined();
        const cookie = browser.headers["set-cookie"][0].split(";")[0];
        const browserMe = await request(getServer())
          .get("/api/users/me")
          .set("Cookie", cookie);
        expect(browserMe.statusCode).toBe(200);
        expect(browserMe.body.id).toBe(login.body.user.id);
      });

      it("rejects incorrect native credentials without issuing a token or cookie", async () => {
        const response = await request(getServer())
          .post("/api/users/native/login")
          .send({ ...credentials, password: "wrongpass" });
        expect(response.statusCode).toBe(401);
        expect(response.body.token).toBeUndefined();
        expect(response.headers["set-cookie"]).toBeUndefined();
      });

      it.each(["Basic invalid", "Bearer", "Bearer invalid.token.value"])(
        "does not let invalid explicit authorization fall through to a cookie: %s",
        async (authorization) => {
          const browser = await request(getServer()).post("/api/users/login").send(credentials);
          const response = await request(getServer())
            .get("/api/users/me")
            .set("Cookie", browser.headers["set-cookie"][0].split(";")[0])
            .set("Authorization", authorization);
          expect(response.statusCode).toBe(401);
        },
      );

      it("rejects a native token after the account is deleted", async () => {
        const login = await request(getServer()).post("/api/users/native/login").send(credentials);
        expect(login.statusCode).toBe(200);
        await prisma.user.update({
          where: { id: login.body.user.id },
          data: { deletedAt: new Date(), password: null },
        });
        const response = await request(getServer())
          .get("/api/users/me")
          .set("Authorization", `Bearer ${login.body.token}`);
        expect(response.statusCode).toBe(401);
      });
    });

    it("rejects a valid cookie after its user is deleted", async () => {
      const registerRes = await request(getServer())
        .post("/api/users/register")
        .send(credentials);
      const cookie = registerRes.headers["set-cookie"][0].split(";")[0];

      await prisma.user.update({
        where: { id: registerRes.body.id },
        data: {
          deletedAt: new Date(),
          username: `deleted_${registerRes.body.id}`,
          password: null,
        },
      });

      const res = await request(getServer())
        .get("/api/users/me")
        .set("Cookie", cookie);

      expect(res.statusCode).toBe(401);
      expect(res.body).toEqual({ error: "Invalid or expired token" });
    });
  });

  describe("POST /api/users/logout", () => {
    it("clears the auth cookie even when the session is no longer valid", async () => {
      const res = await request(getServer())
        .post("/api/users/logout")
        .set("Cookie", "authToken=expired.or.deleted");

      expect(res.statusCode).toBe(200);
      expect(res.body.message).toMatch(/logged out/i);
      expect(res.headers["set-cookie"][0]).toMatch(/^authToken=;.*Expires=Thu, 01 Jan 1970/);
    });
  });
});

describe("Email accounts", () => {
  const register = (body: Record<string, unknown>) =>
    request(getServer()).post("/api/users/register").send(body);
  const login = (body: Record<string, unknown>) =>
    request(getServer()).post("/api/users/login").send(body);
  const account = { username: "giulia", password: "secure123", email: "Giulia@Example.com" };

  it("stores the email lowercase", async () => {
    const res = await register(account);

    expect(res.statusCode).toBe(201);
    expect(res.body.email).toBe("giulia@example.com");
  });

  it("logs in with the email in any case", async () => {
    await register(account);

    const res = await login({ email: "GIULIA@example.COM", password: "secure123" });

    expect(res.statusCode).toBe(200);
    expect(res.body.username).toBe("giulia");
  });

  it("rejects a wrong password for an email login", async () => {
    await register(account);

    const res = await login({ email: "giulia@example.com", password: "nope" });

    expect(res.statusCode).toBe(401);
  });

  it("rejects an email that is already registered, in any case", async () => {
    await register(account);

    const res = await register({ username: "other", password: "secure123", email: "GIULIA@example.com" });

    expect(res.statusCode).toBe(409);
  });

  it("rejects an invalid email", async () => {
    const res = await register({ ...account, email: "not-an-email" });

    expect(res.statusCode).toBe(400);
  });

  it("requires an email to register on the web", async () => {
    const res = await register({ username: "giulia", password: "secure123" });

    expect(res.statusCode).toBe(400);
  });

  it("lets the native app register with a username only", async () => {
    const res = await request(getServer())
      .post("/api/users/native/register")
      .send({ username: "nativeuser", password: "secure123" });

    expect(res.statusCode).toBe(201);
  });
});
