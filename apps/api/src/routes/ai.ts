import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

import { createMealPlanPreview } from "../services/nutrition/samplePlanner.js";

const MealPlanRequestSchema = z.object({
  goal: z.string().min(3).max(240),
  dietaryStyle: z.string().min(2).max(80).default("balanced"),
  pantryItems: z.array(z.string().min(1).max(80)).max(30).default([]),
  budget: z.number().positive().max(10000).optional()
});

export const aiRoutes: FastifyPluginAsync = async (app) => {
  app.post("/meal-plan-preview", async (request, reply) => {
    const parsed = MealPlanRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "InvalidMealPlanRequest",
        issues: parsed.error.issues
      });
    }

    const cacheKey = `meal-plan-preview:${JSON.stringify(parsed.data)}`;
    const cached = await app.cache.get(cacheKey);
    if (cached) {
      return { source: "cache", plan: cached };
    }

    const plan = await createMealPlanPreview(parsed.data);
    await app.cache.set(cacheKey, plan, 60 * 15);

    return { source: "generated", plan };
  });
};
