import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeTestApp } from "./helpers.js";

const t = makeTestApp();
beforeAll(() => t.reset());
afterAll(() => t.close());

describe("auth", () => {
  it("registers the first user as admin and returns a session", async () => {
    const r = await t.call("POST", "/v1/auth/register", { body: { email: "First@Example.test", password: "correct horse battery" } });
    expect(r.status).toBe(201);
    expect(r.body.me).toMatchObject({ email: "First@Example.test", isAdmin: true, hasProfile: false, status: "onboarding" });
    expect(r.headers.get("set-cookie")).toMatch(/itm_session=.*HttpOnly/i);
    const me = await t.call("GET", "/v1/me", { token: r.body.token });
    expect(me.body.email).toBe("First@Example.test");
  });

  it("rejects duplicate emails case-insensitively", async () => {
    const r = await t.call("POST", "/v1/auth/register", { body: { email: "first@example.test", password: "correct horse battery" } });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe("auth.email_taken");
  });

  it("logs in and rejects wrong passwords with the same error as unknown emails", async () => {
    expect((await t.call("POST", "/v1/auth/login", { body: { email: "first@example.test", password: "correct horse battery" } })).status).toBe(200);
    const wrong = await t.call("POST", "/v1/auth/login", { body: { email: "first@example.test", password: "nope nope nope" } });
    const unknown = await t.call("POST", "/v1/auth/login", { body: { email: "nobody@example.test", password: "nope nope nope" } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.code).toBe(unknown.body.code);
  });

  it("requires auth and returns problem details", async () => {
    const r = await t.call("GET", "/v1/inventory");
    expect(r.status).toBe(401);
    expect(r.headers.get("content-type")).toContain("application/problem+json");
    expect(r.body).toMatchObject({ status: 401, code: "auth.required" });
  });

  it("blocks cookie-authenticated writes without the client header (CSRF)", async () => {
    const login = await t.call("POST", "/v1/auth/login", { body: { email: "first@example.test", password: "correct horse battery" } });
    const cookie = `itm_session=${login.body.token}`;
    const blocked = await t.call("PATCH", "/v1/me", { body: { locale: "ja" }, headers: { cookie } });
    expect(blocked.status).toBe(403);
    const ok = await t.call("PATCH", "/v1/me", { body: { locale: "ja" }, headers: { cookie, "x-itadakimath-client": "web" } });
    expect(ok.status).toBe(200);
    expect(ok.body.locale).toBe("ja");
  });

  it("revokes the session on logout", async () => {
    const login = await t.call("POST", "/v1/auth/login", { body: { email: "first@example.test", password: "correct horse battery" } });
    expect((await t.call("POST", "/v1/auth/logout", { token: login.body.token })).status).toBe(204);
    expect((await t.call("GET", "/v1/me", { token: login.body.token })).status).toBe(401);
  });

  it("validates input with field errors", async () => {
    const r = await t.call("POST", "/v1/auth/register", { body: { email: "not-an-email", password: "short" } });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe("validation_failed");
    expect(r.body.errors.map((e: { path: string }) => e.path).sort()).toEqual(["email", "password"]);
  });
});

describe("timezones", () => {
  it("works with legacy IANA aliases the database may not know (Asia/Calcutta)", async () => {
    const r = await t.call("POST", "/v1/auth/register", { body: { email: "kolkata@example.test", password: "correct horse battery", timezone: "Asia/Calcutta" } });
    expect(r.status).toBe(201);
    const token = r.body.token as string;
    expect((await t.call("GET", "/v1/budgets/2026-12/status", { token })).status).toBe(200);
    expect((await t.call("GET", "/v1/journal", { token })).status).toBe(200);
    expect((await t.call("GET", "/v1/expenses", { token })).status).toBe(200);
  });

  it("rejects unknown timezones", async () => {
    const r = await t.call("POST", "/v1/auth/register", { body: { email: "mars@example.test", password: "correct horse battery", timezone: "Mars/Olympus" } });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe("auth.invalid_timezone");
  });
});
