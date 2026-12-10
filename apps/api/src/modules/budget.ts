import { and, desc, eq, gte, lt } from "drizzle-orm";
import { Hono } from "hono";
import { BudgetBody, ExpenseCreateBody, MonthParam } from "@itadakimath/contracts";
import { schema as s } from "@itadakimath/db";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { requireUser } from "../lib/auth.js";
import { problem } from "../lib/problem.js";
import { localDate, monthOf, monthRange } from "../lib/time.js";
import { validate } from "../lib/validate.js";
import { budgetStatus } from "./budget.service.js";

const parseMonth = (m: string) => {
  const r = MonthParam.safeParse(m);
  if (!r.success) throw problem(400, "budget.invalid_month", "Month must be YYYY-MM");
  return r.data;
};

export const budget = new Hono<AppEnv>()
  .use(requireUser)
  .get("/budgets/:month/status", async (c) => {
    const user = c.get("user");
    const today = localDate(user.timezone);
    return c.json(await budgetStatus(c.get("db"), user.id, user.timezone, parseMonth(c.req.param("month")), today));
  })
  .put("/budgets/:month", validate("json", BudgetBody), async (c) => {
    const month = parseMonth(c.req.param("month"));
    const user = c.get("user");
    const db = c.get("db");
    await db
      .insert(s.budgets)
      .values({ id: uuidv7(), userId: user.id, month: `${month}-01`, currency: "JPY", totalAmount: c.req.valid("json").totalAmount })
      .onConflictDoUpdate({ target: [s.budgets.userId, s.budgets.month], set: { totalAmount: c.req.valid("json").totalAmount } });
    return c.json(await budgetStatus(db, user.id, user.timezone, month, localDate(user.timezone)));
  })
  .get("/expenses", async (c) => {
    const user = c.get("user");
    const month = parseMonth(c.req.query("month") ?? monthOf(localDate(user.timezone)));
    const [start, end] = monthRange(month, user.timezone);
    const rows = await c
      .get("db")
      .select()
      .from(s.expenses)
      .where(and(eq(s.expenses.userId, user.id), gte(s.expenses.spentAt, start), lt(s.expenses.spentAt, end)))
      .orderBy(desc(s.expenses.spentAt));
    return c.json({ items: rows });
  })
  .post("/expenses", validate("json", ExpenseCreateBody), async (c) => {
    const body = c.req.valid("json");
    const [row] = await c
      .get("db")
      .insert(s.expenses)
      .values({ id: uuidv7(), userId: c.get("user").id, category: body.category, amount: body.amount, currency: "JPY", vendorName: body.vendorName ?? null, spentAt: body.spentAt ? new Date(body.spentAt) : new Date(), source: "manual" })
      .returning();
    return c.json(row, 201);
  });
