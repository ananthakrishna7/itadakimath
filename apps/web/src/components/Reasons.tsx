import type { Suggestion } from "@itadakimath/contracts";
import { useI18n } from "../i18n.js";

export function Reasons({ s }: { s: Suggestion }) {
  const { t, money, expiry, locale } = useI18n();
  return (
    <ul className="reasons">
      {s.reasons.map((r, i) => {
        const p = r.params ?? {};
        let text: string;
        switch (r.code) {
          case "uses_expiring":
            text = t("reason.uses_expiring", { name: String(p[locale] ?? p.en), when: expiry(Number(p.days)) });
            break;
          case "cost_to_buy":
            text = Number(p.amount) === 0 ? t("reason.nothing_to_buy") : t("reason.cost_to_buy", { amount: money(Number(p.amount)) });
            break;
          default:
            text = t(`reason.${r.code}`, p as Record<string, string | number>);
        }
        return (
          <li key={i} className={`reason reason-${r.code}`}>
            {text}
          </li>
        );
      })}
    </ul>
  );
}
