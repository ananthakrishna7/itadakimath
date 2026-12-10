import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { ProfileBody, type Targets } from "@itadakimath/contracts";
import { schema as s, type Db } from "@itadakimath/db";
import { calculateTargets, type GoalType } from "@itadakimath/nutrition-core";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { requireUser } from "../lib/auth.js";
import { problem } from "../lib/problem.js";
import { localDate } from "../lib/time.js";
import { validate } from "../lib/validate.js";

export async function currentTargets(db: Db, userId: string): Promise<Targets | null> {
  const [profile] = await db.select().from(s.userProfiles).where(eq(s.userProfiles.userId, userId));
  if (!profile) return null;
  const [goal] = await db.select().from(s.healthGoals).where(and(eq(s.healthGoals.userId, userId), eq(s.healthGoals.active, true)));
  const t = calculateTargets({
    birthDate: profile.birthDate,
    sexForCalc: profile.sexForCalc as "female" | "male" | "unspecified",
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activityLevel: profile.activityLevel as "sedentary",
    goal: (goal?.goalType ?? "maintain") as GoalType,
  });
  return {
    ageYears: t.ageYears,
    bmi: t.bmi,
    bmiCategory: t.bmiCategory,
    bmrKcal: t.bmrKcal,
    tdeeKcal: t.tdeeKcal,
    caloriesKcal: t.caloriesKcal,
    proteinG: t.proteinG,
    carbsG: t.carbsG,
    fatG: t.fatG,
    fiberG: t.fiberG,
    saltEquivG: t.saltEquivG,
  };
}

export const profile = new Hono<AppEnv>()
  .use(requireUser)
  .get("/profile", async (c) => {
    const db = c.get("db");
    const userId = c.get("user").id;
    const [p] = await db.select().from(s.userProfiles).where(eq(s.userProfiles.userId, userId));
    if (!p) throw problem(404, "profile.not_found", "Profile not set up yet");
    const [goal] = await db.select().from(s.healthGoals).where(and(eq(s.healthGoals.userId, userId), eq(s.healthGoals.active, true)));
    return c.json({ ...p, goal: goal?.goalType ?? "maintain" });
  })
  .put("/profile", validate("json", ProfileBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    let targets;
    try {
      targets = calculateTargets(body);
    } catch (e) {
      throw problem(422, "profile.invalid_for_targets", e instanceof Error ? e.message : "Invalid profile");
    }
    await db.transaction(async (tx) => {
      const values = { birthDate: body.birthDate, sexForCalc: body.sexForCalc, heightCm: body.heightCm, weightKg: body.weightKg, activityLevel: body.activityLevel, householdSize: body.householdSize, updatedAt: new Date() };
      await tx.insert(s.userProfiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: s.userProfiles.userId, set: values });
      await tx.update(s.healthGoals).set({ active: false }).where(and(eq(s.healthGoals.userId, user.id), eq(s.healthGoals.active, true)));
      await tx.insert(s.healthGoals).values({ id: uuidv7(), userId: user.id, goalType: body.goal });
      await tx.insert(s.nutritionTargets).values({
        id: uuidv7(),
        userId: user.id,
        effectiveFrom: localDate(user.timezone),
        caloriesKcal: targets.caloriesKcal,
        proteinG: targets.proteinG,
        carbsG: targets.carbsG,
        fatG: targets.fatG,
        fiberG: targets.fiberG,
        saltEquivG: targets.saltEquivG,
        method: targets.method,
        inputs: body,
      });
      if (user.status === "onboarding") await tx.update(s.users).set({ status: "active" }).where(eq(s.users.id, user.id));
    });
    return c.json({ targets: await currentTargets(db, user.id) });
  })
  .get("/profile/targets", async (c) => {
    const t = await currentTargets(c.get("db"), c.get("user").id);
    if (!t) throw problem(404, "profile.not_found", "Profile not set up yet");
    return c.json(t);
  })
  .get("/profile/targets/history", async (c) => {
    const rows = await c.get("db").select().from(s.nutritionTargets).where(eq(s.nutritionTargets.userId, c.get("user").id)).orderBy(desc(s.nutritionTargets.createdAt)).limit(20);
    return c.json({ items: rows });
  });
