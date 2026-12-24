import React from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  FileText,
  Package,
  Users,
  Calculator,
  FileMinus,
  Settings,
  Building2,
  ChevronRight,
  Landmark,
  ArrowLeftRight,
  BookOpen,
  BarChart3,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { isFeatureEnabled, FeatureFlags } from "@accountiva/shared";
import { usePermissions, Module } from "@/hooks/usePermissions";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";
import { OrganizationSwitcher } from "./OrganizationSwitcher";

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onCloseMobile?: () => void;
}

interface NavItem {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  route: string;
  shortcut?: string;
  feature?: keyof FeatureFlags;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({ isCollapsed, onToggleCollapse, onCloseMobile }: SidebarProps) {
  const location = useLocation();
  const { t } = useI18n();

  const sections: NavSection[] = [
    {
      title: t("sidebar.sections.general", "General"),
      items: [
        { name: t("sidebar.dashboard", "Dashboard"), icon: LayoutDashboard, route: "/dashboard", shortcut: "G D", feature: "dashboard" },
      ],
    },
    {
      title: t("sidebar.sections.inventory", "Products & Services"),
      items: [
        { name: t("sidebar.items", "Items"), icon: Package, route: "/products-and-services/items", shortcut: "G P", feature: "items" },
      ],
    },
    {
      title: t("sidebar.sections.sales", "Sales"),
      items: [
        { name: t("sidebar.customers", "Customers"), icon: Users, route: "/customers", shortcut: "G C", feature: "customers" },
        { name: t("sidebar.estimates", "Estimates"), icon: Calculator, route: "/estimates", shortcut: "G E", feature: "estimates" },
        { name: t("sidebar.invoices", "Invoices"), icon: FileText, route: "/invoices", shortcut: "G I", feature: "invoices" },
        { name: t("sidebar.creditNotes", "Credit Notes"), icon: FileMinus, route: "/sales/credit-notes", shortcut: "G N", feature: "creditNotes" },
      ],
    },
  ];

  const { canView } = usePermissions();

  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          (!item.feature || isFeatureEnabled(item.feature)) &&
          (!item.feature || canView(item.feature as Module))
      ),
    }))
    .filter((section) => section.items.length > 0);

  const handleNavClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      onCloseMobile?.();
    }
  };

  return (
    <>
      {!isCollapsed && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile || onToggleCollapse}
          className="fixed inset-0 top-14 z-30 bg-black/40 md:hidden print:hidden"
        />
      )}
      <aside
        id="sidebar"
        className={cn(
          "fixed top-14 bottom-0 left-0 z-40 md:relative md:top-auto md:bottom-auto md:left-auto md:z-auto flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200 ease-in-out shrink-0 select-none md:h-full print:hidden",
          isCollapsed
            ? "-translate-x-full md:translate-x-0 w-60 md:w-16"
            : "translate-x-0 w-60 shadow-lg md:shadow-none"
        )}
      >
      {/* Collapse Toggle (Desktop) */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className={cn(
          "hidden md:flex absolute -right-3 top-16 size-6 items-center justify-center rounded-full border border-sidebar-border bg-sidebar text-muted-foreground shadow-xs transition-transform duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground z-50 cursor-pointer",
          isCollapsed && "rotate-180"
        )}
        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
      >
        <ChevronRight className="size-3.5" />
      </button>

      {/* Organization Switcher at the top of Sidebar */}
      <div id="org-switcher" className="border-b border-sidebar-border p-2 shrink-0">
        <OrganizationSwitcher isCollapsed={isCollapsed} />
      </div>

      {/* Navigation List */}
      <nav id="sidebar-nav" className="flex-1 overflow-y-auto px-2 py-3 space-y-4 custom-scrollbar">
        {visibleSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed ? (
              <h3 className="px-2 pb-1 text-xs font-medium text-sidebar-foreground/70">
                {section.title}
              </h3>
            ) : (
              <div className="mx-2 my-3 h-px bg-sidebar-border" />
            )}

            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                location.pathname === item.route ||
                (item.route !== "/dashboard" && location.pathname.startsWith(item.route)) ||
                (item.route === "/products-and-services/items" && location.pathname.startsWith("/items"));

              return (
                <Link
                  key={item.name}
                  to={item.route}
                  onClick={handleNavClick}
                  className={cn(
                    "group flex w-full items-center rounded-md text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring cursor-pointer",
                    isCollapsed ? "justify-center p-2" : "gap-2.5 px-2 py-1.5",
                    isActive
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
                  )}
                  title={isCollapsed ? `${item.name}${item.shortcut ? ` (${item.shortcut})` : ""}` : undefined}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      isActive
                        ? "text-sidebar-primary"
                        : "text-sidebar-foreground/60 group-hover:text-sidebar-accent-foreground"
                    )}
                  />
                  {!isCollapsed && (
                    <span className="truncate">{item.name}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
    </>
  );
}
