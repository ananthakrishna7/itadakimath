import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { sql } from "drizzle-orm";
import type { Db } from "@itadakimath/db";
import type { AppEnv } from "./context.js";
import type { Env } from "./env.js";
import { HTTPException } from "hono/http-exception";
import { csrfGuard, requireUser } from "./lib/auth.js";
import { HttpProblem, sendProblem } from "./lib/problem.js";
import { auth } from "./modules/auth.js";
import { budget } from "./modules/budget.js";
import { foods } from "./modules/foods.js";
import { inventory } from "./modules/inventory.js";
import { journal } from "./modules/journal.js";
import { planning } from "./modules/planning.js";
import { profile } from "./modules/profile.js";
import { receipts } from "./modules/receipts.js";

export function createApp(deps: { db: Db; env: Env }) {
  const app = new Hono<AppEnv>();

  app.use(requestId());
  app.use(secureHeaders());
  app.use(async (c, next) => {
    c.set("db", deps.db);
    c.set("env", deps.env);
    await next();
  });

  app.get("/health", (c) => c.json({ service: "itadakimath-api", status: "ok" }));
  app.get("/health/ready", async (c) => {
    await deps.db.execute(sql`select 1`);
    return c.json({ service: "itadakimath-api", status: "ready" });
  });

  const v1 = new Hono<AppEnv>();
  v1.use(csrfGuard);
  v1.route("/", auth); // public: register, login, logout (/me routes carry their own guard)
  v1.use(requireUser); // everything mounted below requires a session — one lookup per request
  v1.route("/", profile);
  v1.route("/", foods);
  v1.route("/", inventory);
  v1.route("/", receipts);
  v1.route("/", journal);
  v1.route("/", budget);
  v1.route("/", planning);
  app.route("/v1", v1);
  // notFound must live on the root app: Hono ignores it on mounted sub-apps
  app.notFound((c) => sendProblem(c, new HttpProblem(404, "not_found", "Not found")));

  app.onError((err, c) => {
    if (err instanceof HttpProblem) return sendProblem(c, err);
    if (err instanceof HTTPException && err.status < 500) {
      // e.g. malformed JSON rejected by the validator
      return sendProblem(c, new HttpProblem(err.status, "bad_request", err.message || "Bad request"));
    }
    console.error(JSON.stringify({ level: "error", requestId: c.get("requestId" as never), message: err.message, stack: err.stack }));
    // never leak internals
    return sendProblem(c, new HttpProblem(500, "internal_error", "Something went wrong"));
  });

  return app;
}

export type App = ReturnType<typeof createApp>;
