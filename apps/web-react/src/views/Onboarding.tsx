import React, { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ArrowRight,
  UserPlus,
  ChevronLeft,
  LogOut,
  Globe,
  MapPin,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/Select";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { accountivaLogoUrl as lightLogo, accountivaDarkLogoUrl as darkLogo } from "@/lib/brand";
import { toast } from "sonner";

export function Onboarding() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { createOrganization, logout, user, organizations, hasCompletedOnboarding } = useAuth();

  useEffect(() => {
    if (organizations.length > 0 || hasCompletedOnboarding) {
      navigate({ to: "/dashboard" as any, replace: true });
    }
  }, [organizations.length, hasCompletedOnboarding, navigate]);

  const [step, setStep] = useState<"choice" | "create" | "join">("choice");
  const [loading, setLoading] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [country, setCountry] = useState("India");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [inviteToken, setInviteToken] = useState("");

  const handleGstinChange = (val: string) => {
    const uppercase = val.toUpperCase().trim();
    setGstin(uppercase);
    if (uppercase.length >= 12 && !pan) {
      setPan(uppercase.substring(2, 12));
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Organization name is required");
      return;
    }

    if (postalCode && postalCode.length !== 6) {
      toast.error("PIN code must be exactly 6 digits");
      return;
    }

    try {
      setLoading(true);
      await createOrganization({
        name: name.trim(),
        currency,
        country,
        region: country,
        gstin: gstin.trim(),
        pan: pan.trim(),
        address: `${address.trim()} ${city.trim()} ${state.trim()}`.trim(),
        address_line1: address.trim(),
        city: city.trim(),
        state: state.trim(),
        postal_code: postalCode.trim(),
      });

      if (user?.id) {
        localStorage.setItem(`accountiva_onboarding_completed_${user.id}`, "true");
      }
      localStorage.setItem("accountiva_onboarding_completed", "true");

      toast.success("Workspace created successfully!", {
        description: `Welcome to ${name.trim()}.`,
      });
      navigate({ to: "/dashboard" as any });
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to create organization");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inviteToken.trim();
    if (!raw) {
      toast.error("Please enter an invitation token or URL");
      return;
    }
    const token = raw.split("/").pop();
    if (!token) {
      toast.error("Could not parse token");
      return;
    }
    navigate({ to: `/invite/${token}` as any });
  };

  const handleSignOut = async () => {
    try {
      await logout();
    } catch (error) {
      console.warn("Sign-out error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 sm:p-8">
      {/* Top Header */}
      <div className="w-full max-w-2xl flex items-center justify-between mb-8">
        <div className="flex items-center gap-2.5">
          <img
            src={isDark ? darkLogo : lightLogo}
            alt="Accountiva"
            className="size-7 object-contain"
          />
          <span className="font-semibold text-base tracking-tight text-foreground">
            Accountiva
          </span>
        </div>

        <Button variant="ghost" size="sm" onClick={handleSignOut}>
          <LogOut className="size-3.5" />
          <span>Sign Out</span>
        </Button>
      </div>

      {/* Main Choice Card */}
      {step === "choice" && (
        <Card className="w-full max-w-xl border-border bg-card shadow-sm">
          <div className="px-6 text-center space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Setup Your Workspace
            </h1>
            <p className="text-sm text-muted-foreground">
              Welcome{user?.name ? `, ${user.name}` : ""}! Choose how you would like to get started with Accountiva.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-6">
            {/* Create New Org Option */}
            <button
              type="button"
              onClick={() => setStep("create")}
              className="flex flex-col items-start p-5 rounded-lg border border-border bg-card hover:bg-accent/50 hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors text-left group cursor-pointer"
            >
              <div className="size-10 rounded-md bg-muted flex items-center justify-center text-foreground mb-4">
                <Building2 className="size-5" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Create New Workspace</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Establish a new company organization for invoicing, tax filing, and bookkeeping.
              </p>
              <div className="flex items-center gap-1 text-xs font-medium text-foreground mt-4">
                <span>Configure details</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>

            {/* Join via Invite Option */}
            <button
              type="button"
              onClick={() => setStep("join")}
              className="flex flex-col items-start p-5 rounded-lg border border-border bg-card hover:bg-accent/50 hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors text-left group cursor-pointer"
            >
              <div className="size-10 rounded-md bg-muted flex items-center justify-center text-foreground mb-4">
                <UserPlus className="size-5" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Join with Invitation</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Have an invitation token or email link from an existing workspace owner?
              </p>
              <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground mt-4">
                <span>Enter code</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          </div>
        </Card>
      )}

      {/* Create Organization Form */}
      {step === "create" && (
        <Card className="w-full max-w-2xl border-border bg-card shadow-sm px-6 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 text-muted-foreground hover:text-foreground"
              onClick={() => setStep("choice")}
            >
              <ChevronLeft className="size-4" />
              <span>Back</span>
            </Button>
            <span className="text-xs font-medium text-muted-foreground">
              Organization Details
            </span>
          </div>

          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Company Registration
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Enter your legal corporate entity information for invoicing headers and compliance.
            </p>
          </div>

          <form onSubmit={handleCreateOrg} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Organization / Legal Business Name *</Label>
              <Input
                id="orgName"
                placeholder="e.g. Acme Technologies Pvt Ltd"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="orgCurrency">Base Billing Currency</Label>
                <Select
                  value={currency}
                  onChange={setCurrency}
                  options={[
                    { id: "INR", name: "INR (₹ - Indian Rupee)" },
                    { id: "USD", name: "USD ($ - US Dollar)" },
                    { id: "EUR", name: "EUR (€ - Euro)" },
                    { id: "GBP", name: "GBP (£ - British Pound)" },
                    { id: "AED", name: "AED (د.إ - UAE Dirham)" },
                  ]}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="orgCountry">Country / Region</Label>
                <CountrySelect
                  value={country}
                  onChange={setCountry}
                  onSelect={(c) => {
                    setCountry(c.name);
                    setCurrency(c.currency);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="orgGstin">GSTIN (Optional)</Label>
                <Input
                  id="orgGstin"
                  placeholder="27AABCU9603R1ZM"
                  value={gstin}
                  onChange={(e) => handleGstinChange(e.target.value)}
                  maxLength={15}
                  className="uppercase tabular-nums"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="orgPan">PAN (Optional)</Label>
                <Input
                  id="orgPan"
                  placeholder="AABCU9603R"
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="uppercase tabular-nums"
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="orgAddress">Business Street Address</Label>
                <Input
                  id="orgAddress"
                  placeholder="Suite 400, Financial Tech Park"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="orgCity">City</Label>
                <Input
                  id="orgCity"
                  placeholder="Mumbai"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="orgPostalCode">PIN / Postal Code</Label>
                <Input
                  id="orgPostalCode"
                  placeholder="400001"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  maxLength={6}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setStep("choice")}>
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={loading}>
                <span>{loading ? "Creating..." : "Launch Organization"}</span>
                {!loading && <ArrowRight className="size-3.5" />}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Join with Invite Form */}
      {step === "join" && (
        <Card className="w-full max-w-lg border-border bg-card shadow-sm px-6 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 text-muted-foreground hover:text-foreground"
              onClick={() => setStep("choice")}
            >
              <ChevronLeft className="size-4" />
              <span>Back</span>
            </Button>
            <span className="text-xs font-medium text-muted-foreground">
              Invitation Code
            </span>
          </div>

          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Accept Team Invitation
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Paste the invite link or security token from your administrator.
            </p>
          </div>

          <form onSubmit={handleJoinInvite} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inviteToken">Invitation Token or URL *</Label>
              <Input
                id="inviteToken"
                placeholder="e.g. inv_sec_89324823 or full link..."
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setStep("choice")}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                <span>Verify &amp; Join</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

export default Onboarding;
