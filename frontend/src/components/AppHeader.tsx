import { useLocation } from "react-router-dom";
import { MenuIcon, MoonIcon, RefreshCwIcon, SunIcon } from "lucide-react";
import { useRefresh } from "@/lib/refresh";
import { useTheme } from "@/lib/theme";
import { getRouteMeta } from "@/components/nav-config";
import { NavUser } from "@/components/NavUser";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function AppHeader() {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { refreshing, triggerRefresh } = useRefresh();
  const { openMobile, setOpenMobile } = useSidebar();
  const meta = getRouteMeta(pathname);

  return (
    <header className="mb-6 flex items-center justify-between gap-2 md:px-1">
      <div className="flex items-center gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          aria-expanded={openMobile}
          aria-label="Toggle navigation menu"
          onClick={() => setOpenMobile(!openMobile)}
        >
          <MenuIcon />
        </Button>

        <Tooltip delayDuration={600}>
          <TooltipTrigger asChild>
            <SidebarTrigger className="hidden md:inline-flex" />
          </TooltipTrigger>
          <TooltipContent className="px-2 py-1" side="right">
            Toggle Sidebar{" "}
            <KbdGroup>
              <Kbd>Ctrl</Kbd>
              <Kbd>b</Kbd>
            </KbdGroup>
          </TooltipContent>
        </Tooltip>

        <Separator
          className="mr-1 h-4 data-[orientation=vertical]:self-center"
          orientation="vertical"
        />

        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage className="flex items-center gap-2 font-medium [&>svg]:size-3.5">
                {meta.icon}
                <span>{meta.breadcrumb}</span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={triggerRefresh}
          disabled={refreshing}
          aria-label="Refresh"
          title="Refresh current view"
        >
          <RefreshCwIcon
            className={refreshing ? "animate-spin" : undefined}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">
            {refreshing ? "Refreshing..." : "Refresh"}
          </span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          aria-pressed={theme === "dark"}
          onClick={toggleTheme}
          title="Toggle theme (d)"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </Button>
        <Separator
          className="h-4 data-[orientation=vertical]:self-center"
          orientation="vertical"
        />
        <NavUser />
      </div>
    </header>
  );
}
