import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { createDb } from "@itadakimath/db";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/env.js";
import { invalidateCatalog } from "../src/lib/catalog.js";

const url = process.env.TEST_DATABASE_URL ?? "postgres://itadakimath:itadakimath@localhost:5432/itadakimath_test";

export function makeTestApp() {
  const env = loadEnv({ NODE_ENV: "test", DATABASE_URL: url, ITM_OPEN_REGISTRATION: "true" });
  const { db, close } = createDb(url, { max: 4 });
  invalidateCatalog();
  const app = createApp({ db, env });

  async function call<T = any>(method: string, path: string, opts: { body?: unknown; token?: string; headers?: Record<string, string> } = {}) {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    const res = await app.request(path, { method, headers, ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}) });
    const text = await res.text();
    return { status: res.status, body: (text ? JSON.parse(text) : null) as T, headers: res.headers };
  }

  async function signUp(locale: "en" | "ja" = "en") {
    const email = `u-${randomUUID()}@example.test`;
    const r = await call("POST", "/v1/auth/register", { body: { email, password: "correct horse battery", locale } });
    if (r.status !== 201) throw new Error(`register failed: ${r.status} ${JSON.stringify(r.body)}`);
    return { email, token: r.body.token as string, id: r.body.me.id as string };
  }

  async function reset() {
    // DELETE (not TRUNCATE … CASCADE): cascades only along ON DELETE CASCADE paths to user-owned rows,
    // leaving shared reference data (pack aliases, seed recipes) intact.
    await db.execute(sql`delete from users`);
  }

  return { app, db, call, signUp, reset, close };
}
