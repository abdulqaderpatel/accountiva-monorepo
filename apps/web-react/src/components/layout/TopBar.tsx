import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Plus,
  Search,
  Keyboard,
  HelpCircle,
  Bell,
  Settings,
  ChevronRight,
  ChevronDown,
  FileText,
  Users,
  Calculator,
  Bug,
  Lightbulb,
  Compass,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, useNotifications } from "@accountiva/api";
import { toast } from "sonner";
import { isFeatureEnabled } from "@accountiva/shared";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/i18n";
import { quickCreate } from "@/lib/quickCreate";
import { UserProfile } from "./UserProfile";
import { BookmarksCenter } from "./BookmarksCenter";
import { accountivaLogoUrl as lightLogo, accountivaDarkLogoUrl as darkLogo } from "@/lib/brand";

interface TopBarProps {
  isCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onOpenSearch?: () => void;
  onOpenShortcuts?: () => void;
}

export function TopBar({
  isCollapsed = false,
  onToggleSidebar,
  onOpenSearch,
  onOpenShortcuts,
}: TopBarProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: notifications = [] } = useNotifications();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const [feedbackType, setFeedbackType] = useState<"bug" | "feature" | null>(null);
  const [feedbackTitle, setFeedbackTitle] = useState("");
  const [feedbackDescription, setFeedbackDescription] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackType) return;
    if (!feedbackTitle.trim() || !feedbackDescription.trim()) {
      toast.error("Please provide both a title and description.");
      return;
    }
    setIsSubmittingFeedback(true);
    try {
      await api.post("/profile/feedback", {
        type: feedbackType,
        title: feedbackTitle.trim(),
        description: feedbackDescription.trim(),
        pageUrl: window.location.href,
      });
      toast.success(
        feedbackType === "bug"
          ? "Bug report submitted! Thank you for helping us improve."
          : "Feature request submitted! We appreciate your feedback."
      );
      setFeedbackType(null);
      setFeedbackTitle("");
      setFeedbackDescription("");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to submit feedback");
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleQuickCreate = (action: "invoice" | "customer" | "estimate", path: string) => {
    quickCreate.trigger(action);
    navigate({ to: path });
  };

  const handleHelpTour = async () => {
    if (location.pathname !== "/dashboard") {
      await navigate({ to: "/dashboard" });
    }
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("start-product-tour"));
    }, 150);
  };

  // Compute dynamic breadcrumbs from URL
  const getBreadcrumbs = () => {
    const path = location.pathname;
    if (path.startsWith("/invoices")) {
      return [{ category: "Sales", label: "Invoices", route: "/invoices" }];
    }
    if (path.startsWith("/estimates")) {
      return [{ category: "Sales", label: "Estimates", route: "/estimates" }];
    }
    if (path.startsWith("/sales/credit-notes")) {
      return [{ category: "Sales", label: "Credit Notes", route: "/sales/credit-notes" }];
    }
    if (path.startsWith("/customers/")) {
      return [
        { category: "Sales", label: "Customers", route: "/customers" },
        { category: "", label: "Profile", route: "" },
      ];
    }
    if (path.startsWith("/customers")) {
      return [{ category: "Sales", label: "Customers", route: "/customers" }];
    }
    if (path.startsWith("/items") || path.startsWith("/products-and-services/items")) {
      return [{ category: "Inventory", label: "Items", route: "/products-and-services/items" }];
    }
    if (path.startsWith("/admin")) {
      return [{ category: "Admin", label: "Admin Panel", route: "/admin" }];
    }
    if (path.startsWith("/settings")) {
      return [{ category: "Settings", label: "Preferences", route: "/settings" }];
    }
    if (path.startsWith("/organization-settings")) {
      return [{ category: "Settings", label: "Organization", route: "/organization-settings" }];
    }
    if (path.startsWith("/notifications")) {
      return [{ category: "Workspace", label: "Notifications", route: "/notifications" }];
    }
    return [{ category: "General", label: "Dashboard", route: "/dashboard" }];
  };

  const breadcrumbs = getBreadcrumbs();
  const logoSrc = isDark ? darkLogo : lightLogo;

  return (
    <header data-slot="topbar" className="h-14 w-full border-b border-sidebar-border bg-background flex items-center justify-between z-40 relative select-none shrink-0 print:hidden">
      {/* Mobile Menu + Logo Box matching Sidebar width on desktop */}
      <div
        className={`h-full flex items-center shrink-0 overflow-hidden transition-all duration-200 ease-in-out ${
          isCollapsed
            ? "px-3 md:px-0 md:w-16 md:justify-center border-r border-sidebar-border gap-2"
            : "px-3 md:w-60 border-r border-sidebar-border md:justify-start md:px-4 gap-2"
        }`}
      >
        {onToggleSidebar && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onToggleSidebar}
            className="md:hidden text-muted-foreground hover:text-foreground shrink-0"
            aria-label="Toggle navigation menu"
          >
            <Menu className="size-4" />
          </Button>
        )}
        <Link to="/dashboard" className="flex items-center gap-2.5 outline-none">
          <div className="size-7 shrink-0 flex items-center justify-center">
            <img src={logoSrc} alt="Accountiva" className="size-7 object-contain" />
          </div>
          {!isCollapsed && (
            <span className="hidden md:inline truncate pr-2 text-sm font-semibold tracking-tight text-foreground select-none">
              Accountiva
            </span>
          )}
        </Link>
      </div>

      {/* Dynamic Breadcrumbs */}
      <div className="flex items-center gap-1.5 ml-3 md:ml-4 text-sm select-none">
        {breadcrumbs.map((b, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && (
              <ChevronRight className="hidden sm:inline-block size-3.5 text-muted-foreground shrink-0" />
            )}
            {b.category && (
              <>
                <span className="hidden sm:inline text-muted-foreground">
                  {b.category}
                </span>
                <ChevronRight className="hidden sm:inline-block size-3.5 text-muted-foreground shrink-0" />
              </>
            )}
            {b.route && idx < breadcrumbs.length - 1 ? (
              <Link
                to={b.route}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {b.label}
              </Link>
            ) : (
              <span className="font-medium text-foreground">
                {b.label}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Flexible Spacer */}
      <div className="flex-1" />

      {/* Right Controls */}
      <div className="flex-shrink-0 h-full flex items-center justify-end px-3 md:px-4 gap-1">
        {/* Quick Create Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              id="quick-create-btn"
              variant="outline"
              size="sm"
              className="shrink-0"
            >
              <Plus className="size-3.5" />
              <span className="hidden md:inline">{t("topbar.new", "New")}</span>
              <ChevronDown className="size-3.5 opacity-60 hidden md:inline" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
              {t("topbar.quickActions", "Quick Actions")}
            </DropdownMenuLabel>

            {isFeatureEnabled("invoices") && (
              <DropdownMenuItem
                onClick={() => handleQuickCreate("invoice", "/invoices")}
                className="cursor-pointer"
              >
                <FileText className="size-4 text-muted-foreground" />
                <span>Create Invoice</span>
              </DropdownMenuItem>
            )}

            {isFeatureEnabled("customers") && (
              <DropdownMenuItem
                onClick={() => handleQuickCreate("customer", "/customers")}
                className="cursor-pointer"
              >
                <Users className="size-4 text-muted-foreground" />
                <span>Add Customer</span>
              </DropdownMenuItem>
            )}

            {isFeatureEnabled("estimates") && (
              <DropdownMenuItem
                onClick={() => handleQuickCreate("estimate", "/estimates")}
                className="cursor-pointer"
              >
                <Calculator className="size-4 text-muted-foreground" />
                <span>New Estimate</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="hidden md:block w-px h-4 bg-border mx-1" />

        {/* Search Trigger */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground"
          title="Search Workspace (Ctrl+K)" aria-label="Search Workspace (Ctrl+K)"
          onClick={onOpenSearch}
        >
          <Search className="size-4" />
        </Button>

        {/* Keyboard Shortcuts Trigger */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground hidden sm:flex"
          title="Keyboard Shortcuts (?)" aria-label="Keyboard Shortcuts (?)"
          onClick={onOpenShortcuts}
        >
          <Keyboard className="size-4" />
        </Button>

        {/* Bookmarks Center Trigger & Popover */}
        <div className="hidden sm:flex">
          <BookmarksCenter />
        </div>

        {/* Help Menu Trigger (Tour, Shortcuts, Report a Bug, Request a Feature) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden sm:flex text-muted-foreground hover:text-foreground"
              title="Help & Feedback"
              aria-label="Help & Feedback"
            >
              <HelpCircle className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
              Help &amp; Support
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={handleHelpTour} className="cursor-pointer">
              <Compass className="size-4 text-muted-foreground" />
              <span>Start Product Tour</span>
            </DropdownMenuItem>
            {onOpenShortcuts && (
              <DropdownMenuItem onClick={onOpenShortcuts} className="cursor-pointer">
                <Keyboard className="size-4 text-muted-foreground" />
                <span>Keyboard Shortcuts</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setFeedbackType("bug")}
              className="cursor-pointer"
            >
              <Bug className="size-4 text-destructive" />
              <span>Report a Bug</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setFeedbackType("feature")}
              className="cursor-pointer"
            >
              <Lightbulb className="size-4 text-warning" />
              <span>Request a Feature</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications Trigger */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-foreground relative"
          title="Notifications"
          aria-label="Notifications"
          onClick={() => navigate({ to: "/notifications" })}
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-[14px] h-3.5 rounded-full bg-destructive text-destructive-foreground font-medium text-[9px] flex items-center justify-center px-0.5 ring-2 ring-background select-none tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>

        {/* Settings Trigger */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="hidden sm:flex text-muted-foreground hover:text-foreground"
          title="Settings"
          aria-label="Settings"
          onClick={() => navigate({ to: "/settings" })}
        >
          <Settings className="size-4" />
        </Button>

        {/* User Profile Avatar with Dropdown & Sign Out Button */}
        <div id="user-profile" className="ml-1">
          <UserProfile variant="topbar" />
        </div>
      </div>

      {/* Report a Bug / Request a Feature Modal */}
      <Modal
        open={Boolean(feedbackType)}
        onClose={() => {
          if (!isSubmittingFeedback) {
            setFeedbackType(null);
            setFeedbackTitle("");
            setFeedbackDescription("");
          }
        }}
        maxWidthClass="max-w-md"
        title={feedbackType === "bug" ? "Report a Bug" : "Request a Feature"}
        description={
          feedbackType === "bug"
            ? "Describe what went wrong so we can investigate and fix it."
            : "Tell us what feature or improvement would make Accountiva better for you."
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmittingFeedback}
              onClick={() => setFeedbackType(null)}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              loading={isSubmittingFeedback}
              onClick={(e) => void handleSubmitFeedback(e)}
              className="font-semibold cursor-pointer"
            >
              {feedbackType === "bug" ? "Submit Bug Report" : "Submit Request"}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSubmitFeedback} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="feedbackTitle" className="text-xs font-semibold">
              {feedbackType === "bug" ? "Summary *" : "Feature Title *"}
            </Label>
            <Input
              id="feedbackTitle"
              value={feedbackTitle}
              onChange={(e) => setFeedbackTitle(e.target.value)}
              placeholder={
                feedbackType === "bug"
                  ? "e.g. PDF preview fails on Safari"
                  : "e.g. Recurring invoice reminders"
              }
              className="text-xs"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="feedbackDesc" className="text-xs font-semibold">
              Details *
            </Label>
            <Textarea
              id="feedbackDesc"
              value={feedbackDescription}
              onChange={(e) => setFeedbackDescription(e.target.value)}
              placeholder={
                feedbackType === "bug"
                  ? "Steps to reproduce, expected vs actual behavior..."
                  : "How would this feature help your workflow?"
              }
              rows={4}
              className="text-xs resize-none"
              required
            />
          </div>
        </form>
      </Modal>
    </header>
  );
}
