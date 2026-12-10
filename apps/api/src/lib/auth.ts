import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { schema as s } from "@itadakimath/db";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { problem } from "./problem.js";

export const SESSION_COOKIE = "itm_session";
export const CSRF_HEADER = "x-itadakimath-client";
const SESSION_DAYS = 30;

export const hashPassword = (password: string) => hash(password, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
export const verifyPassword = (hashed: string, password: string) => verify(hashed, password);

const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(db: AppEnv["Variables"]["db"], userId: string, deviceLabel?: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(s.sessions).values({ id: uuidv7(), userId, tokenHash: sha256(token), deviceLabel: deviceLabel ?? null, expiresAt });
  return { token, expiresAt };
}

export async function revokeSession(db: AppEnv["Variables"]["db"], token: string) {
  await db.update(s.sessions).set({ revokedAt: new Date() }).where(eq(s.sessions.tokenHash, sha256(token)));
}

export function readToken(header: string | undefined, cookie: string | undefined): string | undefined {
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return cookie;
}

/**
 * Cookie-authenticated mutating requests must carry the custom client header. A cross-site form
 * can't set it, and a cross-site fetch with it triggers a CORS preflight we never allow.
 */
export const csrfGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  const method = c.req.method;
  const usesCookie = !c.req.header("authorization") && getCookie(c, SESSION_COOKIE);
  if (usesCookie && !["GET", "HEAD", "OPTIONS"].includes(method) && !c.req.header(CSRF_HEADER)) {
    throw problem(403, "auth.csrf_header_missing", "Missing client header");
  }
  await next();
};

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = readToken(c.req.header("authorization"), getCookie(c, SESSION_COOKIE));
  if (!token) throw problem(401, "auth.required", "Sign in required");
  const db = c.get("db");
  const [row] = await db
    .select({ user: s.users })
    .from(s.sessions)
    .innerJoin(s.users, eq(s.users.id, s.sessions.userId))
    .where(and(eq(s.sessions.tokenHash, sha256(token)), isNull(s.sessions.revokedAt), gt(s.sessions.expiresAt, new Date())));
  if (!row || row.user.status === "deleted") throw problem(401, "auth.session_invalid", "Session expired");
  c.set("user", row.user);
  await next();
};
