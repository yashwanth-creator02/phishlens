import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { RefreshProvider } from "@/lib/refresh";
import { ThemeProvider } from "@/lib/theme";
import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import { getRouteMeta } from "@/components/nav-config";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

function ShellInner() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = getRouteMeta(pathname);
    document.title =
      meta.title === "PhishLens"
        ? "PhishLens - Explainable Phishing Triage"
        : `${meta.title} | PhishLens`;
  }, [pathname]);

  return (
    <SidebarProvider>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset className="p-4 md:p-6">
        <AppHeader />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col gap-4 outline-none"
        >
          <Outlet />
        </main>
        <footer className="mx-auto mt-10 flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
          <span>PhishLens v0.2.0</span>
          <span>Evidence-verified reasons. Not a replacement for judgement.</span>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function AppShell() {
  return (
    <ThemeProvider>
      <RefreshProvider>
        <TooltipProvider delayDuration={0}>
          <ToastProvider>
            <ConfirmProvider>
              <ShellInner />
            </ConfirmProvider>
          </ToastProvider>
        </TooltipProvider>
      </RefreshProvider>
    </ThemeProvider>
  );
}
