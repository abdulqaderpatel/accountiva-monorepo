import React from "react";
import { ShieldAlert, Lock, ArrowLeft, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "@tanstack/react-router";

interface AccessRestrictedProps {
  moduleName?: string;
}

const moduleTitles: Record<string, string> = {
  invoices: "Invoices",
  expenses: "Expenses",
  customers: "Customers",
  reports: "Reports",
  settings: "Settings",
  banking: "Transactions",
  estimates: "Estimates",
  items: "Items",
  creditNotes: "Credit Notes",
};

export function AccessRestricted({ moduleName }: AccessRestrictedProps) {
  const navigate = useNavigate();

  const goBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ to: "/dashboard" });
    }
  };

  const displayModuleName = moduleName
    ? moduleTitles[moduleName.toLowerCase()] || moduleTitles[moduleName] || moduleName
    : "this module";

  return (
    <div className="w-full animate-in fade-in duration-500 max-w-lg mx-auto space-y-8 p-4">
      {/* Icon */}
      <div className="flex flex-col items-center">
        <div className="relative">
          <div className="size-16 rounded-xl bg-muted flex items-center justify-center border border-border">
            <ShieldAlert className="size-8 text-muted-foreground" />
          </div>
          <div className="absolute -bottom-1 -right-1 size-6 rounded-md bg-destructive flex items-center justify-center border-2 border-background">
            <Lock className="size-3 text-destructive-foreground" />
          </div>
        </div>
      </div>

      {/* Header Content */}
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Access Restricted
        </h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          You don&apos;t have the necessary permissions to view {displayModuleName}.
        </p>
      </div>

      {/* Information Card */}
      <div className="bg-card border border-border rounded-lg p-6 space-y-4 text-left">
        <p className="text-sm text-foreground leading-relaxed">
          Your current staff role does not include permission to view or manage this area.
        </p>

        <div className="pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground leading-relaxed">
            If you require access to this feature, please contact your organization{" "}
            <span className="text-foreground font-medium">Owner</span> or an administrator to update your staff permissions.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5 justify-center pt-1">
        <Button onClick={goBack} variant="outline" size="sm" className="min-w-[130px]">
          <ArrowLeft className="size-3.5" />
          <span>Go Back</span>
        </Button>
        <Button onClick={() => navigate({ to: "/dashboard" })} size="sm" className="min-w-[130px]">
          <LayoutDashboard className="size-3.5" />
          <span>Dashboard</span>
        </Button>
      </div>
    </div>
  );
}
