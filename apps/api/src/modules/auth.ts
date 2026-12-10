import { and, count, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { LoginBody, MeUpdateBody, RegisterBody, type Me } from "@itadakimath/contracts";
import { schema as s, type Db } from "@itadakimath/db";
import { uuidv7 } from "uuidv7";
import type { AppEnv, User } from "../context.js";
import { createSession, hashPassword, readToken, requireUser, revokeSession, SESSION_COOKIE, verifyPassword } from "../lib/auth.js";
import { problem } from "../lib/problem.js";
import { isValidTimeZone } from "../lib/time.js";
import { validate } from "../lib/validate.js";

// A real argon2id hash of a random string, so unknown-email logins take the same time as wrong passwords.
let dummyHash: Promise<string> | null = null;
const timingSafeDummy = () => (dummyHash ??= hashPassword(crypto.randomUUID()));

export async function toMe(db: Db, user: User): Promise<Me> {
  const [p] = await db.select({ n: count() }).from(s.userProfiles).where(eq(s.userProfiles.userId, user.id));
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    locale: user.locale as Me["locale"],
    timezone: user.timezone,
    marketCode: user.marketCode,
    status: user.status,
    isAdmin: user.isAdmin,
    hasProfile: (p?.n ?? 0) > 0,
  };
}

export const auth = new Hono<AppEnv>()
  .post("/auth/register", validate("json", RegisterBody), async (c) => {
    const body = c.req.valid("json");
    if (!isValidTimeZone(body.timezone)) throw problem(400, "auth.invalid_timezone", "Unknown timezone");
    const db = c.get("db");
    const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(s.users);
    const firstUser = n === 0;
    if (!firstUser && !c.get("env").ITM_OPEN_REGISTRATION) throw problem(403, "auth.registration_closed", "Registration is closed on this instance");
    const [existing] = await db.select({ id: s.users.id }).from(s.users).where(sql`lower(${s.users.email}) = lower(${body.email})`);
    if (existing) throw problem(409, "auth.email_taken", "Email already registered");

    const id = uuidv7();
    const passwordHash = await hashPassword(body.password);
    await db.transaction(async (tx) => {
      await tx.insert(s.users).values({ id, email: body.email, displayName: body.displayName ?? null, locale: body.locale, timezone: body.timezone, marketCode: "JP", isAdmin: firstUser });
      await tx.insert(s.authIdentities).values({ id: uuidv7(), userId: id, provider: "password", providerSubject: body.email.toLowerCase(), passwordHash });
    });
    const session = await createSession(db, id, c.req.header("user-agent"));
    setCookie(c, SESSION_COOKIE, session.token, cookieOpts(c.get("env").NODE_ENV, session.expiresAt));
    const [user] = await db.select().from(s.users).where(eq(s.users.id, id));
    return c.json({ me: await toMe(db, user!), token: session.token }, 201);
  })
  .post("/auth/login", validate("json", LoginBody), async (c) => {
    const { email, password } = c.req.valid("json");
    const db = c.get("db");
    const [row] = await db
      .select({ user: s.users, hash: s.authIdentities.passwordHash })
      .from(s.authIdentities)
      .innerJoin(s.users, eq(s.users.id, s.authIdentities.userId))
      .where(and(eq(s.authIdentities.provider, "password"), eq(s.authIdentities.providerSubject, email.toLowerCase())))
      .orderBy(desc(s.users.createdAt));
    const ok = row?.hash ? await verifyPassword(row.hash, password) : (await verifyPassword(await timingSafeDummy(), password), false);
    if (!row || !ok || row.user.status === "deleted") throw problem(401, "auth.invalid_credentials", "Email or password is incorrect");
    const session = await createSession(db, row.user.id, c.req.header("user-agent"));
    setCookie(c, SESSION_COOKIE, session.token, cookieOpts(c.get("env").NODE_ENV, session.expiresAt));
    return c.json({ me: await toMe(db, row.user), token: session.token });
  })
  .post("/auth/logout", async (c) => {
    const token = readToken(c.req.header("authorization"), getCookie(c, SESSION_COOKIE));
    if (token) await revokeSession(c.get("db"), token);
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  })
  .get("/me", requireUser, async (c) => c.json(await toMe(c.get("db"), c.get("user"))))
  .patch("/me", requireUser, validate("json", MeUpdateBody), async (c) => {
    const body = c.req.valid("json");
    if (body.timezone && !isValidTimeZone(body.timezone)) throw problem(400, "auth.invalid_timezone", "Unknown timezone");
    const db = c.get("db");
    const [user] = await db.update(s.users).set({ ...body, updatedAt: new Date() }).where(eq(s.users.id, c.get("user").id)).returning();
    return c.json(await toMe(db, user!));
  });

function cookieOpts(nodeEnv: string, expires: Date) {
  return { httpOnly: true, sameSite: "Lax" as const, secure: nodeEnv === "production", path: "/", expires };
}
