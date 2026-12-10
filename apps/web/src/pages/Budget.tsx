import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { BudgetStatus } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { Field, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

interface Expense { id: string; category: string; vendorName: string | null; amount: number; spentAt: string; source: string }
const CATEGORIES = ["grocery", "convenience", "eating_out", "delivery", "other"] as const;

export function BudgetPage() {
  const { t, money, locale, errorText } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const month = new Date().toLocaleDateString("en-CA").slice(0, 7);
  const status = useQuery({ queryKey: ["budget", month], queryFn: () => get<BudgetStatus>(`/budgets/${month}/status`) });
  const expenses = useQuery({ queryKey: ["expenses", month], queryFn: () => get<{ items: Expense[] }>(`/expenses?month=${month}`) });
  const [amount, setAmount] = useState<string>("");
  const save = useMutation({
    mutationFn: (totalAmount: number) => api<BudgetStatus>("PUT", `/budgets/${month}`, { totalAmount }),
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => toast(errorText(e)),
  });

  const s = status.data;
  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-GB", { year: "numeric", month: "long" });
  const maxCat = Math.max(1, ...Object.values(s?.byCategory ?? {}));

  return (
    <div className="page">
      <header className="page-head">
        <h1>{t("budget.title")}</h1>
      </header>

      <form className="panel row-form" onSubmit={(e: FormEvent) => (e.preventDefault(), Number(amount) > 0 && save.mutate(Number(amount)))}>
        <Field label={t("budget.monthly", { month: monthLabel })}>
          <input type="number" min={1} inputMode="numeric" value={amount} placeholder={s?.totalAmount ? String(s.totalAmount) : "40000"} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <button className="btn btn-primary">{t("budget.save")}</button>
      </form>

      {s ? (
        <section className="budget-summary">
          <div>
            <p className="muted small">{t("budget.spent")}</p>
            <p className="big-number tabular">{money(s.spent)}</p>
          </div>
          <div>
            <p className="muted small">{t("budget.remaining")}</p>
            <p className={`big-number tabular ${s.remaining !== null && s.remaining < 0 ? "is-over-text" : ""}`}>{s.remaining !== null ? money(s.remaining) : "—"}</p>
          </div>
          <p className="budget-daily">{s.dailyAllowance !== null ? t("budget.daily", { amount: money(s.dailyAllowance) }) : t("budget.none")}</p>
        </section>
      ) : null}

      {s && Object.keys(s.byCategory).length ? (
        <section>
          <h2>{t("budget.byCategory")}</h2>
          <ul className="bars">
            {CATEGORIES.filter((c) => s.byCategory[c]).map((c) => (
              <li key={c}>
                <span>{t(`budget.category.${c}`)}</span>
                <span className="bar" style={{ width: `${(s.byCategory[c]! / maxCat) * 100}%` }} />
                <span className="tabular">{money(s.byCategory[c]!)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2>{t("budget.expenses")}</h2>
        {expenses.data?.items.length ? (
          <ul className="list">
            {expenses.data.items.map((x) => (
              <li key={x.id} className="list-row">
                <span className="list-main">{x.vendorName ?? t(`budget.category.${x.category as "other"}`)}</span>
                <span className="muted small">{t(`budget.category.${x.category as "other"}`)}</span>
                <span className="muted small tabular">{new Date(x.spentAt).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-GB")}</span>
                <span className="tabular">{money(x.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{t("budget.noExpenses")}</p>
        )}
      </section>
    </div>
  );
}
