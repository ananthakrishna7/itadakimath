import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Me } from "@itadakimath/contracts";
import { api } from "../api.js";
import { useI18n } from "../i18n.js";
import { useSession } from "../session.js";

export function SettingsPage() {
  const { t, locale } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();
  const setLocale = useMutation({
    mutationFn: (l: "en" | "ja") => api<Me>("PATCH", "/me", { locale: l }),
    onSuccess: (m) => qc.setQueryData(["me"], m),
  });
  const signOut = useMutation({
    mutationFn: () => api("POST", "/auth/logout"),
    onSuccess: () => {
      // drop every cached query from this session, then flip the session to signed-out
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      qc.setQueryData(["me"], null);
    },
  });
  return (
    <div className="page narrow">
      <h1>{t("settings.title")}</h1>
      <section className="stack">
        <h2>{t("settings.language")}</h2>
        <div className="lang-switch" role="group" aria-label={t("settings.language")}>
          <button className={locale === "en" ? "is-active" : ""} onClick={() => setLocale.mutate("en")}>English</button>
          <button className={locale === "ja" ? "is-active" : ""} onClick={() => setLocale.mutate("ja")}>日本語</button>
        </div>
      </section>
      <section className="stack">
        <h2>{t("settings.account")}</h2>
        <p>{me?.email}</p>
        <div>
          <button className="btn btn-quiet" onClick={() => signOut.mutate()}>{t("auth.signOut")}</button>
        </div>
      </section>
      <section className="stack">
        <h2>{t("settings.data")}</h2>
        <p className="muted">{t("settings.dataNote")}</p>
      </section>
    </div>
  );
}
