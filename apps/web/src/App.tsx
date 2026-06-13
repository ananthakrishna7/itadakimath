import {
  Activity,
  CalendarDays,
  ChefHat,
  Leaf,
  RefreshCw,
  Search,
  ShoppingBasket,
  Sparkles
} from "lucide-react";
import { useMemo, useState } from "react";

type RequestState = "idle" | "loading" | "ready" | "error";

const meals = [
  {
    slot: "Breakfast",
    name: "Berry yogurt crunch bowl",
    signal: "protein steady",
    color: "berry"
  },
  {
    slot: "Lunch",
    name: "Sesame chickpea rice box",
    signal: "fiber high",
    color: "mint"
  },
  {
    slot: "Dinner",
    name: "Citrus herb sheet pan",
    signal: "budget calm",
    color: "citrus"
  }
];

const pantryItems = ["oats", "chickpeas", "spinach", "cocoa", "rice", "lemons"];

export function App() {
  const [requestState, setRequestState] = useState<RequestState>("idle");
  const [summary, setSummary] = useState(
    "A bright, cake-shop-energy plan that keeps protein steady and uses pantry staples first."
  );

  const statusLabel = useMemo(() => {
    if (requestState === "loading") return "Tasting options";
    if (requestState === "ready") return "Fresh plan ready";
    if (requestState === "error") return "Using local fallback";
    return "Ready to plan";
  }, [requestState]);

  async function refreshPlan() {
    setRequestState("loading");
    try {
      const response = await fetch("/api/ai/meal-plan-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "balanced meals with dessert energy",
          dietaryStyle: "flexible high-fiber",
          pantryItems,
          budget: 75
        })
      });

      if (!response.ok) throw new Error("Plan request failed");

      const payload = (await response.json()) as { plan?: { summary?: string } };
      setSummary(payload.plan?.summary ?? summary);
      setRequestState("ready");
    } catch {
      setRequestState("error");
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="NutriPilot navigation">
        <div className="brand-row">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <p className="eyebrow">NutriPilot</p>
            <h1>Food cockpit</h1>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary">
          <a href="#today" className="active">
            <CalendarDays size={18} /> Today
          </a>
          <a href="#pantry">
            <ShoppingBasket size={18} /> Pantry
          </a>
          <a href="#signals">
            <Activity size={18} /> Signals
          </a>
        </nav>

        <div className="profile-strip">
          <p className="eyebrow">Current pilot</p>
          <strong>Balanced, budget-aware</strong>
          <span>Preference learning is on deck.</span>
        </div>
      </aside>

      <section className="workspace" id="today">
        <header className="topbar">
          <div>
            <p className="eyebrow">{statusLabel}</p>
            <h2>Today&apos;s meal loop</h2>
          </div>
          <div className="actions">
            <button className="icon-button" aria-label="Search foods" title="Search foods">
              <Search size={18} />
            </button>
            <button
              className="primary-button"
              onClick={refreshPlan}
              disabled={requestState === "loading"}
            >
              <RefreshCw size={18} /> Refresh
            </button>
          </div>
        </header>

        <section className="planner-band" aria-label="Plan summary">
          <div className="summary-copy">
            <Sparkles size={22} />
            <p>{summary}</p>
          </div>
          <div className="score-tile">
            <span>92</span>
            <small>fit score</small>
          </div>
        </section>

        <section className="meal-grid" aria-label="Meals">
          {meals.map((meal) => (
            <article className={`meal-card ${meal.color}`} key={meal.slot}>
              <div className="card-topline">
                <span>{meal.slot}</span>
                <ChefHat size={18} />
              </div>
              <h3>{meal.name}</h3>
              <p>{meal.signal}</p>
            </article>
          ))}
        </section>

        <section className="lower-grid">
          <article className="pantry-panel" id="pantry">
            <div className="section-heading">
              <ShoppingBasket size={20} />
              <h3>Pantry first</h3>
            </div>
            <div className="pantry-list">
              {pantryItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </article>

          <article className="signals-panel" id="signals">
            <div className="section-heading">
              <Leaf size={20} />
              <h3>Nutrition signals</h3>
            </div>
            <div className="signal-bars" aria-label="Nutrition balance">
              <span style={{ width: "78%" }}>protein</span>
              <span style={{ width: "88%" }}>fiber</span>
              <span style={{ width: "64%" }}>budget</span>
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
