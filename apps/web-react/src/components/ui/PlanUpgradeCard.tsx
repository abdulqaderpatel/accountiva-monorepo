import React from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Lock, ArrowUpRight, X, Crown } from "lucide-react";

interface PlanUpgradeCardProps {
  title?: string;
  description?: string;
  dismissible?: boolean;
  buttonText?: string;
  onDismiss?: () => void;
  onUpgrade?: () => void;
}

export function PlanUpgradeCard({
  title = "Professional Plan Required",
  description,
  dismissible = true,
  buttonText = "Upgrade to Professional",
  onDismiss,
  onUpgrade,
}: PlanUpgradeCardProps) {
  const navigate = useNavigate();

  const handleUpgrade = () => {
    if (onUpgrade) {
      onUpgrade();
    } else {
      navigate({ to: "/settings", search: { tab: "Billing" } } as any);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {/* Icon Badge */}
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground">
            <Lock className="size-4" />
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1 space-y-1 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-medium text-foreground">
                {title}
              </h4>
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
                <Crown className="size-3" />
                Pro
              </span>
            </div>

            {description && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {description}
              </p>
            )}

            <div className="pt-2">
              <Button size="sm" onClick={handleUpgrade}>
                <span>{buttonText}</span>
                <ArrowUpRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Dismiss Button */}
        {dismissible && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground"
            onClick={onDismiss}
            aria-label="Dismiss"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
