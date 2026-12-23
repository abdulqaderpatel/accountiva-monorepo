import React, { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Building2, ChevronsUpDown, Check, Plus, Settings } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, Organization } from "@/context/AuthContext";
import { CreateOrganizationModal } from "./CreateOrganizationModal";
import { UpgradePlanModal } from "@/components/ui/UpgradePlanModal";
import { cn } from "@/lib/utils";

interface OrganizationSwitcherProps {
  isCollapsed?: boolean;
}

export function OrganizationSwitcher({ isCollapsed = false }: OrganizationSwitcherProps) {
  const { organizations, currentOrganization, setCurrentOrganization, ownedOrganizationsCount, isPro } = useAuth();
  const navigate = useNavigate();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const handleCreateClick = () => {
    if (ownedOrganizationsCount >= 1 && !isPro) {
      setIsUpgradeModalOpen(true);
    } else {
      setIsCreateModalOpen(true);
    }
  };

  const handleSelect = (org: Organization) => {
    setCurrentOrganization(org);
  };

  return (
    <div className="w-full">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-full items-center rounded-md text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring cursor-pointer",
              isCollapsed
                ? "justify-center p-1.5 hover:bg-sidebar-accent"
                : "gap-2 px-2 py-1.5 hover:bg-sidebar-accent"
            )}
            title={isCollapsed ? "Switch Organization" : "Click to switch organization"}
          >
            <div
              className={cn(
                "flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-sidebar-primary text-sidebar-primary-foreground",
                isCollapsed ? "size-7" : "size-7"
              )}
            >
              {currentOrganization?.small_logo_url || currentOrganization?.logo_url ? (
                <img
                  src={currentOrganization?.small_logo_url || currentOrganization?.logo_url}
                  alt={`${currentOrganization?.name || "Organization"} logo`}
                  className="size-full object-contain bg-background rounded-md"
                />
              ) : (
                <Building2 className="size-4" />
              )}
            </div>

            {!isCollapsed && (
              <>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
                  <span className="truncate font-medium text-sidebar-foreground">
                    {currentOrganization?.name || "Select Org"}
                  </span>
                  <span className="truncate text-xs capitalize text-sidebar-foreground/60">
                    {currentOrganization?.role || "Organization"}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4 shrink-0 text-sidebar-foreground/60" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="start"
          sideOffset={6}
          className="w-60"
        >
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            Organizations
          </DropdownMenuLabel>

          <div className="space-y-0.5 max-h-[300px] overflow-y-auto custom-scrollbar">
            {organizations.length === 0 ? (
              <div className="px-2 py-2 text-xs text-muted-foreground">
                No organizations found
              </div>
            ) : (
              organizations.map((org) => {
                const isSelected = currentOrganization?.id === org.id;
                return (
                  <DropdownMenuItem
                    key={org.id}
                    onClick={() => handleSelect(org)}
                    className={cn(
                      "flex items-center gap-2 cursor-pointer",
                      isSelected && "bg-accent"
                    )}
                  >
                    <div className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-muted">
                      {org.small_logo_url || org.logo_url ? (
                        <img
                          src={org.small_logo_url || org.logo_url}
                          alt={`${org.name} logo`}
                          className="size-full object-contain"
                        />
                      ) : (
                        <Building2 className="size-3.5 text-muted-foreground" />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col text-left">
                      <span className="truncate text-sm font-medium leading-tight">
                        {org.name}
                      </span>
                      <span className="truncate text-xs capitalize text-muted-foreground leading-tight">
                        {org.role}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isSelected && <Check className="size-3.5 text-primary" />}
                      <button
                        type="button"
                        className="flex size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-background hover:text-foreground cursor-pointer"
                        title="Organization Settings"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          if (currentOrganization?.id !== org.id) {
                            setCurrentOrganization(org);
                          }
                          navigate({ to: "/organization-settings" });
                        }}
                      >
                        <Settings className="size-3" />
                      </button>
                    </div>
                  </DropdownMenuItem>
                );
              })
            )}
          </div>

          <DropdownMenuSeparator />

          {/* Create New Organization */}
          <DropdownMenuItem
            onClick={handleCreateClick}
            className="cursor-pointer font-medium"
          >
            <div className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-border bg-background">
              <Plus className="size-3.5" />
            </div>
            <span>Create Organization</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateOrganizationModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <UpgradePlanModal
        open={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        title="Organization Limit Reached"
        description="Free plan users can only create 1 organization. Please upgrade to the Professional plan to create additional organizations."
      />
    </div>
  );
}

