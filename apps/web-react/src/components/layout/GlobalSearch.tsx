import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Search,
  FileText,
  Users,
  Package,
  Calculator,
  LayoutDashboard,
  Settings,
  ArrowRight,
  X,
  Plus,
  FileMinus,
  Building2,
  Bell,
  Sun,
  Moon,
} from "lucide-react";
import { isFeatureEnabled, formatCurrency } from "@accountiva/shared";
import { useInvoices, useCustomers, useItems, useEstimates } from "@accountiva/api";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { quickCreate } from "@/lib/quickCreate";
import { useTheme } from "@/context/ThemeContext";

interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchItem {
  id: string;
  title: string;
  subtitle: string;
  type: "Action" | "Invoice" | "Customer" | "Item" | "Estimate" | "Page";
  route?: string;
  action?: () => void;
  shortcut?: string;
  badgeVariant?: "default" | "secondary" | "success" | "warning" | "destructive";
  icon: React.ComponentType<{ className?: string }>;
}

export function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
  if (!isOpen) return null;
  return <GlobalSearchContent isOpen={isOpen} onClose={onClose} />;
}

function GlobalSearchContent({ isOpen, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Queries for live indexing
  const { data: apiInvoices } = useInvoices();
  const { data: apiCustomers } = useCustomers();
  const { data: apiItems } = useItems();
  const { data: apiEstimates } = useEstimates();

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Static navigation routes
  const quickLinks: SearchItem[] = useMemo(() => {
    const links: SearchItem[] = [
      {
        id: "nav-dash",
        title: "Dashboard",
        subtitle: "Financial metrics and overview",
        type: "Page",
        route: "/dashboard",
        shortcut: "G D",
        icon: LayoutDashboard,
      },
    ];

    if (isFeatureEnabled("invoices")) {
      links.push({
        id: "nav-inv",
        title: "Invoices",
        subtitle: "Client billing & receivables",
        type: "Page",
        route: "/invoices",
        shortcut: "G I",
        icon: FileText,
      });
    }

    if (isFeatureEnabled("customers")) {
      links.push({
        id: "nav-cust",
        title: "Customers",
        subtitle: "Client contacts & accounts",
        type: "Page",
        route: "/customers",
        shortcut: "G C",
        icon: Users,
      });
    }

    if (isFeatureEnabled("items")) {
      links.push({
        id: "nav-items",
        title: "Products & Services",
        subtitle: "Inventory catalog and rates",
        type: "Page",
        route: "/products-and-services/items",
        shortcut: "G P",
        icon: Package,
      });
    }

    if (isFeatureEnabled("estimates")) {
      links.push({
        id: "nav-est",
        title: "Estimates",
        subtitle: "Quotes and proposals",
        type: "Page",
        route: "/estimates",
        shortcut: "G E",
        icon: Calculator,
      });
    }

    if (isFeatureEnabled("creditNotes")) {
      links.push({
        id: "nav-cn",
        title: "Credit Notes",
        subtitle: "Refunds and adjustments",
        type: "Page",
        route: "/sales/credit-notes",
        shortcut: "G N",
        icon: FileMinus,
      });
    }

    links.push({
      id: "nav-org",
      title: "Organization Settings",
      subtitle: "Business profile, team members, branding, trash",
      type: "Page",
      route: "/organization-settings",
      shortcut: "G O",
      icon: Building2,
    });

    links.push({
      id: "nav-notif",
      title: "Notification Center",
      subtitle: "System alerts, actions, and invites",
      type: "Page",
      route: "/notifications",
      shortcut: "G R",
      icon: Bell,
    });

    links.push({
      id: "nav-set",
      title: "Settings & Preferences",
      subtitle: "Profile, theme, organization config",
      type: "Page",
      route: "/settings",
      shortcut: "G S",
      icon: Settings,
    });

    return links;
  }, []);

  // Quick actions (create & utility commands)
  const quickActions: SearchItem[] = useMemo(() => {
    const actions: SearchItem[] = [];

    if (isFeatureEnabled("invoices")) {
      actions.push({
        id: "act-new-inv",
        title: "New Invoice",
        subtitle: "Create and issue a client invoice",
        type: "Action",
        action: () => {
          quickCreate.trigger("invoice");
          navigate({ to: "/invoices" as any });
        },
        icon: Plus,
      });
    }

    if (isFeatureEnabled("estimates")) {
      actions.push({
        id: "act-new-est",
        title: "New Estimate",
        subtitle: "Draft a quote or proposal",
        type: "Action",
        action: () => {
          quickCreate.trigger("estimate");
          navigate({ to: "/estimates" as any });
        },
        icon: Plus,
      });
    }

    if (isFeatureEnabled("customers")) {
      actions.push({
        id: "act-new-cust",
        title: "New Customer",
        subtitle: "Add a client contact or company",
        type: "Action",
        action: () => {
          quickCreate.trigger("customer");
          navigate({ to: "/customers" as any });
        },
        icon: Plus,
      });
    }

    if (isFeatureEnabled("items")) {
      actions.push({
        id: "act-new-item",
        title: "New Item",
        subtitle: "Add a product or service to catalog",
        type: "Action",
        action: () => {
          quickCreate.trigger("item");
          navigate({ to: "/products-and-services/items" as any });
        },
        icon: Plus,
      });
    }

    actions.push({
      id: "act-toggle-theme",
      title: isDark ? "Switch to Light Mode" : "Switch to Dark Mode",
      subtitle: "Toggle interface color appearance",
      type: "Action",
      action: () => toggleTheme(),
      icon: isDark ? Sun : Moon,
    });

    actions.push({
      id: "act-org-settings",
      title: "Organization Settings",
      subtitle: "Manage business profile, members, and branding",
      type: "Action",
      route: "/organization-settings",
      icon: Building2,
    });

    return actions;
  }, [isDark, navigate, toggleTheme]);

  // Filtered results
  const searchResults: SearchItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Default: show quick actions followed by navigation links
      return [...quickActions, ...quickLinks];
    }

    const results: SearchItem[] = [];

    // Filter quick actions first
    quickActions.forEach((act) => {
      if (act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
        results.push(act);
      }
    });

    // Filter quick links
    quickLinks.forEach((link) => {
      if (link.title.toLowerCase().includes(q) || link.subtitle.toLowerCase().includes(q)) {
        results.push(link);
      }
    });

    // 1. Invoices
    if (isFeatureEnabled("invoices")) {
      const invList: any[] = Array.isArray(apiInvoices)
        ? apiInvoices
        : Array.isArray(apiInvoices?.data)
        ? apiInvoices.data
        : [];
      invList.forEach((inv) => {
        const invNum = String(inv.invoiceNumber || inv.number || "");
        const cust = String(inv.customerName || inv.customers?.name || "");
        const st = String(inv.status || "");
        if (
          invNum.toLowerCase().includes(q) ||
          cust.toLowerCase().includes(q) ||
          st.toLowerCase().includes(q)
        ) {
          results.push({
            id: `inv-${inv.id}`,
            title: invNum || "Invoice",
            subtitle: `${cust} • ${formatCurrency(Number(inv.amount) || 0)} • ${st}`,
            type: "Invoice",
            route: "/invoices",
            badgeVariant: st.toUpperCase() === "PAID" ? "success" : "warning",
            icon: FileText,
          });
        }
      });
    }

    // 2. Customers
    if (isFeatureEnabled("customers")) {
      const custList: any[] = Array.isArray(apiCustomers)
        ? apiCustomers
        : Array.isArray(apiCustomers?.data)
        ? apiCustomers.data
        : [];
      custList.forEach((c) => {
        const name = String(c.name || "");
        const email = String(c.email || "");
        const comp = String(c.company || "");
        if (name.toLowerCase().includes(q) || email.toLowerCase().includes(q) || comp.toLowerCase().includes(q)) {
          results.push({
            id: `cust-${c.id}`,
            title: name,
            subtitle: `${comp ? `${comp} • ` : ""}${email || c.phone || "Customer"}`,
            type: "Customer",
            route: `/customers/${c.id}`,
            badgeVariant: "secondary",
            icon: Users,
          });
        }
      });
    }

    // 3. Items
    if (isFeatureEnabled("items")) {
      const itList: any[] = Array.isArray(apiItems)
        ? apiItems
        : Array.isArray(apiItems?.data)
        ? apiItems.data
        : [];
      itList.forEach((it) => {
        const name = String(it.name || "");
        const sku = String(it.sku || "");
        const desc = String(it.description || "");
        if (name.toLowerCase().includes(q) || sku.toLowerCase().includes(q) || desc.toLowerCase().includes(q)) {
          results.push({
            id: `it-${it.id}`,
            title: name,
            subtitle: `${sku ? `SKU: ${sku} • ` : ""}${formatCurrency(Number(it.sellingPrice || it.unitPrice || 0))} (${it.type})`,
            type: "Item",
            route: "/products-and-services/items",
            badgeVariant: "default",
            icon: Package,
          });
        }
      });
    }

    // 4. Estimates
    if (isFeatureEnabled("estimates")) {
      const estList: any[] = Array.isArray(apiEstimates)
        ? apiEstimates
        : Array.isArray(apiEstimates?.data)
        ? apiEstimates.data
        : [];
      estList.forEach((e) => {
        const estNum = String(e.estimateNumber || "");
        const cust = String(e.customerName || e.customers?.name || "");
        if (estNum.toLowerCase().includes(q) || cust.toLowerCase().includes(q)) {
          results.push({
            id: `est-${e.id}`,
            title: estNum || "Estimate",
            subtitle: `${cust} • ${formatCurrency(Number(e.amount) || 0)}`,
            type: "Estimate",
            route: "/estimates",
            badgeVariant: "secondary",
            icon: Calculator,
          });
        }
      });
    }

    return results;
  }, [query, quickActions, quickLinks, apiInvoices, apiCustomers, apiItems, apiEstimates]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < searchResults.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : searchResults.length - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (searchResults[selectedIndex]) {
          handleSelect(searchResults[selectedIndex]);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, searchResults, selectedIndex]);

  const handleSelect = (item: SearchItem) => {
    onClose();
    if (item.action) {
      item.action();
    } else if (item.route) {
      navigate({ to: item.route as any });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 pt-16 sm:pt-24 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Palette Container */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-50 w-full max-w-2xl rounded-lg border border-border bg-popover text-popover-foreground shadow-lg transition-all duration-150 animate-in fade-in-0 zoom-in-95 flex flex-col overflow-hidden"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-3 py-2.5 border-b border-border gap-2.5">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search invoices, clients, items, or jump to page..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
              }}
              className="text-muted-foreground hover:text-foreground transition-colors p-1 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium bg-muted border border-border rounded text-muted-foreground">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-1.5 space-y-0.5">
          {searchResults.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No results found for &ldquo;<span className="font-medium text-foreground">{query}</span>&rdquo;
            </div>
          ) : (
            searchResults.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-2 rounded-sm cursor-pointer transition-colors text-left group",
                    isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/60 text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "flex size-8 items-center justify-center rounded-md border border-border bg-background shrink-0",
                        isSelected ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 truncate">
                      <div className="text-sm font-medium truncate leading-tight">
                        {item.title}
                      </div>
                      <div className="text-xs text-muted-foreground truncate leading-tight mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {item.shortcut && (
                      <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border">
                        {item.shortcut}
                      </span>
                    )}
                    <Badge
                      variant={item.badgeVariant || "secondary"}
                      size="sm"
                    >
                      {item.type}
                    </Badge>
                    <ArrowRight
                      className={cn(
                        "size-3.5 transition-transform group-hover:translate-x-0.5",
                        isSelected ? "text-foreground" : "text-muted-foreground"
                      )}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between px-3 py-2 border-t border-border bg-muted/40 text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">↑</kbd>
              <kbd className="px-1 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">↓</kbd>
              <span>navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">↵</kbd>
              <span>select</span>
            </span>
          </div>
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-muted border border-border text-[10px] font-mono">?</kbd>
            <span>all shortcuts</span>
          </span>
        </div>
      </div>
    </div>
  );
}
