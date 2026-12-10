import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodType } from "zod";
import { HttpProblem } from "./problem.js";

/** zValidator that throws a problem-details 400 instead of returning zod's raw error. */
export const validate = <T extends ZodType, Target extends keyof ValidationTargets>(target: Target, schema: T) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      throw new HttpProblem(
        400,
        "validation_failed",
        "Request validation failed",
        undefined,
        result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      );
    }
  });
