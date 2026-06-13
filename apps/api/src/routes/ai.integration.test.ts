import Fastify from "fastify";
import { describe, expect, it } from "vitest";

import { cachePlugin } from "../plugins/cache.js";
import { aiRoutes } from "./ai.js";

async function buildTestApp() {
  const app = Fastify({ logger: false });
  await app.register(cachePlugin);
  await app.register(aiRoutes, { prefix: "/ai" });
  await app.ready();
  return app;
}

describe("POST /ai/meal-plan-preview", () => {
  it("generates and then caches a meal plan preview", async () => {
    const app = await buildTestApp();

    try {
      const payload = {
        goal: "balanced meals with dessert energy",
        dietaryStyle: "flexible high-fiber",
        pantryItems: ["oats", "lemons"],
        budget: 75
      };

      const firstResponse = await app.inject({
        method: "POST",
        url: "/ai/meal-plan-preview",
        payload
      });

      expect(firstResponse.statusCode).toBe(200);
      expect(firstResponse.json()).toMatchObject({
        source: "generated",
        plan: {
          title: "flexible high-fiber pilot plan"
        }
      });

      const secondResponse = await app.inject({
        method: "POST",
        url: "/ai/meal-plan-preview",
        payload
      });

      expect(secondResponse.statusCode).toBe(200);
      expect(secondResponse.json()).toMatchObject({
        source: "cache",
        plan: {
          title: "flexible high-fiber pilot plan"
        }
      });
    } finally {
      await app.close();
    }
  });

  it("rejects invalid preview requests", async () => {
    const app = await buildTestApp();

    try {
      const response = await app.inject({
        method: "POST",
        url: "/ai/meal-plan-preview",
        payload: { goal: "x", pantryItems: [] }
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: "InvalidMealPlanRequest" });
    } finally {
      await app.close();
    }
  });
});
