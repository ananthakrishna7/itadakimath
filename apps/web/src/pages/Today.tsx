import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import type { CookResult, FoodItem, Suggestion, Today } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { Reasons } from "../components/Reasons.js";
import { Meter, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

export function TodayPage() {
  const { t, money, name, expiry, num, errorText, locale } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const today = useQuery({ queryKey: ["today"], queryFn: () => get<Today>("/today") });
  const foods = useQuery({ queryKey: ["food-items"], queryFn: () => get<{ items: FoodItem[] }>("/food-items") });

  const act = useMutation({
    mutationFn: async (s: Suggestion) => {
      const slot = today.data?.suggestions?.slot ?? "dinner";
      const mealType = slot === "snack" ? "snack" : slot;
      if (s.kind === "recipe") {
        const r = await api<CookResult>("POST", "/cook-sessions", { recipeId: s.id, servings: 1, eatServings: 1, mealType, clientId: crypto.randomUUID() });
        return r.shortfalls.length
          ? t("recipes.shortfall", { kcal: r.perServing.caloriesKcal, items: r.shortfalls.map((x) => `${name(x.name)} ${Math.round(x.grams)} g`).join(", ") })
          : t("recipes.cooked", { kcal: r.perServing.caloriesKcal });
      }
      await api("POST", "/journal", { clientId: crypto.randomUUID(), mealType, placeType: "konbini", costAmount: s.costToBuy, item: { kind: "food_item", foodItemId: s.id } });
      return t("journal.saved");
    },
    onSuccess: (msg) => {
      toast(msg);
      void qc.invalidateQueries();
    },
    onError: (e) => toast(errorText(e)),
  });

  if (today.isPending) return <p className="page muted">{t("common.loading")}</p>;
  if (today.isError) return <p className="page error-note">{errorText(today.error)}</p>;
  const d = today.data;
  const top = d.suggestions?.suggestions[0];
  const others = d.suggestions?.suggestions.slice(1) ?? [];

  return (
    <div className="page">
      <header className="page-head">
        <h1>{new Date(`${d.date}T00:00:00`).toLocaleDateString(locale === "ja" ? "ja-JP" : "en-GB", { month: "long", day: "numeric", weekday: "long" })}</h1>
        <Link className="btn btn-quiet" to="/receipts/new">{t("today.addReceipt")}</Link>
      </header>

      <section className="tray" aria-label={t("nav.today")}>
        <div className="box box-main">
          <h2 className="box-title">{t("today.nextMeal", { slot: t(`slot.${d.suggestions?.slot ?? "dinner"}`) })}</h2>
          {top ? (
            <>
              <p className="main-dish">{name(top.title)}</p>
              <p className="main-meta tabular">
                <span className="pill">{t("common.kcal", { n: top.perServing.caloriesKcal })}</span>
                <span className="pill">{t("reason.high_protein", { g: top.perServing.proteinG })}</span>
              </p>
              <Reasons s={top} />
              {top.missing.length ? (
                <p className="muted small">+ {top.missing.map((m) => `${name(m.name)} ${m.grams} g`).join(", ")}</p>
              ) : null}
              <div className="actions">
                <button className="btn btn-primary" disabled={act.isPending} onClick={() => act.mutate(top)}>
                  {top.kind === "recipe" ? t("today.cook") : t("today.logIt")}
                </button>
                {top.kind === "recipe" ? <Link className="btn btn-quiet" to={`/recipes/${top.id}`}>{t("recipes.steps")}</Link> : null}
              </div>
              <p className="muted small">{t("today.mealFrame", { kcal: d.suggestions!.mealCalories })}</p>
              {d.suggestions!.perMealBudget !== null ? <p className="muted small">{t("today.mealBudget", { amount: money(d.suggestions!.perMealBudget) })}</p> : null}
            </>
          ) : (
            <p className="muted">{t("today.noIdeas")}</p>
          )}
        </div>

        <div className="box box-numbers">
          <h2 className="box-title">{t("today.eaten")}</h2>
          {d.targets ? (
            <>
              <Meter label={t("targets.calories")} value={d.eaten.caloriesKcal} target={d.targets.caloriesKcal} unit="kcal" />
              <Meter label={t("targets.protein")} value={d.eaten.proteinG} target={d.targets.proteinG} unit="g" over="good" />
              <Meter label={t("targets.salt")} value={d.eaten.saltEquivG} target={d.targets.saltEquivG} unit="g" />
            </>
          ) : (
            <p className="muted">{t("today.setupTargets")}</p>
          )}
        </div>

        <div className="box box-budget">
          <h2 className="box-title">{t("today.leftToday")}</h2>
          {d.budget.dailyAllowance !== null ? (
            <>
              <p className="big-number tabular">{money(d.budget.dailyAllowance)}</p>
              <p className="muted small">{t("today.leftMonth", { amount: money(d.budget.remaining ?? 0) })}</p>
            </>
          ) : (
            <Link to="/budget" className="link">{t("today.setBudget")}</Link>
          )}
        </div>

        <div className="box box-soon">
          <h2 className="box-title">{t("today.useSoon")}</h2>
          {d.expiringSoon.length ? (
            <ul className="soon-list">
              {d.expiringSoon.map((i) => (
                <li key={i.id}>
                  <span>{name(i.name, i.displayName)}</span>
                  <span className={`chip ${i.daysToExpiry !== null && i.daysToExpiry <= 1 ? "chip-hot" : "chip-warm"}`}>{expiry(i.daysToExpiry)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">{t("today.useSoonEmpty")}</p>
          )}
        </div>

        <div className="box box-quick">
          <h2 className="box-title">{t("today.quickLog")}</h2>
          <div className="quick-grid">
            {foods.data?.items.slice(0, 6).map((f) => (
              <button
                key={f.id}
                className="quick-item"
                disabled={act.isPending}
                onClick={() =>
                  act.mutate({ kind: "food_item", id: f.id, title: f.name, score: 0, costToBuy: f.typicalPrice ?? 0, perServing: f.perServing, pantryCoverage: 0, usesExpiring: [], missing: [], reasons: [] })
                }
              >
                <span>{name(f.name)}</span>
                <span className="muted small tabular">{num(f.perServing.caloriesKcal)} kcal</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {others.length ? (
        <section className="others">
          <h2>{t("today.otherIdeas")}</h2>
          <ul className="idea-list">
            {others.map((s) => (
              <li key={s.id} className="idea">
                <div>
                  <p className="idea-title">{name(s.title)}</p>
                  <Reasons s={s} />
                </div>
                <button className="btn btn-quiet" disabled={act.isPending} onClick={() => act.mutate(s)}>
                  {s.kind === "recipe" ? t("today.cook") : t("today.logIt")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
