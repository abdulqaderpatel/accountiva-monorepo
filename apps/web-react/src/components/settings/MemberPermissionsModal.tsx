import React, { useState, useEffect, useMemo } from "react";
import {
  Shield,
  FileText,
  Users,
  Package,
  Receipt,
  CreditCard,
  BarChart3,
  BookOpen,
  Landmark,
  Settings,
  Eye,
  CircleSlash,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled, FeatureFlags } from "@accountiva/shared";
import api from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface MemberPermissionsModalProps {
  isOpen: boolean;
  member: any | null;
  organizationId: string;
  onClose: () => void;
  onUpdated?: () => void;
}

const moduleFeatureMap: Record<string, keyof FeatureFlags> = {
  invoices: "invoices",
  estimates: "estimates",
  customers: "customers",
  items: "items",
  expenses: "expenses",
  reports: "reports",
  journals: "journals",
  banking: "banking",
};

const allModules = [
  { id: "invoices", name: "Invoices", icon: FileText, description: "Manage billing and payments" },
  { id: "estimates", name: "Estimates", icon: Receipt, description: "Quotes and proposals" },
  { id: "customers", name: "Customers", icon: Users, description: "Client directory and details" },
  { id: "items", name: "Items & Services", icon: Package, description: "Product and service catalog" },
  { id: "expenses", name: "Expenses", icon: CreditCard, description: "Track business spending" },
  { id: "reports", name: "Reports", icon: BarChart3, description: "Financial analytics and exports" },
  { id: "journals", name: "Journal Entries", icon: BookOpen, description: "Double-entry accounting records" },
  { id: "banking", name: "Banking", icon: Landmark, description: "Bank sync and reconciliation" },
];

export function MemberPermissionsModal({
  isOpen,
  member,
  organizationId,
  onClose,
  onUpdated,
}: MemberPermissionsModalProps) {
  const [loading, setLoading] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<Record<string, string[]>>({});

  const modules = useMemo(() => {
    return allModules.filter((m) => {
      const feat = moduleFeatureMap[m.id];
      return !feat || isFeatureEnabled(feat);
    });
  }, []);

  useEffect(() => {
    if (member) {
      const initial: Record<string, string[]> = {};
      const rawPerms = member.permissions || member.raw?.permissions || {};
      allModules.forEach((m) => {
        initial[m.id] = Array.isArray(rawPerms[m.id]) ? [...rawPerms[m.id]] : [];
      });
      setSelectedPermissions(initial);
    }
  }, [member]);

  if (!member) return null;

  const getPermissionLevel = (moduleId: string): "None" | "View" | "Manage" => {
    const perms = selectedPermissions[moduleId] || [];
    if (perms.includes("create") || perms.includes("edit") || perms.includes("delete")) {
      return "Manage";
    }
    if (perms.includes("view")) {
      return "View";
    }
    return "None";
  };

  const setPermissionLevel = (moduleId: string, level: "None" | "View" | "Manage") => {
    setSelectedPermissions((prev) => {
      const updated = { ...prev };
      if (level === "None") {
        updated[moduleId] = [];
      } else if (level === "View") {
        updated[moduleId] = ["view"];
      } else if (level === "Manage") {
        updated[moduleId] = ["view", "create", "edit", "delete"];
      }
      return updated;
    });
  };

  const setAllPermissions = (level: "None" | "View" | "Manage") => {
    setSelectedPermissions((prev) => {
      const updated = { ...prev };
      modules.forEach((m) => {
        if (level === "None") updated[m.id] = [];
        else if (level === "View") updated[m.id] = ["view"];
        else if (level === "Manage") updated[m.id] = ["view", "create", "edit", "delete"];
      });
      return updated;
    });
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await api.patch(`/organizations/${organizationId}/members/${member.id}`, {
        permissions: selectedPermissions,
      });
      toast.success("Permissions updated successfully");
      onUpdated?.();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to update permissions");
    } finally {
      setLoading(false);
    }
  };

  const memberName =
    member.name ||
    member.profiles?.full_name ||
    member.user?.name ||
    member.email ||
    "Team Member";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-6 border-b border-border text-left">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border text-foreground flex items-center justify-center shrink-0">
              <Shield className="size-5" />
            </div>
            <div>
              <DialogTitle>Manage Permissions</DialogTitle>
              <DialogDescription className="mt-0.5">
                Configure module-level access for {memberName}.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-4">
          {/* Non-staff warning */}
          {member.role !== "staff" && (
            <div className="p-3.5 rounded-md bg-warning/10 border border-warning/25 flex gap-3 items-center text-xs text-warning font-medium">
              <AlertCircle className="size-4 shrink-0" />
              <p>
                This user has the <strong className="capitalize">{member.role}</strong> role. Owners and Admins have full access regardless of these granular settings.
              </p>
            </div>
          )}

          {/* Quick Presets Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/40 border border-border">
            <span className="text-xs font-medium text-muted-foreground pl-1">Quick presets</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAllPermissions("Manage")}
              >
                <Settings className="size-3.5" />
                <span>Full Access</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAllPermissions("View")}
              >
                <Eye className="size-3.5" />
                <span>View Only</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAllPermissions("None")}
              >
                <CircleSlash className="size-3.5" />
                <span>Revoke All</span>
              </Button>
            </div>
          </div>

          {/* Modules List */}
          <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1 custom-scrollbar">
            {modules.map((module) => {
              const Icon = module.icon;
              const currentLevel = getPermissionLevel(module.id);

              return (
                <div
                  key={module.id}
                  className="p-3 rounded-lg border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-8 rounded-md bg-muted border border-border flex items-center justify-center text-muted-foreground shrink-0">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-medium text-foreground truncate">
                        {module.name}
                      </h4>
                      <p className="text-xs text-muted-foreground truncate">
                        {module.description}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex h-8 items-center rounded-md bg-muted p-0.5 gap-0.5 shrink-0 self-end sm:self-center">
                    {(["None", "View", "Manage"] as const).map((level) => {
                      const isSelected = currentLevel === level;
                      const LevelIcon =
                        level === "None" ? CircleSlash : level === "View" ? Eye : Settings;

                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setPermissionLevel(module.id, level)}
                          className={cn(
                            "flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-medium transition-colors cursor-pointer",
                            isSelected
                              ? "bg-background text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <LevelIcon className="size-3" />
                          <span>{level}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-border bg-muted/30">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            loading={loading}
            disabled={loading}
          >
            <span>Save Permissions</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

