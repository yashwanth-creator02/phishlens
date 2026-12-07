import type { ReactNode } from "react";
import {
  ActivityIcon,
  BookOpenIcon,
  ClockIcon,
  FileSearchIcon,
  LayersIcon,
  LayoutGridIcon,
  UserIcon,
} from "lucide-react";

export type NavItemConfig = {
  title: string;
  to: string;
  end?: boolean;
  icon: ReactNode;
};

export type NavGroupConfig = {
  label: string;
  items: NavItemConfig[];
};

export const workNavGroup: NavGroupConfig = {
  label: "Work",
  items: [
    {
      title: "Dashboard",
      to: "/",
      end: true,
      icon: <LayoutGridIcon aria-hidden="true" />,
    },
    {
      title: "History",
      to: "/history",
      icon: <ClockIcon aria-hidden="true" />,
    },
  ],
};

export const referenceNavGroup: NavGroupConfig = {
  label: "Reference",
  items: [
    {
      title: "Model",
      to: "/model",
      icon: <LayersIcon aria-hidden="true" />,
    },
    {
      title: "How it works",
      to: "/how-it-works",
      icon: <BookOpenIcon aria-hidden="true" />,
    },
    {
      title: "Status",
      to: "/status",
      icon: <ActivityIcon aria-hidden="true" />,
    },
  ],
};

export const profileNavItem: NavItemConfig = {
  title: "Profile",
  to: "/profile",
  icon: <UserIcon aria-hidden="true" />,
};

export const navGroups: NavGroupConfig[] = [workNavGroup, referenceNavGroup];

const ROUTE_META: Record<string, { title: string; breadcrumb: string; icon: ReactNode }> = {
  "/": {
    title: "Dashboard",
    breadcrumb: "Dashboard",
    icon: <LayoutGridIcon aria-hidden="true" />,
  },
  "/history": {
    title: "History",
    breadcrumb: "History",
    icon: <ClockIcon aria-hidden="true" />,
  },
  "/model": {
    title: "Model Card",
    breadcrumb: "Model",
    icon: <LayersIcon aria-hidden="true" />,
  },
  "/how-it-works": {
    title: "How It Works",
    breadcrumb: "How it works",
    icon: <BookOpenIcon aria-hidden="true" />,
  },
  "/status": {
    title: "Status",
    breadcrumb: "Status",
    icon: <ActivityIcon aria-hidden="true" />,
  },
  "/profile": {
    title: "Profile",
    breadcrumb: "Profile",
    icon: <UserIcon aria-hidden="true" />,
  },
};

export function getRouteMeta(pathname: string) {
  if (ROUTE_META[pathname]) {
    return ROUTE_META[pathname];
  }
  if (pathname.startsWith("/analyses/")) {
    return {
      title: "Analysis Report",
      breadcrumb: "Analysis Report",
      icon: <FileSearchIcon aria-hidden="true" />,
    };
  }
  return {
    title: "PhishLens",
    breadcrumb: "PhishLens",
    icon: <LayoutGridIcon aria-hidden="true" />,
  };
}
