import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../api.js";
import { ErrorNote, Field } from "../components/ui.js";
import { useI18n } from "../i18n.js";

export function AuthPage({ onLocale }: { onLocale: (l: "en" | "ja") => void }) {
  const { t, locale, errorText } = useI18n();
  const qc = useQueryClient();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const body =
        mode === "signin"
          ? { email: f.get("email"), password: f.get("password") }
          : { email: f.get("email"), password: f.get("password"), displayName: f.get("displayName") || undefined, locale, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      await api("POST", mode === "signin" ? "/auth/login" : "/auth/register", body);
      await qc.invalidateQueries({ queryKey: ["me"] });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth-panel">
        <div className="auth-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <h1 className="auth-title">いただきマス</h1>
        <p className="auth-en">Itadakimath</p>
        <p className="auth-sub">{t("app.tagline")}</p>
        <form onSubmit={submit} className="stack">
          <Field label={t("auth.email")}>
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label={t("auth.password")} {...(mode === "register" ? { hint: t("auth.passwordHint") } : {})}>
            <input name="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={mode === "register" ? 10 : 1} required />
          </Field>
          {mode === "register" ? (
            <Field label={t("auth.displayName")}>
              <input name="displayName" autoComplete="nickname" />
            </Field>
          ) : null}
          <ErrorNote text={error} />
          <button className="btn btn-primary" disabled={busy}>
            {mode === "signin" ? t("auth.signIn") : t("auth.createAccount")}
          </button>
        </form>
        <button className="link" onClick={() => setMode(mode === "signin" ? "register" : "signin")}>
          {mode === "signin" ? t("auth.noAccount") : t("auth.haveAccount")}
        </button>
        {mode === "register" ? <p className="muted small">{t("auth.firstUserNote")}</p> : null}
        <div className="lang-switch" role="group" aria-label="Language">
          <button className={locale === "en" ? "is-active" : ""} onClick={() => onLocale("en")}>English</button>
          <button className={locale === "ja" ? "is-active" : ""} onClick={() => onLocale("ja")}>日本語</button>
        </div>
      </div>
    </div>
  );
}
