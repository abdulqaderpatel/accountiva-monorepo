import React, { useState, useEffect, useMemo } from "react";
import { AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isFeatureEnabled, FeatureFlags } from "@accountiva/shared";
import api from "@/lib/api";
import { toast } from "sonner";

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
  { id: "invoices", name: "Invoices", description: "Create, send, and record payments" },
  { id: "estimates", name: "Estimates", description: "Quotes and client proposals" },
  { id: "customers", name: "Customers", description: "Client directory and balances" },
  { id: "items", name: "Items & Services", description: "Product and service catalog" },
  { id: "expenses", name: "Expenses", description: "Track business spending" },
  { id: "reports", name: "Reports", description: "Financial analytics and exports" },
  { id: "journals", name: "Journal Entries", description: "Double-entry accounting records" },
  { id: "banking", name: "Banking", description: "Bank sync and reconciliation" },
];

type AccessLevel = "None" | "View" | "Manage";

export function MemberPermissionsModal({
  isOpen,
  member,
  organizationId,
  onClose,
  onUpdated,
}: MemberPermissionsModalProps) {
  const [loading, setLoading] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<
    Record<string, string[]>
  >({});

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

  const getPermissionLevel = (moduleId: string): AccessLevel => {
    const perms = selectedPermissions[moduleId] || [];
    if (
      perms.includes("create") ||
      perms.includes("edit") ||
      perms.includes("delete")
    ) {
      return "Manage";
    }
    if (perms.includes("view")) {
      return "View";
    }
    return "None";
  };

  const setPermissionLevel = (moduleId: string, level: AccessLevel) => {
    setSelectedPermissions((prev) => {
      const updated = { ...prev };
      if (level === "None") {
        updated[moduleId] = [];
      } else if (level === "View") {
        updated[moduleId] = ["view"];
      } else {
        updated[moduleId] = ["view", "create", "edit", "delete"];
      }
      return updated;
    });
  };

  const setAllPermissions = (level: AccessLevel) => {
    setSelectedPermissions((prev) => {
      const updated = { ...prev };
      modules.forEach((m) => {
        if (level === "None") updated[m.id] = [];
        else if (level === "View") updated[m.id] = ["view"];
        else updated[m.id] = ["view", "create", "edit", "delete"];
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
      toast.success("Permissions updated");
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Permissions</DialogTitle>
          <DialogDescription>
            Choose what <span className="font-medium text-foreground">{memberName}</span> can view or manage.
          </DialogDescription>
        </DialogHeader>

        {member.role !== "staff" && member.role !== "member" && (
          <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/50 px-3.5 py-2.5 text-xs text-muted-foreground">
            <AlertCircle className="size-4 shrink-0 mt-0.5 text-foreground" />
            <p>
              This user is an <span className="font-medium text-foreground capitalize">{member.role}</span> and always has full workspace access regardless of these settings.
            </p>
          </div>
        )}

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Apply to all modules
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setAllPermissions("Manage")}
            >
              Manage all
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setAllPermissions("View")}
            >
              View only
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-xs text-muted-foreground"
              onClick={() => setAllPermissions("None")}
            >
              Clear
            </Button>
          </div>
        </div>

        {/* Clean Bordered Module List */}
        <div className="divide-y divide-border rounded-md border border-border max-h-[45vh] overflow-y-auto">
          {modules.map((module) => {
            const currentLevel = getPermissionLevel(module.id);

            return (
              <div
                key={module.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {module.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {module.description}
                  </p>
                </div>

                <Tabs
                  value={currentLevel}
                  onValueChange={(value) =>
                    setPermissionLevel(module.id, value as AccessLevel)
                  }
                  className="shrink-0 self-start sm:self-center"
                >
                  <TabsList className="h-8">
                    <TabsTrigger value="None" className="text-xs px-2.5 h-6">
                      None
                    </TabsTrigger>
                    <TabsTrigger value="View" className="text-xs px-2.5 h-6">
                      View
                    </TabsTrigger>
                    <TabsTrigger value="Manage" className="text-xs px-2.5 h-6">
                      Manage
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            );
          })}
        </div>

        <Separator />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} loading={loading}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
