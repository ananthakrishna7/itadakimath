import "@fontsource/zen-maru-gothic/400.css";
import "@fontsource/zen-maru-gothic/500.css";
import "@fontsource/zen-maru-gothic/700.css";
import "./styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Shell } from "./components/Shell.js";
import { ToastProvider } from "./components/ui.js";
import { I18nProvider } from "./i18n.js";
import { AuthPage } from "./pages/Auth.js";
import { BudgetPage } from "./pages/Budget.js";
import { JournalPage } from "./pages/Journal.js";
import { OnboardingPage } from "./pages/Onboarding.js";
import { PantryPage } from "./pages/Pantry.js";
import { NewReceiptPage, ReceiptReviewPage, ReceiptsPage } from "./pages/Receipts.js";
import { RecipePage, RecipesPage } from "./pages/Recipes.js";
import { SettingsPage } from "./pages/Settings.js";
import { TodayPage } from "./pages/Today.js";
import { SessionProvider } from "./session.js";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

function browserLocale(): "en" | "ja" {
  return navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
}

function App() {
  const [guestLocale, setGuestLocale] = useState<"en" | "ja">(browserLocale());
  return (
    <SessionProvider fallback={<p className="page muted">…</p>}>
      {(me) => (
        <I18nProvider locale={me?.locale ?? guestLocale}>
          <ToastProvider>
            {!me ? (
              <AuthPage onLocale={setGuestLocale} />
            ) : !me.hasProfile ? (
              <OnboardingPage />
            ) : (
              <Routes>
                <Route element={<Shell />}>
                  <Route index element={<TodayPage />} />
                  <Route path="pantry" element={<PantryPage />} />
                  <Route path="receipts" element={<ReceiptsPage />} />
                  <Route path="receipts/new" element={<NewReceiptPage />} />
                  <Route path="receipts/:id" element={<ReceiptReviewPage />} />
                  <Route path="journal" element={<JournalPage />} />
                  <Route path="budget" element={<BudgetPage />} />
                  <Route path="recipes" element={<RecipesPage />} />
                  <Route path="recipes/:id" element={<RecipePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            )}
          </ToastProvider>
        </I18nProvider>
      )}
    </SessionProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
