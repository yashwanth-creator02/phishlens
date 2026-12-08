import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { AlertTriangleIcon } from "lucide-react";
import { RequireAuth, useSession } from "./auth";
import { api } from "./api/client";
import type { Health } from "./types";
import { ThemeProvider } from "@/lib/theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "./components/AppShell";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import AnalysisDetailPage from "./pages/AnalysisDetail";
import Model from "./pages/Model";
import HowItWorks from "./pages/HowItWorks";
import Profile from "./pages/Profile";
import Status from "./pages/Status";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";

export default function App() {
  const { loading } = useSession();
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center p-6 text-sm text-muted-foreground">
        Initializing authentication session...
      </div>
    );
  }

  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={0}>
        {health && !health.model_loaded && (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-[color-mix(in_srgb,var(--medium)_30%,transparent)] bg-[var(--medium-bg)] px-4 py-2.5 text-sm text-foreground"
          >
            <AlertTriangleIcon className="size-4 shrink-0 text-[var(--medium)]" aria-hidden="true" />
            <span>
              Warning: No trained model is loaded.{" "}
              {health.detail ?? "Run backend training command."}
            </span>
          </div>
        )}
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="history" element={<History />} />
            <Route path="analyses/:id" element={<AnalysisDetailPage />} />
            <Route path="model" element={<Model />} />
            <Route path="how-it-works" element={<HowItWorks />} />
            <Route path="profile" element={<Profile />} />
            <Route path="status" element={<Status />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </ThemeProvider>
  );
}
