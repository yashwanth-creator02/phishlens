import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { PlusIcon, SearchIcon } from "lucide-react";
import { Logo } from "@/components/Logo";
import {
  navGroups,
  profileNavItem,
} from "@/components/nav-config";
import { SidebarForwardingCard } from "@/components/SidebarForwardingCard";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function AppSidebar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setOpenMobile } = useSidebar();

  const closeMobile = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader className="h-14 justify-center">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="PhishLens">
              <Link to="/" onClick={closeMobile}>
                <Logo size={20} className="shrink-0" />
                <span className="font-heading font-semibold tracking-tight">
                  PhishLens
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center gap-2">
              <SidebarMenuButton
                className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
                tooltip="Analyse email"
                onClick={() => {
                  closeMobile();
                  if (pathname !== "/") {
                    navigate("/#upload-triage");
                  } else {
                    const el = document.getElementById("upload-triage");
                    el?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }}
              >
                <PlusIcon aria-hidden="true" />
                <span>Analyse email</span>
              </SidebarMenuButton>
              <Button
                aria-label="Search history"
                className="size-8 shrink-0 group-data-[collapsible=icon]:hidden"
                size="icon"
                variant="outline"
                asChild
              >
                <Link to="/history" onClick={closeMobile}>
                  <SearchIcon aria-hidden="true" />
                  <span className="sr-only">Search history</span>
                </Link>
              </Button>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>

        <nav role="navigation" aria-label="Primary" className="flex flex-1 flex-col">
          {navGroups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={
                        item.end
                          ? pathname === item.to
                          : pathname.startsWith(item.to)
                      }
                      tooltip={item.title}
                    >
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={closeMobile}
                      >
                        {item.icon}
                        <span>{item.title}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <SidebarForwardingCard />
        <SidebarMenu className="mt-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="text-muted-foreground"
              isActive={pathname === profileNavItem.to}
              size="sm"
              tooltip={profileNavItem.title}
            >
              <NavLink to={profileNavItem.to} onClick={closeMobile}>
                {profileNavItem.icon}
                <span>{profileNavItem.title}</span>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
