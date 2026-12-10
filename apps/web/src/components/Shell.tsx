import { NavLink, Outlet } from "react-router";
import type { MessageKey } from "@itadakimath/i18n";
import { useI18n } from "../i18n.js";

const NAV: Array<{ to: string; key: MessageKey; icon: string }> = [
  { to: "/", key: "nav.today", icon: "M4 6h16v12H4z M4 10h16 M12 10v8" },
  { to: "/pantry", key: "nav.pantry", icon: "M6 3h12v18H6z M6 11h12 M9 6v2 M9 14v3" },
  { to: "/receipts", key: "nav.receipts", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6" },
  { to: "/journal", key: "nav.journal", icon: "M5 4h11l3 3v13H5z M8 10h8 M8 14h8" },
  { to: "/budget", key: "nav.budget", icon: "M4 7h16v11H4z M4 11h16 M16 15h1" },
  { to: "/recipes", key: "nav.recipes", icon: "M5 19c0-6 4-10 14-14-1 8-5 13-14 14z M5 19l7-7" },
  { to: "/settings", key: "nav.settings", icon: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 3v3 M12 18v3 M3 12h3 M18 12h3" },
];

export function Shell() {
  const { t } = useI18n();
  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <div className="brand">
          <span className="brand-ja">いただきマス</span>
          <span className="brand-en">Itadakimath</span>
        </div>
        <ul>
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.to === "/"} className={({ isActive }) => (isActive ? "is-active" : "")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={n.icon} />
                </svg>
                <span>{t(n.key)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
