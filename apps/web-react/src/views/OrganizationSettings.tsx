import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  Users,
  Palette,
  Trash2,
  ShieldCheck,
  Crown,
  User,
  SlidersHorizontal,
  MapPin,
  Receipt,
  CreditCard,
  Camera,
  RotateCcw,
  Check,
  Loader2,
  Info,
  Calendar,
  CheckCircle2,
  BookmarkCheck,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const OrganizationBrandingSettings = React.lazy(() =>
  import("@/components/settings/OrganizationBrandingSettings").then((m) => ({ default: m.OrganizationBrandingSettings }))
);
const MemberManagement = React.lazy(() =>
  import("@/components/settings/MemberManagement").then((m) => ({ default: m.MemberManagement }))
);
const CustomFieldsManagement = React.lazy(() =>
  import("@/components/settings/CustomFieldsManagement").then((m) => ({ default: m.CustomFieldsManagement }))
);
const AuditLogs = React.lazy(() =>
  import("@/components/settings/AuditLogs").then((m) => ({ default: m.AuditLogs }))
);
const RecentlyDeleted = React.lazy(() =>
  import("@/components/settings/RecentlyDeleted").then((m) => ({ default: m.RecentlyDeleted }))
);

const TabHeaderSkeleton = ({ withAction = false }: { withAction?: boolean }) => (
  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
    <div className="space-y-2">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
    {withAction && <Skeleton className="h-8 w-32 rounded-md shrink-0" />}
  </div>
);

const TableTabSkeleton = ({
  withMetrics = false,
  withAction = false,
  rows = 4,
}: {
  withMetrics?: boolean;
  withAction?: boolean;
  rows?: number;
}) => (
  <div className="space-y-6">
    <TabHeaderSkeleton withAction={withAction} />

    {withMetrics && (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-border">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card px-4 py-3 space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-10" />
          </div>
        ))}
      </div>
    )}

    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <Skeleton className="h-9 w-56 rounded-lg" />
      <Skeleton className="h-9 w-full sm:w-64 rounded-md" />
    </div>

    <Card className="py-0 gap-0 overflow-hidden">
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Skeleton className="size-8 rounded-full shrink-0" />
              <div className="space-y-1.5 min-w-0 flex-1">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-5 w-16 rounded-md shrink-0" />
            <Skeleton className="hidden sm:block h-8 w-20 rounded-md shrink-0" />
          </div>
        ))}
      </div>
    </Card>
  </div>
);

const BrandingTabSkeleton = () => (
  <div className="space-y-6">
    <TabHeaderSkeleton withAction />
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {[1, 2].map((i) => (
        <Card key={i} className="p-6 space-y-5">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-60 max-w-full" />
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-24 w-full rounded-md" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  </div>
);

const CustomFieldsTabSkeleton = () => (
  <div className="space-y-6">
    <TabHeaderSkeleton withAction />
    <Card className="py-0 gap-0 overflow-hidden">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Skeleton className="h-9 w-64 max-w-full rounded-lg" />
        <Skeleton className="h-9 w-full sm:w-56 rounded-md" />
      </div>
      <div className="divide-y divide-border">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
        ))}
      </div>
    </Card>
  </div>
);

type SettingsTab =
  | "info"
  | "branding"
  | "templates"
  | "plans"
  | "members"
  | "custom-fields"
  | "audit-logs"
  | "recently-deleted";

export function OrganizationSettings() {
  const {
    currentOrganization,
    updateOrganization,
    fetchOrganizations,
    setCurrentOrganization,
    organizations,
    user,
    updateCurrentOrgPlan,
  } = useAuth();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getInitialTab = (): SettingsTab => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("tab");
      if (p === "branding") return "branding";
      if (p === "templates" || p === "invoices") return "templates";
      if (p === "plans" || p === "billing") return "plans";
      if (p === "members" || p === "team") return "members";
      if (p === "custom-fields" || p === "custom_fields") return "custom-fields";
      if (p === "audit-logs" || p === "audit") return "audit-logs";
      if (p === "recently-deleted" || p === "trash") return "recently-deleted";
      if (p === "info" || p === "general") return "info";
    }
    return "info";
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>(getInitialTab);

  const canEdit = ["owner", "admin"].includes(currentOrganization?.role || "");
  const isOwner = currentOrganization?.role === "owner";

  // Invoice Templates (Per-Organization)
  const [defaultTemplate, setDefaultTemplate] = useState(() => {
    if (typeof window !== "undefined") {
      const orgKey = currentOrganization?.id ? `accountiva_template_${currentOrganization.id}` : null;
      return (orgKey && localStorage.getItem(orgKey)) || localStorage.getItem("accountiva_template") || "standard";
    }
    return "standard";
  });

  useEffect(() => {
    if (currentOrganization?.id && typeof window !== "undefined") {
      const saved =
        localStorage.getItem(`accountiva_template_${currentOrganization.id}`) ||
        localStorage.getItem("accountiva_template") ||
        "standard";
      setDefaultTemplate(saved);
    }
  }, [currentOrganization?.id]);

  const handleUpdateTemplate = (id: string) => {
    setDefaultTemplate(id);
    if (typeof window !== "undefined") {
      if (currentOrganization?.id) {
        localStorage.setItem(`accountiva_template_${currentOrganization.id}`, id);
      }
      localStorage.setItem("accountiva_template", id);
    }
    toast.success("Invoice template default updated for this workspace");
  };

  // Billing State (Per-Organization)
  const [isBillingMonthly, setIsBillingMonthly] = useState(true);
  const [isSwitchingPlan, setIsSwitchingPlan] = useState(false);

  const isPlanActive = (planId: string) => {
    const currentOrgPlan =
      currentOrganization?.plan ||
      (currentOrganization?.plan_id === "00000000-0000-0000-0000-000000000002" ? "pro" : "free");
    if (planId === "free") return currentOrgPlan === "free";
    if (planId === "pro") return currentOrgPlan === "pro";
    return false;
  };

  const handlePlanUpgrade = async (planId: string) => {
    if (isPlanActive(planId)) return;

    if (planId === "free") {
      toast.info("Plan Downgrade", {
        description:
          "Your Pro subscription will automatically transition to Free Starter at the end of your paid billing period.",
      });
      return;
    }

    try {
      setIsSwitchingPlan(true);
      const { data: orderData } = await api.post("/billing/create-order", {
        billingCycle: isBillingMonthly ? "monthly" : "yearly",
      });

      if (!orderData?.orderId || !orderData?.keyId) {
        throw new Error("Payment session was not created.");
      }

      await openRazorpayCheckout({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Accountiva",
        description: `Accountiva Pro Plan (${isBillingMonthly ? "Monthly" : "Annual"}) for ${currentOrganization?.name || "Workspace"}`,
        prefill: {
          name: user?.name || currentOrganization?.name || "",
          email: user?.email || "",
        },
        onSuccess: async (response) => {
          try {
            const verifyRes = await api.post("/billing/verify-payment", {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });

            if (verifyRes.data?.success) {
              updateCurrentOrgPlan({
                plan: "pro",
                plan_id: "00000000-0000-0000-0000-000000000002",
                plan_expires_at: verifyRes.data.expiresAt,
                billing_cycle: verifyRes.data.billingCycle,
              });
              toast.success("🎉 Welcome to Accountiva Pro!", {
                description: `${currentOrganization?.name || "Workspace"} has been upgraded successfully.`,
              });
              await fetchOrganizations();
            }
          } catch (verifyErr: any) {
            console.error("[Billing] Payment verification failed:", verifyErr);
            toast.error(verifyErr.response?.data?.error || "Payment verification failed");
          }
        },
        onDismiss: () => {
          toast.info("Payment window was closed.");
        },
      });
    } catch (err: any) {
      console.error("Plan upgrade error:", err);
      toast.error(err.response?.data?.error || err.message || "Payment initiation failed");
    } finally {
      setIsSwitchingPlan(false);
    }
  };

  const plans = [
    {
      id: "free",
      name: "Free Starter",
      priceMonthly: 0,
      priceAnnually: 0,
      description: "Essential invoicing tools for growing your business.",
      features: [
        { text: "Invoices & Estimates", included: true },
        { text: "Credit Notes & Refunds", included: true },
        { text: "Customer & Product Catalog", included: true },
        { text: "Multi-Currency Invoicing", included: true },
        { text: "Multiple Invoice Templates", included: true },
        { text: "Direct Email Invoicing", included: true },
        { text: "CSV & JSON Data Exports", included: true },
        { text: "5 GSTIN Fetches included", included: true },
        { text: "Multiple Users", included: false },
        { text: "Watermark Removal", included: false },
        { text: "Custom Fields", included: false },
      ],
    },
    {
      id: "pro",
      name: "Professional",
      priceMonthly: 199,
      priceAnnually: 1999,
      description: "Complete power and automation for your entire team.",
      popular: true,
      features: [
        { text: "Invoices & Estimates", included: true },
        { text: "Credit Notes & Refunds", included: true },
        { text: "Customer & Product Catalog", included: true },
        { text: "Multi-Currency Invoicing", included: true },
        { text: "Multiple Invoice Templates", included: true },
        { text: "Direct Email Invoicing", included: true },
        { text: "CSV & JSON Data Exports", included: true },
        { text: "Unlimited GSTIN Auto-Fetching", included: true },
        { text: "Multiple Users", included: true },
        { text: "Watermark Removal", included: true },
        { text: "Custom Fields", included: true },
      ],
    },
  ];

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    gstin: "",
    is_gst_registered: false,
    address: "",
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isFetchingGst, setIsFetchingGst] = useState(false);

  // Default Org State
  const [defaultOrgId, setDefaultOrgId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("accountiva_default_org_id");
    }
    return null;
  });

  const isDefaultOrg = defaultOrgId === currentOrganization?.id;

  // Delete Org State
  const [isDeleteOrgModalOpen, setIsDeleteOrgModalOpen] = useState(false);
  const [isDeletingOrg, setIsDeletingOrg] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");

  const syncFormData = () => {
    if (currentOrganization) {
      setFormData({
        name: currentOrganization.name || "",
        gstin: currentOrganization.gstin || "",
        is_gst_registered: Boolean(currentOrganization.is_gst_registered),
        address: currentOrganization.address || "",
      });
      setLogoFile(null);
      if (logoPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreview);
      }
      setLogoPreview(null);
    }
  };

  useEffect(() => {
    syncFormData();
  }, [currentOrganization?.id]);

  const hasFormChanges = useMemo(() => {
    if (!currentOrganization) return false;
    if (logoFile) return true;
    return (
      formData.name !== (currentOrganization.name || "") ||
      formData.gstin !== (currentOrganization.gstin || "") ||
      formData.is_gst_registered !== Boolean(currentOrganization.is_gst_registered) ||
      formData.address !== (currentOrganization.address || "")
    );
  }, [formData, logoFile, currentOrganization]);

  const handleSelectTab = (tabId: SettingsTab) => {
    setActiveTab(tabId);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tabId);
    window.history.replaceState({}, "", url.toString());
  };

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setLogoFile(file);
      if (logoPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreview);
      }
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleFetchGst = async () => {
    if (!formData.gstin.trim()) return;
    try {
      setIsFetchingGst(true);
      const res = await api.get(`/customers/gstin/${formData.gstin.trim()}`);
      if (res.data) {
        setFormData((prev) => ({
          ...prev,
          name: res.data.name || prev.name,
          address: res.data.address || prev.address,
        }));
        toast.success("Business details retrieved from GSTIN");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Invalid GSTIN or lookup failed");
    } finally {
      setIsFetchingGst(false);
    }
  };

  const handleDiscardChanges = () => {
    syncFormData();
    toast.info("Changes discarded");
  };

  const handleSaveProfile = async () => {
    if (!canEdit || !currentOrganization) return;
    if (!formData.name.trim()) {
      toast.error("Organization name cannot be empty");
      return;
    }

    setIsSavingProfile(true);
    try {
      const data = new FormData();
      data.append("name", formData.name.trim());
      data.append("gstin", formData.gstin.trim());
      data.append("is_gst_registered", String(formData.is_gst_registered));
      data.append("address", formData.address.trim());

      if (logoFile) {
        data.append("logo", logoFile);
      }

      await updateOrganization(currentOrganization.id, data);
      toast.success("Workspace profile updated successfully");
      setLogoFile(null);
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to update workspace profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const toggleDefaultOrg = () => {
    if (!currentOrganization) return;
    if (isDefaultOrg) {
      localStorage.removeItem("accountiva_default_org_id");
      setDefaultOrgId(null);
      toast.success("Default workspace preference removed");
    } else {
      localStorage.setItem("accountiva_default_org_id", currentOrganization.id);
      setDefaultOrgId(currentOrganization.id);
      toast.success(`${currentOrganization.name} is now your default workspace`);
    }
  };

  const handleDeleteOrganization = async () => {
    if (!currentOrganization) return;
    if (deleteConfirmName.trim() !== currentOrganization.name.trim()) {
      toast.error("Organization name does not match");
      return;
    }

    setIsDeletingOrg(true);
    try {
      await api.delete(`/organizations/${currentOrganization.id}`);
      if (localStorage.getItem("accountiva_default_org_id") === currentOrganization.id) {
        localStorage.removeItem("accountiva_default_org_id");
      }
      toast.success("Organization deleted successfully");
      setIsDeleteOrgModalOpen(false);

      await fetchOrganizations();
      const remaining = organizations.filter((o) => o.id !== currentOrganization.id);
      if (remaining.length > 0) {
        setCurrentOrganization(remaining[0]);
        navigate({ to: "/dashboard" });
      } else {
        setCurrentOrganization(null);
        navigate({ to: "/onboarding" });
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to delete organization");
    } finally {
      setIsDeletingOrg(false);
    }
  };

  const settingsSections = useMemo(() => {
    const sections: { id: SettingsTab; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
      { id: "info", icon: Building2, label: "General" },
      { id: "branding", icon: Palette, label: "Branding" },
      { id: "templates", icon: Receipt, label: "Invoice Templates" },
      { id: "plans", icon: CreditCard, label: "Plans & Billing" },
      { id: "members", icon: Users, label: "Team & Invites" },
    ];
    if (canEdit) {
      sections.push({ id: "custom-fields", icon: SlidersHorizontal, label: "Custom Fields" });
      sections.push({ id: "audit-logs", icon: ShieldCheck, label: "Audit Logs" });
    }
    sections.push({ id: "recently-deleted", icon: Trash2, label: "Recently Deleted" });
    return sections;
  }, [canEdit]);

  const activeAvatarSrc =
    logoPreview ||
    currentOrganization?.small_logo_url ||
    currentOrganization?.logo_url;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 md:px-8 flex flex-col h-full overflow-hidden min-h-0">
      {/* Header */}
      <div className="pt-5 pb-4 shrink-0 border-b border-border">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Organization Settings
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage your workspace profile, tax configuration, branding assets, and team collaboration.
            </p>
          </div>
        </div>
      </div>

      {/* Body with sidebar navigation & content */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden md:gap-8 pt-6 min-h-0">
        {/* Tab Navigation */}
        <nav className="shrink-0 flex gap-1 pb-3 md:pb-0 overflow-x-auto md:w-52 md:flex-col md:space-y-0.5 scrollbar-hide border-b md:border-b-0 border-border">
          {settingsSections.map((section) => {
            const Icon = section.icon;
            const isActive = activeTab === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => handleSelectTab(section.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span className="whitespace-nowrap">{section.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto pb-10 pr-2 -mr-2 min-h-0 custom-scrollbar">
          <div className="space-y-6 max-w-4xl">
            {/* General Tab (Workspace Profile) */}
            {activeTab === "info" && (
              <div className="space-y-6">
                {/* Card 1: Workspace Profile */}
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-5 md:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <CardTitle className="text-base font-semibold text-foreground">
                        Workspace Profile
                      </CardTitle>
                      <CardDescription className="text-sm text-muted-foreground mt-0.5">
                        Update your organization display name, tax registration status, and official business address.
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSelectTab("branding")}
                      className="shrink-0 self-start sm:self-auto"
                    >
                      <Palette className="size-3.5" />
                      <span>Branding</span>
                      <ArrowUpRight className="size-3 opacity-60" />
                    </Button>
                  </CardHeader>

                  <CardContent className="p-5 md:p-6 space-y-6">
                    {/* Profile Identity Banner */}
                    <div className="rounded-lg border border-border bg-muted/30 p-4 md:p-5 flex flex-col sm:flex-row gap-4 md:gap-5 items-center sm:items-start">
                      {/* Avatar with Hover Trigger */}
                      <div className="relative group shrink-0">
                        <div
                          className={`w-18 h-18 md:w-20 md:h-20 rounded-lg border border-border overflow-hidden bg-background flex items-center justify-center relative ${
                            canEdit ? "cursor-pointer" : ""
                          }`}
                          onClick={() => canEdit && fileInputRef.current?.click()}
                        >
                          {activeAvatarSrc ? (
                            <img
                              src={activeAvatarSrc}
                              alt={currentOrganization?.name || "Organization Logo"}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Building2 className="w-8 h-8 text-muted-foreground" />
                          )}

                          {canEdit && (
                            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white">
                              <Camera className="w-4 h-4 mb-0.5" />
                              <span className="text-[10px] font-medium">Change</span>
                            </div>
                          )}
                        </div>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-primary text-primary-foreground rounded-md shadow-xs transition-colors hover:bg-primary/90 z-10 cursor-pointer"
                            title="Upload workspace logo"
                          >
                            <Camera className="w-3 h-3" />
                          </button>
                        )}
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={handleLogoChange}
                        />
                      </div>

                      {/* Identity Details & Badges */}
                      <div className="flex-1 min-w-0 text-center sm:text-left">
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <h2 className="text-lg md:text-xl font-semibold tracking-tight text-foreground leading-tight truncate">
                            {formData.name.trim() || currentOrganization?.name || "Workspace"}
                          </h2>
                          {hasFormChanges && (
                            <Badge variant="warning" size="sm">Unsaved</Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2.5">
                          {/* Role Badge */}
                          <Badge
                            variant={
                              currentOrganization?.role === "owner"
                                ? "warning"
                                : currentOrganization?.role === "admin"
                                ? "info"
                                : "secondary"
                            }
                            size="sm"
                            className="capitalize"
                          >
                            {currentOrganization?.role === "owner" ? (
                              <Crown className="size-3" />
                            ) : currentOrganization?.role === "admin" ? (
                              <ShieldCheck className="size-3" />
                            ) : (
                              <User className="size-3" />
                            )}
                            <span>{currentOrganization?.role || "Member"}</span>
                          </Badge>

                          {/* Created Date Badge */}
                          <Badge variant="secondary" size="sm" className="text-muted-foreground font-normal">
                            <Calendar className="size-3" />
                            <span>
                              {currentOrganization?.created_at
                                ? new Date(currentOrganization.created_at).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "Recently"}
                            </span>
                          </Badge>

                          {/* GST Status Badge */}
                          <Badge variant={formData.is_gst_registered ? "success" : "warning"} size="sm">
                            {formData.is_gst_registered ? (
                              <CheckCircle2 className="size-3" />
                            ) : (
                              <Info className="size-3" />
                            )}
                            <span>{formData.is_gst_registered ? "GST Registered" : "Unregistered"}</span>
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* Form Grid */}
                    <div className="space-y-5">
                      {/* Workspace Name Field */}
                      <div className="space-y-2">
                        <Label htmlFor="org-name">
                          Workspace Display Name <span className="text-destructive">*</span>
                        </Label>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                          <Input
                            id="org-name"
                            value={formData.name}
                            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                            disabled={!canEdit}
                            placeholder="e.g. Acme Corporation"
                            className="pl-9"
                          />
                        </div>
                      </div>

                      {/* GST Registration Switch Container */}
                      <div className="rounded-lg border border-border p-4 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <Label className="cursor-pointer" htmlFor="gst-switch">
                            Registered under GST
                          </Label>
                          <p className="text-xs text-muted-foreground leading-normal">
                            Enable if this workspace operates as a registered tax entity under Goods and Services Tax.
                          </p>
                        </div>
                        <Switch
                          id="gst-switch"
                          checked={formData.is_gst_registered}
                          onCheckedChange={(val) => setFormData((prev) => ({ ...prev, is_gst_registered: val }))}
                          disabled={!canEdit}
                        />
                      </div>

                      {/* GSTIN Input with Auto-Fetch */}
                      {formData.is_gst_registered && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="org-gstin">
                              GSTIN (Tax Identification Number) <span className="text-destructive">*</span>
                            </Label>
                            <span className="text-xs text-muted-foreground">15 characters</span>
                          </div>

                          <div className="relative">
                            <Receipt className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                            <Input
                              id="org-gstin"
                              value={formData.gstin}
                              onChange={(e) => setFormData((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                              disabled={!canEdit}
                              maxLength={15}
                              placeholder="22AAAAA0000A1Z5"
                              className="pl-9 pr-32 uppercase tabular-nums"
                            />
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={handleFetchGst}
                              disabled={isFetchingGst || !formData.gstin.trim() || !canEdit}
                              className="absolute right-1 top-1 h-7 text-xs"
                            >
                              {isFetchingGst ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Crown className="size-3" />
                              )}
                              {isFetchingGst ? "Fetching..." : "Fetch Details"}
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground leading-normal">
                            Click <strong className="text-foreground font-medium">Fetch Details</strong> to automatically retrieve and populate the legal entity name and registered address.
                          </p>
                        </div>
                      )}

                      {/* Business Address Field */}
                      <div className="space-y-2">
                        <Label htmlFor="org-address">Registered Business Address</Label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-3 size-4 text-muted-foreground pointer-events-none" />
                          <Textarea
                            id="org-address"
                            value={formData.address}
                            onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                            disabled={!canEdit}
                            placeholder="Building number, Street, City, State, and Postal Code"
                            rows={3}
                            className="pl-9 min-h-[88px]"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground leading-normal">
                          This address appears on generated tax invoices, estimates, and customer billing statements.
                        </p>
                      </div>
                    </div>
                  </CardContent>

                  {/* Card Footer with Inline Actions */}
                  <CardFooter className="p-4 md:px-6 border-t border-border bg-muted/30 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5 text-center sm:text-left">
                      <Info className="size-3.5 shrink-0" />
                      {canEdit ? (
                        <span>Changes will apply across all new invoices and workspace documents.</span>
                      ) : (
                        <span>You are viewing this workspace as a member. Contact an administrator to update settings.</span>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                        {hasFormChanges && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleDiscardChanges}
                            disabled={isSavingProfile}
                          >
                            <RotateCcw className="size-3.5" />
                            Discard
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSaveProfile}
                          disabled={!hasFormChanges || isSavingProfile}
                          loading={isSavingProfile}
                        >
                          {!isSavingProfile && <Check className="size-3.5" />}
                          <span>{isSavingProfile ? "Saving..." : "Save Changes"}</span>
                        </Button>
                      </div>
                    )}
                  </CardFooter>
                </Card>

                {/* Card 2: Default Workspace */}
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-5 md:p-6 border-b border-border">
                    <CardTitle className="text-base font-semibold text-foreground">
                      Default Workspace
                    </CardTitle>
                    <CardDescription className="text-sm text-muted-foreground mt-0.5">
                      Specify which workspace automatically loads when you sign in or launch Accountiva.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="p-5 md:p-6">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-lg border border-border">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center text-foreground shrink-0">
                          <BookmarkCheck className="size-5" />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h4 className="font-medium text-sm text-foreground">Launch on Startup</h4>
                          <p className="text-xs text-muted-foreground leading-normal">
                            {isDefaultOrg
                              ? "This workspace is currently configured to load automatically on sign-in."
                              : "Make this workspace load automatically instead of the last active organization."}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <Badge variant={isDefaultOrg ? "default" : "secondary"} size="sm">
                          {isDefaultOrg && <Check className="size-3" />}
                          {isDefaultOrg ? "Default" : "Standard"}
                        </Badge>
                        <Switch
                          checked={isDefaultOrg}
                          onCheckedChange={toggleDefaultOrg}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Card 3: Danger Zone (Delete Workspace) */}
                {isOwner && (
                  <Card className="border-destructive/30 overflow-hidden py-0 gap-0">
                    <CardHeader className="p-5 md:p-6 border-b border-destructive/20 bg-destructive/5">
                      <CardTitle className="text-base font-semibold text-destructive flex items-center gap-2">
                        <AlertTriangle className="size-4" />
                        Delete Organization
                      </CardTitle>
                      <CardDescription className="text-sm text-muted-foreground mt-0.5">
                        Permanently delete this organization, including all associated invoices, transactions, customer records, and team memberships.
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="p-5 md:p-6">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-lg border border-destructive/20">
                        <div className="space-y-0.5 text-center sm:text-left">
                          <h4 className="font-medium text-sm text-foreground">Confirm Permanent Removal</h4>
                          <p className="text-xs text-muted-foreground leading-normal">
                            This action requires owner privileges and cannot be reversed or undone.
                          </p>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setIsDeleteOrgModalOpen(true)}
                          className="shrink-0"
                        >
                          <Trash2 className="size-3.5" />
                          Delete Workspace
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Branding Tab */}
            {activeTab === "branding" && (
              <React.Suspense fallback={<BrandingTabSkeleton />}>
                <OrganizationBrandingSettings />
              </React.Suspense>
            )}

            {/* Invoice Templates Section */}
            {activeTab === "templates" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-5 md:p-6 border-b border-border text-left">
                    <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                      <Receipt className="size-4 text-muted-foreground" />
                      <span>Invoice Template Selection</span>
                    </CardTitle>
                    <CardDescription className="text-sm text-muted-foreground mt-0.5">
                      Select the default visual PDF template for generated invoices and estimates in{" "}
                      {currentOrganization?.name || "this workspace"}.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { id: "standard", name: "Template 1", desc: "Professional & Classic" },
                        { id: "modern", name: "Template 2", desc: "Sleek & Contemporary" },
                        { id: "minimal", name: "Template 3", desc: "Simple & Minimal" },
                        { id: "premium", name: "Template 4", desc: "Elegant & Sophisticated" },
                        { id: "bw-minimalist", name: "Template 5", desc: "Black & White Minimalist" },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleUpdateTemplate(t.id)}
                          className={cn(
                            "p-4 rounded-lg border text-left space-y-3 transition-colors group cursor-pointer",
                            defaultTemplate === t.id
                              ? "border-primary bg-accent/50 ring-1 ring-ring"
                              : "border-border bg-card hover:bg-muted/40"
                          )}
                        >
                          <div className="w-full aspect-[4/3] bg-muted/30 rounded-md border border-border flex flex-col items-center justify-center gap-2 overflow-hidden relative">
                            {t.id === "standard" && (
                              <div className="w-full h-full p-4 flex flex-col">
                                <div className="w-10 h-2 rounded-full bg-muted-foreground/20 mb-1" />
                                <div className="w-6 h-1 rounded-full bg-muted-foreground/10 mb-6" />
                                <div className="space-y-2 mt-auto">
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                  <div className="w-3/4 h-1 rounded-full bg-muted-foreground/5" />
                                </div>
                              </div>
                            )}
                            {t.id === "modern" && (
                              <div className="w-full h-full flex flex-col">
                                <div className="w-full h-1/3 bg-muted-foreground/10 p-3">
                                  <div className="w-8 h-2 rounded-full bg-muted-foreground/20" />
                                </div>
                                <div className="p-3 space-y-2">
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                  <div className="w-2/3 h-1 rounded-full bg-muted-foreground/5" />
                                </div>
                              </div>
                            )}
                            {t.id === "minimal" && (
                              <div className="w-full h-full p-6 flex flex-col items-center text-center">
                                <div className="size-8 rounded-full bg-muted-foreground/10 mb-2" />
                                <div className="w-full space-y-1">
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                </div>
                              </div>
                            )}
                            {t.id === "premium" && (
                              <div className="w-full h-full border-4 border-muted-foreground/10 p-4 flex flex-col">
                                <div className="flex justify-between mb-6">
                                  <div className="size-8 bg-muted-foreground/20 rounded" />
                                  <div className="w-12 h-2 bg-muted-foreground/10 rounded" />
                                </div>
                                <div className="space-y-2">
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                  <div className="w-full h-1 rounded-full bg-muted-foreground/5" />
                                </div>
                              </div>
                            )}
                            {t.id === "bw-minimalist" && (
                              <div className="w-full h-full border border-foreground/20 p-4 flex flex-col">
                                <div className="flex items-center justify-between pb-2 border-b border-foreground/20 mb-4">
                                  <div className="w-10 h-2 bg-foreground/70" />
                                  <div className="w-8 h-1.5 bg-foreground/30" />
                                </div>
                                <div className="space-y-2 mt-auto">
                                  <div className="w-full h-1 bg-foreground/20" />
                                  <div className="w-5/6 h-1 bg-foreground/15" />
                                  <div className="w-2/3 h-1 bg-foreground/15" />
                                </div>
                              </div>
                            )}

                            {defaultTemplate === t.id && (
                              <div className="absolute inset-0 bg-primary/5 flex items-center justify-center">
                                <Check className="size-7 text-primary opacity-70" />
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-medium text-sm text-foreground">{t.name}</span>
                              <p className="text-xs text-muted-foreground mt-0.5">{t.desc}</p>
                            </div>
                            {defaultTemplate === t.id && (
                              <div className="size-4 rounded-full bg-primary flex items-center justify-center">
                                <div className="size-1.5 rounded-full bg-primary-foreground" />
                              </div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Plans & Billing Section */}
            {activeTab === "plans" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-5 md:p-6 border-b border-border text-left">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="grid gap-1">
                        <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                          <CreditCard className="size-4 text-muted-foreground" />
                          <span>Subscription Plans &amp; Billing</span>
                          {currentOrganization?.name && (
                            <Badge variant="secondary" size="sm" className="font-normal">
                              {currentOrganization.name}
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription className="text-sm text-muted-foreground">
                          Subscription plans and entitlements are managed per-organization. All members in{" "}
                          {currentOrganization?.name || "this workspace"} share plan benefits.
                        </CardDescription>
                      </div>

                      {/* Billing Cycle Toggle */}
                      <Tabs
                        value={isBillingMonthly ? "monthly" : "annual"}
                        onValueChange={(value) => setIsBillingMonthly(value === "monthly")}
                        className="self-start md:self-auto"
                      >
                        <TabsList>
                          <TabsTrigger value="monthly" className="text-xs px-3">
                            Monthly
                          </TabsTrigger>
                          <TabsTrigger value="annual" className="text-xs px-3 gap-1.5">
                            <span>Annual</span>
                            <Badge variant="secondary" size="sm" className="px-1.5 py-0 text-[10px]">
                              -16%
                            </Badge>
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto text-left">
                      {plans.map((plan) => {
                        const isCurrent = isPlanActive(plan.id);

                        return (
                          <div
                            key={plan.id}
                            className={cn(
                              "relative flex flex-col p-6 rounded-xl border transition-colors",
                              isCurrent
                                ? "border-primary bg-accent/30"
                                : "border-border bg-card"
                            )}
                          >
                            {plan.popular && (
                              <Badge className="absolute top-4 right-4" size="sm">
                                Most Popular
                              </Badge>
                            )}

                            <div className="mb-4">
                              <h3 className="text-base font-semibold text-foreground">{plan.name}</h3>
                              <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
                            </div>

                            <div className="mb-6">
                              <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                                ₹{isBillingMonthly ? plan.priceMonthly : plan.priceAnnually}
                              </span>
                              <span className="text-sm text-muted-foreground ml-1">
                                /{isBillingMonthly ? "month" : "year"}
                              </span>
                            </div>

                            <ul className="space-y-2.5 mb-8 flex-1">
                              {plan.features.map((feat, fIdx) => (
                                <li
                                  key={fIdx}
                                  className={cn(
                                    "flex items-center gap-2 text-sm",
                                    feat.included ? "text-foreground" : "text-muted-foreground/60 line-through"
                                  )}
                                >
                                  <Check
                                    className={cn(
                                      "size-4 shrink-0",
                                      feat.included ? "text-foreground" : "text-muted-foreground/40"
                                    )}
                                  />
                                  <span>{feat.text}</span>
                                </li>
                              ))}
                            </ul>

                            <Button
                              type="button"
                              disabled={isCurrent || isSwitchingPlan || !canEdit}
                              variant={isCurrent ? "outline" : "default"}
                              loading={isSwitchingPlan && plan.id === "pro"}
                              className="w-full"
                              onClick={() => handlePlanUpgrade(plan.id)}
                            >
                              {isCurrent ? (
                                <span className="flex items-center gap-1.5">
                                  <Check className="size-4" />
                                  Active Plan
                                </span>
                              ) : !canEdit ? (
                                "Owner Only"
                              ) : plan.priceMonthly >
                                (plans.find((p) => isPlanActive(p.id))?.priceMonthly || 0) ? (
                                `Upgrade to ${plan.name}`
                              ) : (
                                `Switch to ${plan.name}`
                              )}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Team & Invites Tab */}
            {activeTab === "members" && (
              <React.Suspense fallback={<TableTabSkeleton withMetrics withAction rows={4} />}>
                <MemberManagement />
              </React.Suspense>
            )}

            {/* Custom Fields Tab */}
            {activeTab === "custom-fields" && canEdit && (
              <React.Suspense fallback={<CustomFieldsTabSkeleton />}>
                <CustomFieldsManagement />
              </React.Suspense>
            )}

            {/* Audit Logs Tab */}
            {activeTab === "audit-logs" && canEdit && (
              <React.Suspense fallback={<TableTabSkeleton rows={5} />}>
                <AuditLogs />
              </React.Suspense>
            )}

            {/* Recently Deleted Tab */}
            {activeTab === "recently-deleted" && (
              <React.Suspense fallback={<TableTabSkeleton rows={4} />}>
                <RecentlyDeleted key={`${currentOrganization?.id || "default"}-recently-deleted`} />
              </React.Suspense>
            )}
          </div>
        </div>
      </div>

      {/* Delete Organization Confirmation Modal */}
      <Dialog open={isDeleteOrgModalOpen} onOpenChange={setIsDeleteOrgModalOpen}>
        <DialogContent className="sm:max-w-[440px] p-0 overflow-hidden gap-0">
          <div className="p-6 border-b border-border">
            <DialogHeader className="flex flex-col items-center text-center">
              <div className="size-10 rounded-full bg-destructive/12 text-destructive flex items-center justify-center mb-3 mx-auto">
                <AlertTriangle className="size-5" />
              </div>
              <DialogTitle>Delete Organization</DialogTitle>
              <DialogDescription className="mt-1">
                You are about to permanently delete{" "}
                <span className="text-foreground font-medium">&quot;{currentOrganization?.name}&quot;</span>.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-md bg-destructive/10">
              <AlertTriangle className="size-4 text-destructive shrink-0 mt-0.5" />
              <div className="text-xs text-destructive leading-relaxed space-y-1">
                <p>
                  All financial ledgers, tax invoices, customer lists, and member associations within this workspace will be permanently erased.
                </p>
                {organizations.length <= 1 && (
                  <p className="font-semibold">
                    Since this is your only workspace, you will be redirected to onboarding to create or join a new workspace.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="delete-org-confirm">
                Type <span className="font-semibold">&quot;{currentOrganization?.name}&quot;</span> to confirm
              </Label>
              <Input
                id="delete-org-confirm"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={currentOrganization?.name}
              />
            </div>
          </div>

          <DialogFooter className="px-6 py-4 bg-muted/30 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteOrgModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDeleteOrganization}
              loading={isDeletingOrg}
              disabled={isDeletingOrg || deleteConfirmName.trim() !== currentOrganization?.name}
            >
              {!isDeletingOrg && <Trash2 className="size-3.5" />}
              {isDeletingOrg ? "Deleting..." : "Delete Workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
