import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Receipt, ReceiptConfirmResult } from "@itadakimath/contracts";
import { api, get } from "../api.js";
import { IngredientPicker } from "../components/IngredientPicker.js";
import { ErrorNote, Field, useToast } from "../components/ui.js";
import { useI18n } from "../i18n.js";

const SAMPLE = `スーパーみどり 中央店
2026年12月09日(水) 18:32  レジ02
ｷｬﾍﾞﾂ                 ¥198※
国産鶏むね肉           ¥596※
  2コ X 単298
木綿豆腐               ¥88※
もやし                 ¥39※
  値引                -¥10
たまご 10個入          ¥258※
長ねぎ                 ¥128※
にんじん               ¥98※
レジ袋                   ¥5
小計                 ¥1,400
消費税等(8%)           ¥111
合計                 ¥1,511`;

interface ReceiptSummary { id: string; storeName: string | null; purchasedAt: string | null; totalAmount: number | null; status: Receipt["status"] }

export function ReceiptsPage() {
  const { t, money } = useI18n();
  const list = useQuery({ queryKey: ["receipts"], queryFn: () => get<{ items: ReceiptSummary[] }>("/receipts") });
  return (
    <div className="page">
      <header className="page-head">
        <h1>{t("receipts.title")}</h1>
        <Link className="btn btn-primary" to="/receipts/new">{t("receipts.new")}</Link>
      </header>
      <h2>{t("receipts.recent")}</h2>
      {list.data?.items.length ? (
        <ul className="list">
          {list.data.items.map((r) => (
            <li key={r.id} className="list-row">
              <Link to={`/receipts/${r.id}`} className="list-main list-title">{r.storeName ?? "—"}</Link>
              <span className="muted small">{r.purchasedAt ?? ""}</span>
              <span className="tabular">{r.totalAmount !== null ? money(r.totalAmount) : ""}</span>
              <span className={`chip ${r.status === "confirmed" ? "chip-calm" : r.status === "needs_review" ? "chip-warm" : ""}`}>{t(`receipts.status.${r.status}`)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t("receipts.none")}</p>
      )}
    </div>
  );
}

export function NewReceiptPage() {
  const { t, errorText } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const parse = useMutation({
    mutationFn: () => api<Receipt>("POST", "/receipts/parse", { text }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["receipts"] });
      navigate(`/receipts/${r.id}`);
    },
    onError: (e) => setError(errorText(e)),
  });
  return (
    <div className="page narrow">
      <h1>{t("receipts.new")}</h1>
      <p className="lede">{t("receipts.pasteHint")}</p>
      <form className="stack" onSubmit={(e) => (e.preventDefault(), parse.mutate())}>
        <Field label={t("receipts.pasteLabel")}>
          <textarea className="receipt-input" rows={14} value={text} onChange={(e) => setText(e.target.value)} lang="ja" spellCheck={false} required minLength={5} />
        </Field>
        <ErrorNote text={error} />
        <div className="actions">
          <button className="btn btn-primary" disabled={parse.isPending || text.trim().length < 5}>{t("receipts.read")}</button>
          <button type="button" className="btn btn-quiet" onClick={() => setText(SAMPLE)}>{t("receipts.useSample")}</button>
        </div>
      </form>
    </div>
  );
}

export function ReceiptReviewPage() {
  const { id } = useParams();
  const { t, money, name, num, errorText } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["receipt", id], queryFn: () => get<Receipt>(`/receipts/${id}`) });

  const patch = useMutation({
    mutationFn: ({ lineId, body }: { lineId: string; body: unknown }) => api<Receipt>("PATCH", `/receipts/${id}/lines/${lineId}`, body),
    onSuccess: (r) => qc.setQueryData(["receipt", id], r),
    onError: (e) => toast(errorText(e)),
  });
  const confirm = useMutation({
    mutationFn: () => api<ReceiptConfirmResult>("POST", `/receipts/${id}/confirm`, {}),
    onSuccess: (r) => {
      toast(t("receipts.confirmed", { n: r.inventoryItemsCreated, amount: money(r.expense.amount) }) + (r.aliasesLearned ? ` ${t("receipts.learned", { n: r.aliasesLearned })}` : ""));
      void qc.invalidateQueries();
      navigate("/pantry");
    },
    onError: (e) => toast(errorText(e)),
  });
  const discard = useMutation({
    mutationFn: () => api("POST", `/receipts/${id}/discard`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["receipts"] });
      navigate("/receipts");
    },
  });

  if (q.isPending) return <p className="page muted">{t("common.loading")}</p>;
  if (q.isError) return <p className="page error-note">{errorText(q.error)}</p>;
  const r = q.data;
  const editable = r.status === "needs_review";

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{r.storeName ?? t("receipts.reviewTitle")}</h1>
          <p className="muted">{r.purchasedAt}</p>
        </div>
        <span className={`chip ${r.status === "confirmed" ? "chip-calm" : "chip-warm"}`}>{t(`receipts.status.${r.status}`)}</span>
      </header>
      {editable ? <p className="lede">{t("receipts.reviewIntro")}</p> : null}
      {r.warnings.map((w) => (
        <ErrorNote key={w} text={w === "totals_mismatch" ? t("receipts.warning.totals_mismatch") : w === "no_total" ? t("receipts.warning.no_total") : w} />
      ))}

      <div className="receipt-paper">
        <table className="receipt-table">
          <thead>
            <tr>
              <th scope="col">{t("receipts.col.item")}</th>
              <th scope="col">{t("receipts.col.ingredient")}</th>
              <th scope="col">{t("receipts.col.amount")}</th>
              <th scope="col">{t("receipts.col.storage")}</th>
              <th scope="col" className="num">{t("receipts.col.price")}</th>
              <th scope="col">{t("receipts.col.keep")}</th>
            </tr>
          </thead>
          <tbody>
            {r.lines.map((l) => (
              <tr key={l.id} className={!l.addToInventory ? "is-off" : ""}>
                <td>
                  <span lang="ja">{l.parsedName}</span>
                  {l.quantity > 1 ? <span className="muted small"> ×{l.quantity}</span> : null}
                  {l.matchConfidence !== null && l.matchConfidence < 0.8 ? <span className="muted small block">{t("receipts.confidence", { pct: Math.round(l.matchConfidence * 100) })}</span> : null}
                </td>
                <td>
                  {l.category === "non_food" ? (
                    <span className="muted">{t("receipts.notFood")}</span>
                  ) : editable ? (
                    <IngredientPicker compact value={l.ingredient?.id ?? null} onChange={(ingredientId) => patch.mutate({ lineId: l.id, body: { ingredientId } })} />
                  ) : (
                    name(l.ingredient?.name, "—")
                  )}
                </td>
                <td className="nowrap">
                  {l.category !== "non_food" && l.ingredient ? (
                    editable ? (
                      <input
                        className="grams-input"
                        type="number"
                        min={1}
                        defaultValue={l.stockGrams ?? undefined}
                        aria-label={t("receipts.col.amount")}
                        onBlur={(e) => Number(e.target.value) > 0 && Number(e.target.value) !== l.stockGrams && patch.mutate({ lineId: l.id, body: { stockGrams: Number(e.target.value) } })}
                      />
                    ) : (
                      `${num(l.stockGrams ?? 0)} g`
                    )
                  ) : null}
                  {editable && l.ingredient ? <span className="muted small"> g</span> : null}
                </td>
                <td>
                  {l.ingredient && editable ? (
                    <select value={l.storageLocation ?? "fridge"} aria-label={t("receipts.col.storage")} onChange={(e) => patch.mutate({ lineId: l.id, body: { storageLocation: e.target.value } })}>
                      {(["fridge", "freezer", "pantry"] as const).map((s) => (
                        <option key={s} value={s}>{t(`storage.${s}`)}</option>
                      ))}
                    </select>
                  ) : l.storageLocation ? (
                    t(`storage.${l.storageLocation as "fridge"}`)
                  ) : null}
                </td>
                <td className="num tabular">
                  {money(l.lineTotal - l.discount)}
                  {l.discount ? <span className="muted small block">−{money(l.discount)}</span> : null}
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={l.addToInventory}
                    disabled={!editable || !l.ingredient || l.category === "non_food"}
                    aria-label={t("receipts.col.keep")}
                    onChange={(e) => patch.mutate({ lineId: l.id, body: { addToInventory: e.target.checked } })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="receipt-totals tabular">
          <span>{t("receipts.linesTotal", { amount: money(r.linesTotal) })}</span>
          <span>{r.taxMode === "exclusive" && r.taxAmount !== null ? t("receipts.tax.exclusive", { amount: money(r.taxAmount) }) : r.taxMode === "inclusive" ? t("receipts.tax.inclusive") : ""}</span>
          <strong>
            {t("receipts.total")} {r.totalAmount !== null ? money(r.totalAmount) : "—"}
          </strong>
        </div>
      </div>

      {editable ? (
        <div className="actions">
          <button className="btn btn-primary" disabled={confirm.isPending || patch.isPending} onClick={() => confirm.mutate()}>{t("receipts.confirm")}</button>
          <button className="btn btn-quiet" onClick={() => discard.mutate()}>{t("receipts.discard")}</button>
        </div>
      ) : null}
    </div>
  );
}
