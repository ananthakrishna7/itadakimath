import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { Ingredient } from "@itadakimath/contracts";
import { get } from "../api.js";
import { useI18n } from "../i18n.js";

/** Cross-script ingredient picker: type "nasu", "なす" or "eggplant". */
export function IngredientPicker({ value, onChange, placeholder, compact = false }: { value: string | null; onChange: (id: string | null) => void; placeholder?: string; compact?: boolean }) {
  const { name, t } = useI18n();
  const all = useQuery({ queryKey: ["ingredients"], queryFn: () => get<{ items: Ingredient[] }>("/ingredients"), staleTime: Infinity });
  const [q, setQ] = useState("");
  const search = useQuery({
    queryKey: ["ingredient-search", q],
    queryFn: () => get<{ ingredients: Ingredient[] }>(`/foods/search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length > 0,
  });
  const options = useMemo(() => {
    const base = q.trim() ? (search.data?.ingredients ?? []) : (all.data?.items ?? []);
    const current = all.data?.items.find((i) => i.id === value);
    return current && !base.some((b) => b.id === current.id) ? [current, ...base] : base;
  }, [q, search.data, all.data, value]);

  return (
    <div className={compact ? "picker picker-compact" : "picker"}>
      {compact ? null : <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder ?? t("pantry.search")} aria-label={t("pantry.search")} />}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-label={t("pantry.ingredient")}>
        <option value="">{t("receipts.unmatched")}</option>
        {(compact ? [...(all.data?.items ?? [])].sort((a, b) => name(a.name).localeCompare(name(b.name))) : options).map((i) => (
          <option key={i.id} value={i.id}>
            {name(i.name)}
          </option>
        ))}
      </select>
    </div>
  );
}
