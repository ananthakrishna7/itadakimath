import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { InventoryItem } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { IngredientPicker } from "../components/IngredientPicker.js";
import { ErrorNote, Field, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

const LOCATIONS = ["fridge", "freezer", "pantry", "other"] as const;

export function PantryPage() {
  const { t, name, expiry, num, errorText } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const inv = useQuery({ queryKey: ["inventory"], queryFn: () => get<{ items: InventoryItem[] }>("/inventory") });
  const [adding, setAdding] = useState(false);
  const [ingredientId, setIngredientId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries();
  const event = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) => api("POST", `/inventory/${id}/events`, body),
    onSuccess: refresh,
    onError: (e) => toast(errorText(e)),
  });

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    try {
      const item = await api<InventoryItem>("POST", "/inventory", {
        ...(ingredientId ? { ingredientId } : { displayName: String(f.get("displayName") || "") }),
        quantityG: Number(f.get("quantityG")),
        ...(f.get("storageLocation") ? { storageLocation: f.get("storageLocation") } : {}),
        ...(f.get("expiresOn") ? { expiresOn: f.get("expiresOn") } : {}),
      });
      toast(t("pantry.added", { name: name(item.name, item.displayName) }));
      setAdding(false);
      setIngredientId(null);
      void refresh();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const items = inv.data?.items ?? [];
  return (
    <div className="page">
      <header className="page-head">
        <h1>{t("pantry.title")}</h1>
        <button className="btn btn-quiet" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>
          {t("pantry.add")}
        </button>
      </header>

      {adding ? (
        <form className="panel stack" onSubmit={add}>
          <Field label={t("pantry.ingredient")}>
            <IngredientPicker value={ingredientId} onChange={setIngredientId} />
          </Field>
          <div className="row-3">
            <Field label={t("pantry.grams")}>
              <input name="quantityG" type="number" min={1} step={1} required defaultValue={200} />
            </Field>
            <Field label={t("pantry.storage")}>
              <select name="storageLocation" defaultValue="">
                <option value="">—</option>
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>{t(`storage.${l}`)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("pantry.expiresOn")} hint={t("pantry.expiresHint")}>
              <input name="expiresOn" type="date" />
            </Field>
          </div>
          <ErrorNote text={error} />
          <div className="actions">
            <button className="btn btn-primary" disabled={!ingredientId}>{t("pantry.add")}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setAdding(false)}>{t("common.cancel")}</button>
          </div>
        </form>
      ) : null}

      {inv.isPending ? <p className="muted">{t("common.loading")}</p> : null}
      {!inv.isPending && items.length === 0 ? <p className="empty">{t("pantry.empty")}</p> : null}

      {LOCATIONS.map((loc) => {
        const group = items.filter((i) => i.storageLocation === loc);
        if (!group.length) return null;
        return (
          <section key={loc} className="group">
            <h2>{t(`storage.${loc}`)}</h2>
            <ul className="list">
              {group.map((i) => (
                <li key={i.id} className="list-row">
                  <div className="list-main">
                    <span className="list-title">{name(i.name, i.displayName)}</span>
                    {i.name && name(i.name) !== i.displayName ? <span className="muted small">{i.displayName}</span> : null}
                  </div>
                  <span className="tabular">{num(i.quantityG)} g</span>
                  <span className={`chip ${i.status === "expired" || (i.daysToExpiry ?? 99) <= 1 ? "chip-hot" : (i.daysToExpiry ?? 99) <= 3 ? "chip-warm" : "chip-calm"}`}>{expiry(i.daysToExpiry)}</span>
                  <div className="row-actions">
                    <button
                      className="btn btn-small"
                      onClick={() => {
                        const v = window.prompt(t("pantry.useAmount"), String(Math.min(100, Math.round(i.quantityG))));
                        if (v && Number(v) > 0) event.mutate({ id: i.id, body: { type: "consume", quantityG: Number(v) } });
                      }}
                    >
                      {t("pantry.use")}
                    </button>
                    <button
                      className="btn btn-small btn-danger"
                      onClick={() => window.confirm(t("pantry.discardConfirm", { name: name(i.name, i.displayName) })) && event.mutate({ id: i.id, body: { type: "discard" } })}
                    >
                      {t("pantry.discard")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
