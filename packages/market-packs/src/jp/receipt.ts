/**
 * Japanese receipt text parser (market pack "JP" receipt rules, docs/MARKETS.md).
 * Input is OCR output or pasted text; output is structured lines plus totals and warnings.
 */
export interface ParsedReceiptLine {
  position: number;
  rawText: string;
  name: string;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number;
  discount: number;
}

export interface ParsedReceipt {
  storeName: string | null;
  purchasedAt: string | null; // YYYY-MM-DD
  currency: "JPY";
  lines: ParsedReceiptLine[];
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  taxMode: "inclusive" | "exclusive" | "unknown";
  /** sum of (lineTotal - discount) */
  linesTotal: number;
  warnings: Array<"no_items" | "no_total" | "totals_mismatch">;
}

const MONEY_AT_END = /(-|−|▲)?\s*[¥\\]?\s*([0-9][0-9,]*)\s*円?\s*[※*軽外内]*\s*$/;
const QTY_LINE = /^\s*(\d+)\s*(?:点|個|コ|ｺ|本|パック)?\s*[x×＊*]\s*(?:@|単)?\s*([0-9][0-9,]*)/i;
const QTY_INLINE = /\s(\d+)\s*(?:点|個|コ)(?=\s|$)|[x×]\s*(\d+)\s*$|@\s*([0-9][0-9,]*)/;
const DATE = /(20\d{2})\s*[\/年.\-]\s*(\d{1,2})\s*[\/月.\-]\s*(\d{1,2})/;
const DISCOUNT = /(値引|割引|ﾈﾋﾞｷ|ネビキ|クーポン|引き?$)/;
const SKIP =
  /(小計|合計|消費税|外税|内税|税率|対象|税額|お預|預り|お釣|釣銭|現金|クレジット|電子マネー|ポイント|点数|買上|領収|登録番号|TEL|電話|レジ(?!袋)|責任者|担当|No\.|取引|カード)/i;

const toNumber = (s: string) => Number(s.replace(/,/g, ""));

export function parseJapaneseReceipt(text: string): ParsedReceipt {
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.normalize("NFKC").replace(/　/g, " ").trimEnd())
    .filter((l) => l.trim().length > 0);

  let storeName: string | null = null;
  let purchasedAt: string | null = null;
  let subtotal: number | null = null;
  let tax: number | null = null;
  let total: number | null = null;
  let inclusiveHint = false;
  const lines: ParsedReceiptLine[] = [];

  let afterTotal = false;
  /** an item name printed on its own line, waiting for the quantity/price line below it */
  let pendingName: { name: string; raw: string } | null = null;

  for (const raw of rawLines) {
    const line = raw.trim();
    const date = line.match(DATE);
    if (date && !purchasedAt) {
      purchasedAt = `${date[1]}-${date[2]!.padStart(2, "0")}-${date[3]!.padStart(2, "0")}`;
      continue;
    }

    const money = line.match(MONEY_AT_END);
    const amount = money ? toNumber(money[2]!) : null;
    const negative = Boolean(money?.[1]);
    const label = money ? line.slice(0, money.index).trim() : line;

    if (/内税|税込|\(内/.test(line)) inclusiveHint = true;

    if (/合計/.test(label) && amount !== null) { total = amount; afterTotal = true; continue; }
    if (/小計/.test(label) && amount !== null) { subtotal = amount; continue; }
    if (/(消費税|外税|内税|税額)/.test(label) && amount !== null) {
      if (!/対象/.test(label)) tax = (tax ?? 0) + amount;
      continue;
    }
    // payment, change and point lines after the total are never items or discounts
    if (afterTotal) continue;
    if (SKIP.test(label)) continue;

    const qty = line.match(QTY_LINE);
    if (qty && !/[^\d\s点個コｺ本パックx×＊*@単¥\\,円]/i.test(line.replace(MONEY_AT_END, ""))) {
      const quantity = Number(qty[1]);
      const unitPrice = toNumber(qty[2]!);
      const trailing = amount !== null && amount !== unitPrice ? amount : null;
      if (pendingName) {
        lines.push({ position: lines.length + 1, rawText: `${pendingName.raw} / ${line}`, name: pendingName.name, quantity, unitPrice, lineTotal: trailing ?? quantity * unitPrice, discount: 0 });
        pendingName = null;
        continue;
      }
      if (lines.length > 0) {
        const prev = lines[lines.length - 1]!;
        prev.quantity = quantity;
        prev.unitPrice = unitPrice;
        // the trailing number is the line total only when it differs from the unit price
        if (trailing !== null) prev.lineTotal = trailing;
        continue;
      }
    }

    if (amount !== null && lines.length > 0 && (DISCOUNT.test(label) || negative)) {
      lines[lines.length - 1]!.discount += amount;
      continue;
    }

    if (amount === null || label.length === 0) {
      if (amount === null && label.length > 0) {
        if (!storeName && lines.length === 0) storeName = line;
        else pendingName = { name: label, raw: raw.trim() };
      }
      continue;
    }
    pendingName = null;

    let name = label;
    let quantity = 1;
    let unitPrice: number | null = null;
    const inline = name.match(QTY_INLINE);
    if (inline) {
      if (inline[1] || inline[2]) quantity = Number(inline[1] ?? inline[2]);
      if (inline[3]) unitPrice = toNumber(inline[3]);
      name = name.replace(/\s\d+\s*(?:点|個|コ)(?=\s|$).*$|[x×]\s*\d+\s*$|@\s*[0-9][0-9,]*.*$/, "").trim();
    }
    if (unitPrice === null && quantity > 1) unitPrice = Math.round(amount / quantity);
    lines.push({ position: lines.length + 1, rawText: raw.trim(), name, quantity, unitPrice: unitPrice ?? amount, lineTotal: amount, discount: 0 });
  }

  const linesTotal = lines.reduce((s, l) => s + l.lineTotal - l.discount, 0);
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;
  let taxMode: ParsedReceipt["taxMode"] = "unknown";
  const warnings: ParsedReceipt["warnings"] = [];

  if (total !== null) {
    if (tax !== null && !inclusiveHint && near(linesTotal + tax, total)) taxMode = "exclusive";
    else if (near(linesTotal, total)) taxMode = "inclusive";
    else warnings.push("totals_mismatch");
  } else {
    warnings.push("no_total");
  }
  if (lines.length === 0) warnings.push("no_items");

  return { storeName, purchasedAt, currency: "JPY", lines, subtotal, tax, total, taxMode, linesTotal, warnings };
}
