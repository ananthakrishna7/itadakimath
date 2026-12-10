import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createDb, runMigrations, seedMarketPack } from "@itadakimath/db";
import { createApp } from "./app.js";
import { loadEnv } from "./env.js";

const env = loadEnv();
await runMigrations(env.DATABASE_URL);
const { db } = createDb(env.DATABASE_URL);
await seedMarketPack(db, "JP");

const app = createApp({ db, env });

// Serve the built web app (single container, docs/SELF_HOSTING.md).
const webDist = env.ITM_WEB_DIST ?? resolve(fileURLToPath(new URL(".", import.meta.url)), "../../web/dist");
if (existsSync(webDist)) {
  app.use("/assets/*", serveStatic({ root: webDist }));
  app.get("*", serveStatic({ root: webDist, path: "index.html" }));
}

serve({ fetch: app.fetch, port: env.API_PORT, hostname: "0.0.0.0" }, (info) => {
  console.log(JSON.stringify({ level: "info", message: `itadakimath-api listening on :${info.port}`, web: existsSync(webDist) ? webDist : null }));
});
