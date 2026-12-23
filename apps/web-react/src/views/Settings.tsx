import React, { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  User,
  Bell,
  Palette,
  Shield,
  Sun,
  Moon,
  Laptop,
  Building2,
  Mail,
  Camera,
  Loader2,
  Check,
  Globe,
  Hash,
  ArrowRight,
} from "lucide-react";
import api from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { useTheme, ACCENT_COLORS, Theme, AccentColor } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n, LocaleCode } from "@/i18n";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type SettingsTab = "Account" | "Notifications" | "Display" | "Security";

interface NumberingSequenceItem {
  module: "customers" | "vendors" | "items";
  prefix: string;
  nextNumber: number;
  padding: number;
  enabled: boolean;
  preview?: string;
}

export function Settings() {
  const { theme, accentColor, setTheme, setAccentColor } = useTheme();
  const { user, profile } = useAuth();

  const getInitialTab = (): SettingsTab => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
      if (tab === "appearance" || tab === "display") return "Display";
      if (tab === "notifications") return "Notifications";
      if (tab === "security") return "Security";
    }
    return "Account";
  };

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
    if (tab === "organization") {
      window.location.replace("/organization-settings");
    } else if (tab === "billing" || tab === "plans") {
      window.location.replace("/organization-settings?tab=plans");
    } else if (tab === "invoices" || tab === "templates") {
      window.location.replace("/organization-settings?tab=templates");
    }
  }, []);

  const [activeTab, setActiveTab] = useState<SettingsTab>(getInitialTab);

  // Profile Form
  const [fullName, setFullName] = useState(profile?.full_name || user?.name || "");
  const [profilePictureUrl, setProfilePictureUrl] = useState(profile?.profile_picture || "");
  const [profilePreviewUrl, setProfilePreviewUrl] = useState<string | null>(profile?.profile_picture || null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile?.full_name) {
      setFullName(profile.full_name);
    } else if (user?.name) {
      setFullName(user.name);
    }
    if (profile?.profile_picture) {
      setProfilePictureUrl(profile.profile_picture);
      setProfilePreviewUrl(profile.profile_picture);
    }
  }, [profile, user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please upload a valid image (JPEG, PNG, or WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile picture must be under 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProfilePreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!fullName.trim()) {
      toast.error("Full name is required");
      return;
    }

    setIsSavingProfile(true);
    try {
      try {
        await api.put("/profile", { fullName: fullName.trim() });
      } catch {
        if ((authClient as any)?.updateUser) {
          await (authClient as any).updateUser({ name: fullName.trim() });
        }
      }
      toast.success("Profile updated successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Notification Preferences
  const [weeklyReport, setWeeklyReport] = useState(true);
  const [isUpdatingPrefs, setIsUpdatingPrefs] = useState(false);

  useEffect(() => {
    api
      .get("/notifications/preferences")
      .then(({ data }) => {
        if (data && typeof data.weekly_report === "boolean") {
          setWeeklyReport(data.weekly_report);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleWeeklyReport = async (val: boolean) => {
    setWeeklyReport(val);
    setIsUpdatingPrefs(true);
    try {
      await api.put("/notifications/preferences", { weekly_report: val });
      toast.success("Notification preferences updated");
    } catch {
      toast.error("Failed to update preferences");
      setWeeklyReport(!val);
    } finally {
      setIsUpdatingPrefs(false);
    }
  };

  // Record Numbering
  const [sequences, setSequences] = useState<NumberingSequenceItem[]>([
    { module: "customers", prefix: "CUST-", nextNumber: 1, padding: 4, enabled: true, preview: "CUST-0001" },
    { module: "items", prefix: "ITEM-", nextNumber: 1, padding: 4, enabled: true, preview: "ITEM-0001" },
  ]);
  const [isLoadingSequences, setIsLoadingSequences] = useState(false);
  const [savingSequenceModule, setSavingSequenceModule] = useState<string | null>(null);

  useEffect(() => {
    setIsLoadingSequences(true);
    api
      .get("/organizations/numbering-sequences")
      .then(({ data }) => {
        if (Array.isArray(data) && data.length > 0) {
          setSequences(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsLoadingSequences(false);
      });
  }, []);

  const handleSaveSequence = async (seq: NumberingSequenceItem) => {
    setSavingSequenceModule(seq.module);
    try {
      const { data } = await api.put(`/organizations/numbering-sequences/${seq.module}`, {
        prefix: seq.prefix,
        nextNumber: Number(seq.nextNumber),
        padding: Number(seq.padding),
        enabled: seq.enabled,
      });
      setSequences((prev) => prev.map((s) => (s.module === seq.module ? data || s : s)));
      toast.success(`${seq.module.toUpperCase()} numbering sequence updated`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to save sequence");
    } finally {
      setSavingSequenceModule(null);
    }
  };

  // Language state & i18n
  const { locale: selectedLanguage, setLocale } = useI18n();

  const handleLanguageChange = (code: string, name: string) => {
    setLocale(code as LocaleCode);
    let msg = `Language updated to ${name}`;
    if (code === "hi") msg = "भाषा हिन्दी में बदली गई";
    else if (code === "es") msg = "Idioma cambiado a Español";
    else if (code === "ar") msg = "تم تغيير اللغة إلى العربية";
    toast.success(msg);
  };

  const settingsSections = [
    { id: "Account" as SettingsTab, icon: User, label: "Account" },
    { id: "Notifications" as SettingsTab, icon: Bell, label: "Notifications" },
    { id: "Display" as SettingsTab, icon: Palette, label: "Display" },
    { id: "Security" as SettingsTab, icon: Shield, label: "Security" },
  ];

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 md:px-8 flex flex-col h-full overflow-hidden min-h-0">
      {/* Header (Fixed) */}
      <div className="pt-5 pb-4 shrink-0 border-b border-border">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage your preferences, account details, and appearance
          </p>
        </div>
      </div>

      {/* Body with independent scroll */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden md:gap-8 pt-6 min-h-0">
        {/* Sidebar Navigation */}
        <nav className="shrink-0 flex gap-1 pb-3 md:pb-0 scrollbar-hide md:w-52 flex-row md:flex-col md:space-y-0.5 overflow-x-auto md:overflow-x-visible border-b md:border-b-0 border-border">
          {settingsSections.map((section) => {
            const Icon = section.icon;
            const isActive = activeTab === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveTab(section.id)}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left shrink-0 cursor-pointer",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="whitespace-nowrap">{section.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto pb-8 pt-4 md:pt-0 pr-2 -mr-2 min-h-0 custom-scrollbar">
          <div className="space-y-6 max-w-3xl">
            {/* Account Section */}
            {activeTab === "Account" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-6 border-b border-border">
                    <CardTitle className="text-base">
                      Personal Profile
                    </CardTitle>
                    <CardDescription>
                      Your identity and contact information across the platform.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
                      {/* Profile Picture Upload */}
                      <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/30 p-4 lg:flex-col lg:items-center lg:text-center">
                        <button
                          type="button"
                          className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card cursor-pointer"
                          aria-label="Upload profile picture"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <span className="flex size-20 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-foreground transition-colors group-hover:border-foreground/40">
                            {profilePreviewUrl ? (
                              <img
                                src={profilePreviewUrl}
                                alt="Profile avatar"
                                className="size-full object-cover"
                              />
                            ) : (
                              <span className="text-2xl font-semibold select-none">
                                {(fullName.trim().charAt(0) || user?.email?.charAt(0) || "U").toUpperCase()}
                              </span>
                            )}
                            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                              <Camera className="size-5 text-white" />
                            </span>
                          </span>
                          <span className="absolute -bottom-0.5 -right-0.5 flex size-7 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-xs">
                            <Camera className="size-3.5" />
                          </span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          className="hidden"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleFileChange}
                        />
                        <div className="min-w-0 space-y-1 text-left lg:text-center">
                          <h4 className="text-sm font-medium text-foreground">Profile Photo</h4>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            JPG, PNG or WebP under 5MB.
                          </p>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"
                          >
                            Change photo
                          </button>
                        </div>
                      </div>

                      <div className="grid min-w-0 gap-4 text-left">
                        <div className="grid gap-1.5">
                          <Label>
                            Public Name <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Your full name"
                          />
                        </div>

                        <div className="grid gap-1.5">
                          <Label>Email Address</Label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              value={user?.email || ""}
                              disabled
                              className="cursor-not-allowed bg-muted/50 pl-9 pr-20 text-muted-foreground disabled:opacity-100"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-success/25 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                              Linked
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Managed by your authentication provider.
                          </p>
                        </div>

                        <div className="flex items-center justify-end border-t border-border pt-4">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleUpdateProfile()}
                            loading={isSavingProfile}
                            disabled={
                              isSavingProfile ||
                              !fullName.trim() ||
                              fullName.trim() === (profile?.full_name || user?.name || "").trim()
                            }
                          >
                            <span>{isSavingProfile ? "Saving..." : "Save Changes"}</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Record Numbering Card */}
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-6 border-b border-border text-left">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Hash className="size-4 text-muted-foreground" />
                      <span>Record Numbering</span>
                    </CardTitle>
                    <CardDescription>
                      Configure automatic serial codes for customers, vendors, and products.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    {isLoadingSequences ? (
                      <div className="text-sm text-muted-foreground py-4 text-center">
                        Loading numbering sequences...
                      </div>
                    ) : (
                      sequences.map((sequence, idx) => {
                        const isSaving = savingSequenceModule === sequence.module;
                        const preview = `${sequence.prefix || ""}${String(
                          sequence.nextNumber || 1
                        ).padStart(Number(sequence.padding) || 4, "0")}`;

                        return (
                          <div
                            key={sequence.module}
                            className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto_auto] gap-3 items-end rounded-lg border border-border bg-muted/30 p-4 text-left"
                          >
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground capitalize">
                                {sequence.module} sequence
                              </Label>
                              <div className="text-sm text-foreground font-medium tabular-nums">
                                {preview || "Manual only"}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">
                                Prefix
                              </Label>
                              <Input
                                value={sequence.prefix}
                                onChange={(e) => {
                                  const val = e.target.value.toUpperCase();
                                  setSequences((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, prefix: val } : s))
                                  );
                                }}
                                className="uppercase tabular-nums"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">
                                Next No.
                              </Label>
                              <Input
                                type="number"
                                min={1}
                                value={sequence.nextNumber}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 1;
                                  setSequences((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, nextNumber: val } : s))
                                  );
                                }}
                                className="tabular-nums"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">
                                Digits
                              </Label>
                              <Input
                                type="number"
                                min={1}
                                max={12}
                                value={sequence.padding}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 4;
                                  setSequences((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, padding: val } : s))
                                  );
                                }}
                                className="tabular-nums"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">
                                Auto
                              </Label>
                              <div className="h-9 flex items-center">
                                <Switch
                                  checked={sequence.enabled}
                                  onCheckedChange={(val) => {
                                    setSequences((prev) =>
                                      prev.map((s, i) => (i === idx ? { ...s, enabled: val } : s))
                                    );
                                  }}
                                />
                              </div>
                            </div>

                            <Button
                              type="button"
                              onClick={() => handleSaveSequence(sequence)}
                              loading={isSaving}
                              size="sm"
                            >
                              <span>{isSaving ? "Saving..." : "Save"}</span>
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Notifications Section */}
            {activeTab === "Notifications" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-6 border-b border-border text-left">
                    <CardTitle className="text-base">
                      Notification Preferences
                    </CardTitle>
                    <CardDescription>
                      Configure automated reports and digest schedules.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30 border border-border">
                      <div className="space-y-0.5 pr-4 text-left">
                        <Label className="text-sm font-medium text-foreground">
                          Weekly Financial Summary Email
                        </Label>
                        <p className="text-xs text-muted-foreground leading-normal">
                          Receive automated Monday morning summaries of your organization&apos;s revenue and invoice statuses.
                        </p>
                      </div>
                      <Switch
                        checked={weeklyReport}
                        disabled={isUpdatingPrefs}
                        onCheckedChange={handleToggleWeeklyReport}
                      />
                    </div>

                    <div className="p-4 rounded-lg border border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5 text-left">
                        <span className="text-sm font-medium text-foreground block">
                          In-App Notification Center
                        </span>
                        <p className="text-xs text-muted-foreground">
                          Review workspace alerts, role invitations, and real-time updates.
                        </p>
                      </div>
                      <Link to="/notifications">
                        <Button variant="outline" size="sm" className="shrink-0">
                          <span>Open Notifications</span>
                          <ArrowRight className="size-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Display Section */}
            {activeTab === "Display" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-6 border-b border-border text-left">
                    <CardTitle className="text-base">
                      Display &amp; Interface Appearance
                    </CardTitle>
                    <CardDescription>
                      Customize how the application looks and feels across your devices.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 space-y-6 text-left">
                    {/* Theme Mode Selector */}
                    <div className="space-y-2.5">
                      <Label>Theme Mode</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {(["light", "dark", "system"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTheme(t)}
                            className={cn(
                              "p-3 rounded-lg border text-left space-y-2.5 transition-colors relative overflow-hidden cursor-pointer",
                              theme === t
                                ? "border-foreground bg-accent"
                                : "border-border bg-background hover:bg-muted/50"
                            )}
                          >
                            {t === "light" && (
                              <div className="w-full aspect-video bg-white rounded-md border border-border flex items-center justify-center">
                                <Sun className="size-5 text-neutral-900" />
                              </div>
                            )}
                            {t === "dark" && (
                              <div className="w-full aspect-video bg-neutral-950 rounded-md border border-neutral-800 flex items-center justify-center">
                                <Moon className="size-5 text-neutral-100" />
                              </div>
                            )}
                            {t === "system" && (
                              <div className="w-full aspect-video rounded-md border border-border flex relative overflow-hidden">
                                <div className="flex-1 bg-white" />
                                <div className="flex-1 bg-neutral-950" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div className="size-9 rounded-md bg-card border border-border flex items-center justify-center">
                                    <Laptop className="size-4 text-foreground" />
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between">
                              <span className="font-medium text-sm capitalize">{t}</span>
                              {theme === t && (
                                <div className="size-4 rounded-full bg-primary flex items-center justify-center">
                                  <div className="size-1.5 rounded-full bg-primary-foreground" />
                                </div>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Accent Color Selection */}
                    <div className="pt-6 border-t border-border space-y-3">
                      <div className="space-y-1">
                        <Label className="flex items-center gap-1.5">
                          <Palette className="size-4 text-muted-foreground" />
                          <span>Accent Color</span>
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Choose an accent color that coordinates with your brand identity.
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-2.5 p-2 rounded-lg border border-border bg-muted/30">
                        {ACCENT_COLORS.map((color) => (
                          <button
                            key={color.id}
                            type="button"
                            title={color.name}
                            aria-label={color.name}
                            onClick={() => setAccentColor(color.id)}
                            className={cn(
                              "relative flex items-center justify-center size-8 rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:scale-105 cursor-pointer",
                              accentColor === color.id
                                ? "ring-2 ring-offset-2 ring-offset-background ring-foreground"
                                : "opacity-85 hover:opacity-100"
                            )}
                            style={{ backgroundColor: color.colorHex }}
                          >
                            {accentColor === color.id && (
                              <Check className="size-4 text-white stroke-[2.5]" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Language Selection Grid */}
                    <div className="pt-6 border-t border-border space-y-3">
                      <div className="space-y-1">
                        <Label className="flex items-center gap-1.5">
                          <Globe className="size-4 text-muted-foreground" />
                          <span>Display Language</span>
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Set your preferred language for navigation, labels, and formatting.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                        {[
                          { code: "en", name: "English", flag: "🇺🇸" },
                          { code: "hi", name: "हिन्दी (Hindi)", flag: "🇮🇳" },
                          { code: "es", name: "Español (Spanish)", flag: "🇪🇸" },
                          { code: "ar", name: "العربية (Arabic)", flag: "🇸🇦" },
                        ].map((lang) => (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => handleLanguageChange(lang.code, lang.name)}
                            className={cn(
                              "flex items-center justify-between px-3 py-2 rounded-md border text-left transition-colors h-10 cursor-pointer",
                              selectedLanguage === lang.code
                                ? "border-foreground bg-accent"
                                : "border-border bg-background hover:bg-muted/50"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm">{lang.flag}</span>
                              <span className="font-medium text-sm">{lang.name}</span>
                            </div>
                            {selectedLanguage === lang.code && (
                              <div className="size-4 rounded-full bg-primary flex items-center justify-center">
                                <div className="size-1.5 rounded-full bg-primary-foreground" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Security Section */}
            {activeTab === "Security" && (
              <div className="space-y-6">
                <Card className="overflow-hidden py-0 gap-0">
                  <CardHeader className="p-6 border-b border-border text-left">
                    <CardTitle className="text-base">
                      Security &amp; Authentication
                    </CardTitle>
                    <CardDescription>
                      Manage password access and account protection settings.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3 text-left">
                    <Button
                      variant="outline"
                      onClick={() => toast.info("Password reset link sent to your registered email.")}
                      className="w-full justify-start"
                    >
                      Change Password
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => toast.warning("To delete your account, please contact team support.")}
                      className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      Delete Account
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
