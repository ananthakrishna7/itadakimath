import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App.js";

describe("App", () => {
  it("renders the core dashboard shell", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Food cockpit" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Today's meal loop" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeTruthy();
    expect(screen.getByText("Berry yogurt crunch bowl")).toBeTruthy();
  });

  it("shows pantry and nutrition signal regions", () => {
    render(<App />);

    const pantry = screen.getByRole("heading", { name: "Pantry first" }).closest("article");
    expect(pantry).not.toBeNull();
    expect(within(pantry as HTMLElement).getByText("chickpeas")).toBeTruthy();

    expect(screen.getByLabelText("Nutrition balance")).toBeTruthy();
  });
});
