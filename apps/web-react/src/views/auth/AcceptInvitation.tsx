import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UserPlus, Building2, Shield, ArrowRight, LogIn, UserCircle } from "lucide-react";

interface InvitationData {
  id: string;
  email: string;
  role: string;
  organization_id: string;
  organizations: {
    id: string;
    name: string;
  };
}

export function AcceptInvitation() {
  const params = useParams({ strict: false });
  const token = (params as any).token as string;
  const navigate = useNavigate();
  const { user, isAuthenticated, fetchOrganizations, setCurrentOrganization, logout } = useAuth();

  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("Invitation token is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    api
      .get(`/organizations/invitations/${token}`)
      .then(({ data }) => {
        setInvitation(data);
      })
      .catch((err: any) => {
        setError(err.response?.data?.error || err.response?.data?.message || "Invalid or expired invitation");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const isWrongAccount = Boolean(
    isAuthenticated &&
      user &&
      invitation &&
      user.email?.toLowerCase() !== invitation.email?.toLowerCase()
  );

  const handleAccept = async () => {
    if (!isAuthenticated) {
      navigate({
        to: "/signup" as any,
        search: { email: invitation?.email, redirect: `/invite/${token}` } as any,
      });
      return;
    }

    if (isWrongAccount) {
      toast.error("Account mismatch", {
        description: `This invitation was sent to ${invitation?.email}. Please switch accounts to accept.`,
      });
      return;
    }

    setAccepting(true);
    try {
      await api.post(`/organizations/invitations/${token}/accept`);
      toast.success("Invitation accepted!", {
        description: `You are now a member of ${invitation?.organizations?.name || "the workspace"}.`,
      });

      await fetchOrganizations();
      if (user?.id) {
        localStorage.setItem(`accountiva_onboarding_completed_${user.id}`, "true");
      }
      localStorage.setItem("accountiva_onboarding_completed", "true");
      navigate({ to: "/dashboard" as any });
    } catch (err: any) {
      toast.error("Failed to accept invitation", {
        description: err.response?.data?.error || err.response?.data?.message || "Please try again later.",
      });
    } finally {
      setAccepting(false);
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await logout({
        email: invitation?.email,
        redirect: `/invite/${token}`,
      });
    } catch (error) {
      console.warn("Sign-out error:", error);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-8">
      {/* Background Gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,var(--color-primary-foreground),var(--background))] opacity-20 -z-10" />

      {/* Branding */}
      <div className="mb-8 flex items-center gap-3 cursor-default">
        <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-base shadow-xs">
          A
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground font-display">Accountiva</h1>
      </div>

      <Card className="w-full max-w-md shrink-0 overflow-hidden border-border/60 bg-card/70 text-foreground shadow-none backdrop-blur-xl">
        {/* Loading State */}
        {loading && (
          <div className="p-12 flex flex-col items-center justify-center space-y-4">
            <Spinner size="lg" />
            <p className="text-sm text-muted-foreground animate-pulse font-medium">Validating invitation...</p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="p-8 text-center space-y-6">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto">
              <UserPlus className="w-8 h-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <CardTitle className="text-xl font-bold">Invitation Error</CardTitle>
              <CardDescription className="text-sm">{error}</CardDescription>
            </div>
            <Button
              onClick={() => navigate({ to: "/login" as any })}
              variant="outline"
              className="w-full h-10 rounded-xl"
            >
              Back to Login
            </Button>
          </div>
        )}

        {/* Success / Accept State */}
        {!loading && !error && invitation && (
          <>
            <CardHeader className="pb-4 text-center border-b border-border">
              <div className="size-12 bg-muted rounded-lg flex items-center justify-center mx-auto mb-3 text-foreground">
                <Building2 className="size-6" />
              </div>
              <CardTitle className="text-xl font-semibold tracking-tight">Organization Invitation</CardTitle>
              <CardDescription className="text-sm">
                You&apos;ve been invited to join{" "}
                <span className="text-foreground font-medium">{invitation.organizations.name}</span>
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-6 space-y-4">
              <div className="p-4 rounded-lg bg-muted/40 border border-border space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-background border border-border text-foreground">
                    <Shield className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground">
                      Assigned Role
                    </span>
                    <span className="text-sm font-medium capitalize">{invitation.role}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md bg-background border border-border text-foreground">
                    <LogIn className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground">
                      Invited Email
                    </span>
                    <span className="text-sm font-medium">{invitation.email}</span>
                  </div>
                </div>
              </div>

              {/* Account Mismatch Warning */}
              {isWrongAccount && (
                <div className="p-3.5 rounded-lg bg-destructive/12 space-y-1">
                  <p className="text-xs text-destructive font-semibold flex items-center gap-1.5">
                    <UserCircle className="size-3.5" />
                    Account mismatch
                  </p>
                  <p className="text-xs text-destructive leading-relaxed">
                    You are logged in as <span className="font-medium">{user?.email}</span>. Please switch to{" "}
                    <span className="font-medium underline">{invitation.email}</span> to accept this invitation.
                  </p>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-2.5 pb-6">
              {isAuthenticated ? (
                <>
                  <Button
                    onClick={handleAccept}
                    loading={accepting}
                    disabled={accepting || isWrongAccount}
                    className="w-full"
                  >
                    <span>Accept &amp; Join Organization</span>
                    {!accepting && <ArrowRight className="size-4" />}
                  </Button>

                  {isWrongAccount && (
                    <Button variant="outline" onClick={handleSwitchAccount} className="w-full">
                      Sign Out &amp; Switch Account
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button
                    onClick={() =>
                      navigate({
                        to: "/signup" as any,
                        search: { email: invitation.email, redirect: `/invite/${token}` } as any,
                      })
                    }
                    className="w-full"
                  >
                    <UserPlus className="size-4" />
                    Create Account &amp; Accept
                    <ArrowRight className="size-4" />
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() =>
                      navigate({
                        to: "/login" as any,
                        search: { email: invitation.email, redirect: `/invite/${token}` } as any,
                      })
                    }
                    className="w-full"
                  >
                    <LogIn className="size-4" />
                    Sign In Instead
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Use the invited email above so we can match your account.
                  </p>
                </>
              )}
            </CardFooter>
          </>
        )}
      </Card>
    </div>
  );
}
