import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { FoodItem, InventoryItem, JournalEntry } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { ErrorNote, Field, Rating, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

const MEALS = ["breakfast", "lunch", "dinner", "snack", "drink"] as const;
const PLACES = ["home", "konbini", "restaurant", "work", "other"] as const;
type Kind = "food_item" | "inventory" | "manual";

function defaultMeal(): (typeof MEALS)[number] {
  const h = new Date().getHours();
  return h < 10 ? "breakfast" : h < 15 ? "lunch" : h < 21 ? "dinner" : "snack";
}

export function JournalPage() {
  const { t, name, num, money, errorText } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const journal = useQuery({ queryKey: ["journal"], queryFn: () => get<{ date: string; items: JournalEntry[] }>("/journal") });
  const foods = useQuery({ queryKey: ["food-items"], queryFn: () => get<{ items: FoodItem[] }>("/food-items") });
  const inv = useQuery({ queryKey: ["inventory"], queryFn: () => get<{ items: InventoryItem[] }>("/inventory") });
  const [kind, setKind] = useState<Kind>("food_item");
  const [error, setError] = useState<string | null>(null);

  const satiety = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) => api("PUT", `/journal/${id}/satiety`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["journal"] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api("DELETE", `/journal/${id}`),
    onSuccess: () => qc.invalidateQueries(),
  });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    const item =
      kind === "food_item"
        ? { kind, foodItemId: f.get("foodItemId") }
        : kind === "inventory"
          ? { kind, inventoryItemId: f.get("inventoryItemId"), grams: Number(f.get("grams")) }
          : { kind, description: f.get("description"), caloriesKcal: Number(f.get("caloriesKcal")), proteinG: Number(f.get("proteinG") || 0) };
    const cost = f.get("costAmount");
    try {
      await api("POST", "/journal", {
        clientId: crypto.randomUUID(),
        mealType: f.get("mealType"),
        placeType: f.get("placeType"),
        ...(cost ? { costAmount: Number(cost) } : {}),
        item,
      });
      toast(t("journal.saved"));
      e.currentTarget?.reset();
      void qc.invalidateQueries();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const entries = journal.data?.items ?? [];
  return (
    <div className="page">
      <header className="page-head">
        <h1>{t("journal.title")}</h1>
      </header>

      <form className="panel stack" onSubmit={submit}>
        <h2>{t("journal.add")}</h2>
        <div className="segmented" role="radiogroup" aria-label={t("journal.food")}>
          {(["food_item", "inventory", "manual"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? "is-active" : ""} onClick={() => setKind(k)}>
              {t(`journal.kind.${k}`)}
            </button>
          ))}
        </div>
        <div className="row-2">
          <Field label={t("journal.meal")}>
            <select name="mealType" defaultValue={defaultMeal()}>
              {MEALS.map((m) => (
                <option key={m} value={m}>{t(`journal.mealType.${m}`)}</option>
              ))}
            </select>
          </Field>
          <Field label={t("journal.place")}>
            <select name="placeType" defaultValue={kind === "food_item" ? "konbini" : "home"} key={kind}>
              {PLACES.map((p) => (
                <option key={p} value={p}>{t(`journal.place.${p}`)}</option>
              ))}
            </select>
          </Field>
        </div>
        {kind === "food_item" ? (
          <Field label={t("journal.food")}>
            <select name="foodItemId" required>
              {foods.data?.items.map((f) => (
                <option key={f.id} value={f.id}>
                  {name(f.name)} ({num(f.perServing.caloriesKcal)} kcal{f.typicalPrice ? `, ${money(f.typicalPrice)}` : ""})
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {kind === "inventory" ? (
          <div className="row-2">
            <Field label={t("journal.pantryItem")}>
              <select name="inventoryItemId" required>
                {inv.data?.items.filter((i) => i.ingredientId).map((i) => (
                  <option key={i.id} value={i.id}>
                    {name(i.name, i.displayName)} ({num(i.quantityG)} g)
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("journal.grams")}>
              <input name="grams" type="number" min={1} defaultValue={100} required />
            </Field>
          </div>
        ) : null}
        {kind === "manual" ? (
          <>
            <Field label={t("journal.description")}>
              <input name="description" required maxLength={200} />
            </Field>
            <div className="row-2">
              <Field label={t("journal.kcal")}>
                <input name="caloriesKcal" type="number" min={0} required />
              </Field>
              <Field label={t("journal.protein")}>
                <input name="proteinG" type="number" min={0} step={0.1} />
              </Field>
            </div>
          </>
        ) : null}
        <Field label={t("journal.cost")}>
          <input name="costAmount" type="number" min={0} inputMode="numeric" />
        </Field>
        <ErrorNote text={error} />
        <button className="btn btn-primary">{t("journal.save")}</button>
      </form>

      {entries.length === 0 ? <p className="empty">{t("journal.empty")}</p> : null}
      <ul className="entries">
        {entries.map((e) => (
          <li key={e.id} className="entry">
            <div className="entry-head">
              <span className="entry-meal">{t(`journal.mealType.${e.mealType as "lunch"}`)}</span>
              <span className="muted small tabular">{new Date(e.eatenAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              <span className="tabular entry-kcal">{t("common.kcal", { n: num(e.totals.caloriesKcal) })}</span>
            </div>
            {e.items.map((i) => (
              <p key={i.id} className="entry-item">
                {i.description}
                <span className="muted small">
                  {" "}
                  {t("reason.high_protein", { g: num(i.proteinG, 1) })}
                  {i.confidence < 0.8 ? `, ${t("journal.estimate")}` : ""}
                </span>
              </p>
            ))}
            <div className="entry-satiety">
              {(["hungerBefore", "fullnessAfter", "energyScore"] as const).map((k) => (
                <Rating
                  key={k}
                  label={t(`journal.satiety.${k}`)}
                  value={e.satiety?.[k] ?? null}
                  onChange={(v) => satiety.mutate({ id: e.id, body: { ...(e.satiety ?? {}), [k]: v } })}
                />
              ))}
            </div>
            <button className="link small" onClick={() => remove.mutate(e.id)}>{t("journal.delete")}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
