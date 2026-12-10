import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function ErrorNote({ text }: { text: string | null }) {
  return text ? (
    <p className="error-note" role="alert">
      {text}
    </p>
  ) : null;
}

export function Meter({ value, target, label, unit, over = "warn" }: { value: number; target: number; label: string; unit: string; over?: "warn" | "good" }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const exceeded = value > target;
  return (
    <div className="meter">
      <div className="meter-row">
        <span>{label}</span>
        <span className="tabular">
          <strong>{Math.round(value * 10) / 10}</strong> / {target} {unit}
        </span>
      </div>
      <div className="meter-track" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={target} aria-label={label}>
        <div className={`meter-fill ${exceeded ? (over === "warn" ? "is-over" : "is-good") : ""}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const ToastCtx = createContext<(msg: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg((cur) => (cur === m ? null : cur)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-region" aria-live="polite">
        {msg ? <div className="toast">{msg}</div> : null}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

export function Rating({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number) => void }) {
  return (
    <fieldset className="rating">
      <legend>{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={`rating-dot ${value !== null && n <= value ? "is-on" : ""}`} aria-pressed={value === n} aria-label={`${label}: ${n}`} onClick={() => onChange(n)} />
      ))}
    </fieldset>
  );
}
