import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../api.js";
import { ErrorNote, Field } from "../components/ui.js";
import { useI18n } from "../i18n.js";

const ACTIVITY = ["sedentary", "light", "moderate", "active", "very_active"] as const;
const GOALS = ["maintain", "lose", "gain", "muscle", "wellness"] as const;
const SEX = ["female", "male", "unspecified"] as const;

export function OnboardingPage() {
  const { t, errorText } = useI18n();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api("PUT", "/profile", {
        birthDate: f.get("birthDate"),
        sexForCalc: f.get("sexForCalc"),
        heightCm: Number(f.get("heightCm")),
        weightKg: Number(f.get("weightKg")),
        activityLevel: f.get("activityLevel"),
        goal: f.get("goal"),
      });
      await qc.invalidateQueries();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow">
      <h1>{t("onboarding.title")}</h1>
      <p className="lede">{t("onboarding.intro")}</p>
      <form onSubmit={submit} className="stack">
        <Field label={t("onboarding.birthDate")}>
          <input type="date" name="birthDate" required defaultValue="1996-04-01" />
        </Field>
        <Field label={t("onboarding.sex")} hint={t("onboarding.sexHint")}>
          <select name="sexForCalc" defaultValue="unspecified">
            {SEX.map((s) => (
              <option key={s} value={s}>{t(`onboarding.sex.${s}`)}</option>
            ))}
          </select>
        </Field>
        <div className="row-2">
          <Field label={t("onboarding.height")}>
            <input type="number" name="heightCm" min={100} max={250} step={0.1} required defaultValue={165} />
          </Field>
          <Field label={t("onboarding.weight")}>
            <input type="number" name="weightKg" min={30} max={300} step={0.1} required defaultValue={58} />
          </Field>
        </div>
        <Field label={t("onboarding.activity")}>
          <select name="activityLevel" defaultValue="light">
            {ACTIVITY.map((a) => (
              <option key={a} value={a}>{t(`onboarding.activity.${a}`)}</option>
            ))}
          </select>
        </Field>
        <Field label={t("onboarding.goal")}>
          <select name="goal" defaultValue="maintain">
            {GOALS.map((g) => (
              <option key={g} value={g}>{t(`onboarding.goal.${g}`)}</option>
            ))}
          </select>
        </Field>
        <ErrorNote text={error} />
        <button className="btn btn-primary" disabled={busy}>{t("onboarding.submit")}</button>
      </form>
    </div>
  );
}
