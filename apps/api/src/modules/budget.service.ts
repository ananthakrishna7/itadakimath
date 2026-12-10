import { and, eq, gte, lt, sql } from "drizzle-orm";
import { schema as s, type Db } from "@itadakimath/db";
import type { BudgetStatus } from "@itadakimath/contracts";
import { daysInMonth, monthRange } from "../lib/time.js";

/** Expenses are bucketed by the user's local calendar month. */
export async function budgetStatus(db: Db, userId: string, tz: string, month: string, today: string, currency = "JPY"): Promise<BudgetStatus> {
  const [start, end] = monthRange(month, tz);
  const [budget] = await db.select().from(s.budgets).where(and(eq(s.budgets.userId, userId), eq(s.budgets.month, `${month}-01`)));
  const rows = await db
    .select({ category: s.expenses.category, total: sql<string>`sum(${s.expenses.amount})` })
    .from(s.expenses)
    .where(and(eq(s.expenses.userId, userId), gte(s.expenses.spentAt, start), lt(s.expenses.spentAt, end)))
    .groupBy(s.expenses.category);
  const byCategory = Object.fromEntries(rows.map((r) => [r.category, Number(r.total)]));
  const spent = Object.values(byCategory).reduce((a, b) => a + b, 0);
  const dim = daysInMonth(month);
  const daysLeft = today.startsWith(month) ? dim - Number(today.slice(8, 10)) + 1 : today < `${month}-01` ? dim : 0;
  const remaining = budget ? budget.totalAmount - spent : null;
  return {
    month,
    currency: budget?.currency ?? currency,
    totalAmount: budget?.totalAmount ?? null,
    spent,
    remaining,
    daysLeft,
    dailyAllowance: remaining !== null && daysLeft > 0 ? Math.max(0, Math.floor(remaining / daysLeft)) : null,
    byCategory,
  };
}
