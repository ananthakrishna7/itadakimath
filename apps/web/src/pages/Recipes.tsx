import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import type { CookResult, Recipe } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { Field, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

export function RecipesPage() {
  const { t, name, num } = useI18n();
  const q = useQuery({ queryKey: ["recipes"], queryFn: () => get<{ items: Recipe[] }>("/recipes") });
  return (
    <div className="page">
      <header className="page-head">
        <h1>{t("recipes.title")}</h1>
      </header>
      <ul className="list">
        {q.data?.items.map((r) => (
          <li key={r.id} className="list-row">
            <Link to={`/recipes/${r.id}`} className="list-main list-title">{name(r.title)}</Link>
            {r.cookMinutes ? <span className="muted small">{t("recipes.minutes", { n: r.cookMinutes })}</span> : null}
            <span className="tabular">{num(r.perServing.caloriesKcal)} kcal</span>
            <span className="tabular muted">{t("reason.high_protein", { g: num(r.perServing.proteinG, 1) })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RecipePage() {
  const { id } = useParams();
  const { t, name, num, locale, errorText } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["recipe", id], queryFn: () => get<Recipe>(`/recipes/${id}`) });
  const [servings, setServings] = useState(1);
  const [eat, setEat] = useState(1);
  const cook = useMutation({
    mutationFn: () => api<CookResult>("POST", "/cook-sessions", { recipeId: id, servings, eatServings: Math.min(eat, servings), mealType: new Date().getHours() < 15 ? "lunch" : "dinner", clientId: crypto.randomUUID() }),
    onSuccess: (r) => {
      toast(
        r.shortfalls.length
          ? t("recipes.shortfall", { kcal: r.perServing.caloriesKcal, items: r.shortfalls.map((x) => `${name(x.name)} ${num(x.grams)} g`).join(", ") })
          : t("recipes.cooked", { kcal: Math.round(r.perServing.caloriesKcal * Math.min(eat, servings)) }),
      );
      void qc.invalidateQueries();
    },
    onError: (e) => toast(errorText(e)),
  });
  if (!q.data) return <p className="page muted">{t("common.loading")}</p>;
  const r = q.data;
  return (
    <div className="page narrow">
      <h1>{name(r.title)}</h1>
      <p className="main-meta tabular">
        <span className="pill">{t("recipes.perServing")}</span>
        <span className="pill">{num(r.perServing.caloriesKcal)} kcal</span>
        <span className="pill">{t("reason.high_protein", { g: num(r.perServing.proteinG, 1) })}</span>
        {r.cookMinutes ? <span className="pill">{t("recipes.minutes", { n: r.cookMinutes })}</span> : null}
      </p>
      <h2>{t("recipes.ingredients")}</h2>
      <ul className="list compact">
        {r.ingredients.map((i) => (
          <li key={i.ingredientId} className="list-row">
            <span className="list-main">
              {name(i.name)}
              {i.optional ? <span className="muted small"> ({t("recipes.optional")})</span> : null}
            </span>
            <span className="tabular">{num((i.grams * servings) / r.servings)} g</span>
          </li>
        ))}
      </ul>
      <h2>{t("recipes.steps")}</h2>
      <ol className="steps">
        {r.steps[locale].map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="panel row-form">
        <Field label={t("recipes.servings")}>
          <input type="number" min={1} max={12} value={servings} onChange={(e) => setServings(Math.max(1, Number(e.target.value)))} />
        </Field>
        <Field label={t("recipes.eatNow")}>
          <input type="number" min={0} max={servings} value={eat} onChange={(e) => setEat(Math.max(0, Number(e.target.value)))} />
        </Field>
        <button className="btn btn-primary" disabled={cook.isPending} onClick={() => cook.mutate()}>{t("recipes.cook")}</button>
      </div>
    </div>
  );
}
