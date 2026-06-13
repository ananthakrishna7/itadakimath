import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { pathToFileURL } from "node:url";

import { env } from "./config/env.js";
import { cachePlugin } from "./plugins/cache.js";
import { dbPlugin } from "./plugins/db.js";
import { aiRoutes } from "./routes/ai.js";
import { healthRoutes } from "./routes/health.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug"
    }
  });

  await app.register(helmet);
  await app.register(cors, {
    origin: env.WEB_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true
  });
  await app.register(rateLimit, {
    max: 120,
    timeWindow: "1 minute"
  });

  await app.register(cachePlugin);
  await app.register(dbPlugin);
  await app.register(healthRoutes, { prefix: "/health" });
  await app.register(aiRoutes, { prefix: "/ai" });

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    reply.status(error.statusCode ?? 500).send({
      error: error.name,
      message: error.message
    });
  });

  return app;
}

const isDirectRun = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;

if (isDirectRun) {
  const app = await buildApp();
  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
}
