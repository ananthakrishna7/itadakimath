import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "./App.js";

describe("App refresh flow", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls the meal-plan preview API and renders the returned summary", async () => {
    const apiSummary = "A cached strawberry-shortcake-style plan with pantry-first nutrition.";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ plan: { summary: apiSummary } }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByText(apiSummary)).toBeTruthy();
    expect(screen.getByText("Fresh plan ready")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/ai/meal-plan-preview",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" }
      })
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as { pantryItems: string[]; budget: number };
    expect(body.pantryItems).toContain("chickpeas");
    expect(body.budget).toBe(75);
  });

  it("shows the fallback status when the preview request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    render(<App />);

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByText("Using local fallback")).toBeTruthy();
  });
});
