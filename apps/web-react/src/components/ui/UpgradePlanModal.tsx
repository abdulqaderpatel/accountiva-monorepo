import React, { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Lock, ArrowUpCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { openRazorpayCheckout } from "@/lib/razorpay";

interface UpgradePlanModalProps {
  open: boolean;
  onClose: () => void;
  feature?: "invoice" | "customer" | "general" | "gstin" | "member" | "custom_fields";
  title?: string;
  description?: string;
}

export function UpgradePlanModal({
  open,
  onClose,
  feature = "general",
  title,
  description,
}: UpgradePlanModalProps) {
  const navigate = useNavigate();
  const { user, currentOrganization, fetchOrganizations, updateCurrentOrgPlan } = useAuth();
  const [isUpgrading, setIsUpgrading] = useState(false);

  const handleUpgrade = async () => {
    try {
      setIsUpgrading(true);

      // 1. Create Razorpay order on backend
      const { data: orderData } = await api.post("/billing/create-order", {
        billingCycle: "monthly",
      });

      if (!orderData.orderId || !orderData.keyId) {
        throw new Error("Payment session was not created.");
      }

      onClose();

      // 2. Open Razorpay Checkout modal
      await openRazorpayCheckout({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Accountiva",
        description: "Accountiva Pro Plan (Monthly)",
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
        },
        onSuccess: async (response) => {
          try {
            const verifyRes = await api.post("/billing/verify-payment", {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });

            if (verifyRes.data.success) {
              updateCurrentOrgPlan({
                plan: "pro",
                plan_id: "00000000-0000-0000-0000-000000000002",
                plan_expires_at: verifyRes.data.expiresAt,
                billing_cycle: verifyRes.data.billingCycle,
              });
              toast.success("🎉 Welcome to Accountiva Pro!", {
                description: "Your workspace has been upgraded successfully.",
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
      console.error("Upgrade initiation error:", err);
      toast.error(err.response?.data?.error || err.message || "Payment initiation failed");
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleViewPlans = () => {
    onClose();
    navigate({ to: "/settings", search: { tab: "Billing" } } as any);
  };

  const defaultDescription =
    description ||
    (feature === "invoice"
      ? "You have reached your invoice limit on the Free plan. Upgrade to Pro for unlimited invoices."
      : feature === "customer"
      ? "You have reached your customer limit on the Free plan. Upgrade to Pro to add unlimited customers."
      : feature === "member"
      ? "Your Free plan allows 1 user seat. Upgrade to Professional to invite team members and assign custom permissions."
      : feature === "custom_fields"
      ? "Custom fields are exclusive to the Professional plan. Upgrade now to capture unique business data across your invoices, items, and customers."
      : feature === "gstin"
      ? "Automated GSTIN taxpayer auto-fetch is exclusive to the Professional plan."
      : "Unlock unlimited workspaces, custom branding, and team members with Accountiva Pro.");

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-[460px] p-0 overflow-hidden gap-0">
        {/* Header Section */}
        <div className="border-b border-border bg-muted/30 p-6 text-center">
          <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-background text-foreground">
            <Lock className="size-5" />
          </div>

          <DialogTitle className="text-lg font-semibold tracking-tight text-foreground">
            {title || "Upgrade to Accountiva Pro"}
          </DialogTitle>
          <DialogDescription className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            {defaultDescription}
          </DialogDescription>
        </div>

        {/* Feature List Section */}
        <div className="space-y-5 p-6">
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">
              What&apos;s included in Pro
            </h4>

            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 rounded-full bg-success/10 p-0.5 text-success">
                <Check className="size-3.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Multi-User Collaboration</p>
                <p className="text-xs text-muted-foreground">Invite team members with role-based and granular permissions</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 rounded-full bg-success/10 p-0.5 text-success">
                <Check className="size-3.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Remove Watermark &amp; Custom Branding</p>
                <p className="text-xs text-muted-foreground">Send white-labeled invoices with your company logos and colors</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 rounded-full bg-success/10 p-0.5 text-success">
                <Check className="size-3.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Automated GST Verification</p>
                <p className="text-xs text-muted-foreground">Live business name and PAN auto-extraction from GSTIN numbers</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 rounded-full bg-success/10 p-0.5 text-success">
                <Check className="size-3.5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Unlimited Custom Fields</p>
                <p className="text-xs text-muted-foreground">Tailor documents and invoices with custom drop-downs, dates, and text</p>
              </div>
            </div>
          </div>

          {/* Price Banner */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-4">
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Pro Plan
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                ₹199{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / month
                </span>
              </span>
            </div>
            <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              Save 20% annually
            </span>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <Button
              disabled={isUpgrading}
              onClick={handleUpgrade}
              className="w-full"
            >
              {isUpgrading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ArrowUpCircle className="size-4" />
              )}
              Upgrade Now
            </Button>

            <Button
              variant="outline"
              onClick={handleViewPlans}
              className="w-full"
            >
              Compare All Plans
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

