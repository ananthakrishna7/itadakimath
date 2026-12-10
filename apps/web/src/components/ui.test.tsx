import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Suggestion } from "@itadakimath/contracts";
import { I18nProvider } from "../i18n.js";
import { Reasons } from "./Reasons.js";
import { Meter } from "./ui.js";

afterEach(cleanup);

const suggestion: Suggestion = {
  kind: "recipe", id: "r", title: { en: "Stir fry", ja: "炒め" }, score: 1, costToBuy: 0,
  perServing: { caloriesKcal: 500, proteinG: 20, carbsG: 0, fatG: 0, saltEquivG: 0 }, pantryCoverage: 1, usesExpiring: [], missing: [],
  reasons: [{ code: "uses_expiring", params: { en: "Cabbage", ja: "キャベツ", days: 1 } }, { code: "cost_to_buy", params: { amount: 0 } }, { code: "over_budget" }],
};

describe("Reasons", () => {
  it("explains suggestions in English", () => {
    render(<I18nProvider locale="en"><Reasons s={suggestion} /></I18nProvider>);
    expect(screen.getByText("Uses Cabbage (tomorrow)")).toBeTruthy();
    expect(screen.getByText("Nothing to buy")).toBeTruthy();
    expect(screen.getByText("Over this meal's budget")).toBeTruthy();
  });
  it("and in Japanese", () => {
    render(<I18nProvider locale="ja"><Reasons s={suggestion} /></I18nProvider>);
    expect(screen.getByText("キャベツを使う（明日まで）")).toBeTruthy();
    expect(screen.getByText("買い足しなし")).toBeTruthy();
  });
});

describe("Meter", () => {
  it("exposes progress to assistive tech and flags overshoot", () => {
    const { container } = render(<Meter label="Salt" value={8} target={7} unit="g" />);
    const meter = screen.getByRole("meter", { name: "Salt" });
    expect(meter.getAttribute("aria-valuenow")).toBe("8");
    expect(container.querySelector(".meter-fill.is-over")).toBeTruthy();
  });
});
