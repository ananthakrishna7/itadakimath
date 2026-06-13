import type { FastifyPluginAsync } from "fastify";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => ({
    service: "nutripilot-api",
    status: "ok"
  }));

  app.get("/ready", async () => {
    await app.mongo.command({ ping: 1 });
    await app.cache.set("health:ready", { checkedAt: new Date().toISOString() }, 10);

    return {
      service: "nutripilot-api",
      status: "ready"
    };
  });
};
