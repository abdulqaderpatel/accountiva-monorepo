import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  MoreHorizontal,
  Trash2,
  UserMinus,
  Search,
  X,
  Send,
  Check,
  RotateCw,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/radix-select";
import { MemberPermissionsModal } from "./MemberPermissionsModal";
import { UpgradePlanModal } from "@/components/ui/UpgradePlanModal";
import { PlanUpgradeCard } from "@/components/ui/PlanUpgradeCard";

interface MemberItem {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  isSelf: boolean;
  date: string;
  raw: any;
}

interface InvitationItem {
  id: string;
  email: string;
  role: string;
  created_at: string;
}

function getInitials(name: string, email: string): string {
  const source = name && name !== "Team Member" ? name : email;
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (source.slice(0, 2) || "TM").toUpperCase();
}

export function MemberManagement() {
  const { currentOrganization, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);

  const [activeTab, setActiveTab] = useState<"members" | "pending">("members");
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("all");

  // Permissions modal
  const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
  const [selectedMemberForPermissions, setSelectedMemberForPermissions] =
    useState<MemberItem | null>(null);

  // Invite modal
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "staff">("staff");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [invitePlanError, setInvitePlanError] = useState<string | null>(null);

  // Remove member modal
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<MemberItem | null>(null);
  const [removeLoading, setRemoveLoading] = useState(false);

  // Delete invite modal
  const [isDeleteInviteModalOpen, setIsDeleteInviteModalOpen] = useState(false);
  const [inviteToDelete, setInviteToDelete] = useState<InvitationItem | null>(null);
  const [deleteInviteLoading, setDeleteInviteLoading] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const canInvite =
    currentOrganization?.role !== "staff" && currentOrganization?.role !== "member";

  const fetchMembers = useCallback(async () => {
    if (!currentOrganization?.id) return;
    try {
      setLoading(true);
      const [membersRes, invitesRes] = await Promise.allSettled([
        api.get(`/organizations/${currentOrganization.id}/members`),
        api.get(`/organizations/${currentOrganization.id}/invitations`),
      ]);

      if (membersRes.status === "fulfilled") {
        const data = membersRes.value.data;
        setMembers(Array.isArray(data) ? data : data?.data || []);
      }
      if (invitesRes.status === "fulfilled") {
        const data = invitesRes.value.data;
        setInvitations(Array.isArray(data) ? data : data?.data || []);
      }
    } catch {
      toast.error("Failed to load team members");
    } finally {
      setLoading(false);
    }
  }, [currentOrganization?.id]);

  useEffect(() => {
    setMembers([]);
    setInvitations([]);
    fetchMembers();
  }, [fetchMembers]);

  const activeMembers = useMemo<MemberItem[]>(() => {
    const roleOrder: Record<string, number> = {
      owner: 1,
      admin: 2,
      staff: 3,
      member: 3,
    };
    const sorted = [...members].sort(
      (a, b) => (roleOrder[a.role] || 4) - (roleOrder[b.role] || 4)
    );

    return sorted.map((m) => {
      const prof = m.user || m.profile || m;
      return {
        id: m.id,
        name: prof.full_name || prof.name || "Team Member",
        email: prof.email || m.email || "",
        role: m.role || "staff",
        avatarUrl: prof.profile_picture || prof.avatar_url || prof.image,
        isSelf: prof.id === user?.id || prof.email === user?.email,
        date: m.created_at,
        raw: m,
      };
    });
  }, [members, user]);

  const roleCounts = useMemo(() => {
    const counts = { owner: 0, admin: 0, staff: 0 };
    for (const m of activeMembers) {
      if (m.role === "owner") counts.owner++;
      else if (m.role === "admin") counts.admin++;
      else counts.staff++;
    }
    return counts;
  }, [activeMembers]);

  const filteredMembers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase();
    return activeMembers.filter((item) => {
      if (selectedRoleFilter !== "all") {
        if (selectedRoleFilter === "staff") {
          if (item.role !== "staff" && item.role !== "member") return false;
        } else if (item.role !== selectedRoleFilter) {
          return false;
        }
      }
      if (q) {
        const matchName = (item.name || "").toLowerCase().includes(q);
        const matchEmail = (item.email || "").toLowerCase().includes(q);
        const matchRole = (item.role || "").toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchRole) return false;
      }
      return true;
    });
  }, [activeMembers, selectedRoleFilter, memberSearchQuery]);

  const filteredInvitations = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase();
    if (!q) return invitations;
    return invitations.filter(
      (inv) =>
        inv.email.toLowerCase().includes(q) || inv.role.toLowerCase().includes(q)
    );
  }, [invitations, memberSearchQuery]);

  const canRemoveMember = (item: MemberItem) => {
    const myRole = currentOrganization?.role;
    if (item.isSelf) return false;
    if (myRole === "owner") return true;
    if (myRole === "admin" && (item.role === "staff" || item.role === "member")) {
      return true;
    }
    return false;
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrganization?.id || !inviteEmail.trim()) return;

    try {
      setInviteLoading(true);
      await api.post(`/organizations/${currentOrganization.id}/invitations`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });

      toast.success(`Invitation sent to ${inviteEmail.trim()}`);
      setInviteEmail("");
      setIsInviteModalOpen(false);
      setInvitePlanError(null);
      setActiveTab("pending");
      await fetchMembers();
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Failed to send invitation";
      const isPlanLimit =
        err.response?.status === 403 &&
        (err.response?.data?.code === "LIMIT_REACHED" ||
          errorMsg.toLowerCase().includes("upgrade") ||
          errorMsg.toLowerCase().includes("limit") ||
          errorMsg.toLowerCase().includes("seat"));

      if (isPlanLimit) {
        setInvitePlanError(errorMsg);
        setIsInviteModalOpen(false);
        setIsUpgradeModalOpen(true);
      } else {
        setInvitePlanError(null);
        toast.error(errorMsg);
      }
    } finally {
      setInviteLoading(false);
    }
  };

  const handleResendInvite = async (inv: InvitationItem) => {
    if (!currentOrganization?.id) return;
    try {
      setResendingId(inv.id);
      await api.post(
        `/organizations/${currentOrganization.id}/invitations/${inv.id}/resend`
      );
      toast.success(`Invitation resent to ${inv.email}`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to resend invitation");
    } finally {
      setResendingId(null);
    }
  };

  const handleDeleteInvite = async () => {
    if (!currentOrganization?.id || !inviteToDelete) return;
    try {
      setDeleteInviteLoading(true);
      await api.delete(
        `/organizations/${currentOrganization.id}/invitations/${inviteToDelete.id}`
      );
      toast.success("Invitation revoked");
      setIsDeleteInviteModalOpen(false);
      setInviteToDelete(null);
      await fetchMembers();
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to revoke invitation");
    } finally {
      setDeleteInviteLoading(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!currentOrganization?.id || !memberToRemove) return;
    try {
      setRemoveLoading(true);
      await api.delete(
        `/organizations/${currentOrganization.id}/members/${memberToRemove.id}`
      );
      toast.success(`${memberToRemove.name} removed from workspace`);
      setIsRemoveModalOpen(false);
      setMemberToRemove(null);
      await fetchMembers();
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to remove member");
    } finally {
      setRemoveLoading(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const renderRoleBadge = (role: string) => {
    const normalized = role.toLowerCase();
    if (normalized === "owner") {
      return (
        <Badge variant="default" size="sm">
          Owner
        </Badge>
      );
    }
    if (normalized === "admin") {
      return (
        <Badge variant="secondary" size="sm">
          Admin
        </Badge>
      );
    }
    return (
      <Badge variant="outline" size="sm" className="text-muted-foreground">
        Staff
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold tracking-tight text-foreground">
            Members
          </h3>
          <p className="text-sm text-muted-foreground">
            Manage who has access to {currentOrganization?.name || "this workspace"}, their roles, and pending invites.
          </p>
        </div>

        {canInvite && (
          <Button
            type="button"
            size="sm"
            onClick={() => setIsInviteModalOpen(true)}
            className="shrink-0 self-start"
          >
            <UserPlus className="size-4" />
            <span>Invite member</span>
          </Button>
        )}
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-border">
        <div className="bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Total members</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {loading ? "—" : activeMembers.length}
          </p>
        </div>
        <div className="bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Pending invites</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {loading ? "—" : invitations.length}
          </p>
        </div>
        <div className="bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Admins &amp; owners</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {loading ? "—" : roleCounts.owner + roleCounts.admin}
          </p>
        </div>
        <div className="bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Staff</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {loading ? "—" : roleCounts.staff}
          </p>
        </div>
      </div>

      {/* Tabs + Directory */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "members" | "pending")}
        className="space-y-4"
      >
        {/* Unified Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="members" className="gap-2">
              <span>Members</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {activeMembers.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-2">
              <span>Pending invites</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {invitations.length}
              </span>
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={memberSearchQuery}
                onChange={(e) => setMemberSearchQuery(e.target.value)}
                placeholder={
                  activeTab === "members"
                    ? "Filter members..."
                    : "Filter invitations..."
                }
                className="pl-9 pr-8 h-9"
              />
              {memberSearchQuery && (
                <button
                  type="button"
                  onClick={() => setMemberSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {activeTab === "members" && (
              <RadixSelect
                value={selectedRoleFilter}
                onValueChange={setSelectedRoleFilter}
              >
                <SelectTrigger className="w-[120px] shrink-0" aria-label="Filter by role">
                  <SelectValue placeholder="All roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  <SelectItem value="owner">Owner</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </RadixSelect>
            )}
          </div>
        </div>

        {/* Active Members Tab */}
        <TabsContent value="members" className="mt-0">
          <Card className="py-0 gap-0 overflow-hidden">
            {loading ? (
              <div className="divide-y divide-border">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-9 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-44" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-14 rounded-md" />
                  </div>
                ))}
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
                <div className="size-10 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Users className="size-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No members found
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  {memberSearchQuery || selectedRoleFilter !== "all"
                    ? "Try adjusting your search or role filter."
                    : "Invite your teammates to start collaborating in this workspace."}
                </p>
                {(memberSearchQuery || selectedRoleFilter !== "all") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setMemberSearchQuery("");
                      setSelectedRoleFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Stacked List */}
                <div className="sm:hidden divide-y divide-border">
                  {filteredMembers.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="size-9 shrink-0">
                          {item.avatarUrl ? (
                            <AvatarImage src={item.avatarUrl} alt={item.name} />
                          ) : null}
                          <AvatarFallback>
                            {getInitials(item.name, item.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-foreground truncate">
                              {item.name}
                            </span>
                            {item.isSelf && (
                              <span className="text-xs text-muted-foreground">(you)</span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.email}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            {renderRoleBadge(item.role)}
                            <span className="text-xs text-muted-foreground">
                              Joined {formatDate(item.date)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {item.role !== "owner" && !item.isSelf && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${item.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedMemberForPermissions(item);
                                setIsPermissionsModalOpen(true);
                              }}
                            >
                              <Shield className="size-4 text-muted-foreground" />
                              Manage permissions
                            </DropdownMenuItem>
                            {canRemoveMember(item) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => {
                                    setMemberToRemove(item);
                                    setIsRemoveModalOpen(true);
                                  }}
                                  className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                >
                                  <UserMinus className="size-4" />
                                  Remove member
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-xs font-medium text-muted-foreground">
                          Member
                        </TableHead>
                        <TableHead className="w-[120px] text-xs font-medium text-muted-foreground">
                          Role
                        </TableHead>
                        <TableHead className="w-[150px] text-xs font-medium text-muted-foreground">
                          Joined
                        </TableHead>
                        <TableHead className="w-[64px] text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMembers.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="size-8 shrink-0">
                                {item.avatarUrl ? (
                                  <AvatarImage src={item.avatarUrl} alt={item.name} />
                                ) : null}
                                <AvatarFallback className="text-xs">
                                  {getInitials(item.name, item.email)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-medium text-foreground truncate">
                                    {item.name}
                                  </span>
                                  {item.isSelf && (
                                    <span className="text-xs text-muted-foreground">
                                      (you)
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground truncate block">
                                  {item.email}
                                </span>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>{renderRoleBadge(item.role)}</TableCell>

                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(item.date)}
                          </TableCell>

                          <TableCell className="text-right">
                            {item.role !== "owner" && !item.isSelf ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Actions for ${item.name}`}
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedMemberForPermissions(item);
                                      setIsPermissionsModalOpen(true);
                                    }}
                                  >
                                    <Shield className="size-4 text-muted-foreground" />
                                    Manage permissions
                                  </DropdownMenuItem>
                                  {canRemoveMember(item) && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setMemberToRemove(item);
                                          setIsRemoveModalOpen(true);
                                        }}
                                        className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                      >
                                        <UserMinus className="size-4" />
                                        Remove member
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : (
                              <span className="text-xs text-muted-foreground pr-2">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </Card>
        </TabsContent>

        {/* Pending Invitations Tab */}
        <TabsContent value="pending" className="mt-0">
          <Card className="py-0 gap-0 overflow-hidden">
            {loading ? (
              <div className="divide-y divide-border">
                {[1, 2].map((i) => (
                  <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-9 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-28" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-20 rounded-md" />
                  </div>
                ))}
              </div>
            ) : filteredInvitations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
                <div className="size-10 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Mail className="size-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No pending invitations
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  {memberSearchQuery
                    ? "No invitations match your filter."
                    : "When you invite someone by email, their pending invite will appear here."}
                </p>
                {canInvite && !memberSearchQuery && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => setIsInviteModalOpen(true)}
                  >
                    <UserPlus className="size-4" />
                    Invite member
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Stacked List */}
                <div className="sm:hidden divide-y divide-border">
                  {filteredInvitations.map((inv) => (
                    <div key={inv.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {inv.email}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            {renderRoleBadge(inv.role)}
                            <span className="text-xs text-muted-foreground">
                              Sent {formatDate(inv.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={resendingId === inv.id}
                          onClick={() => handleResendInvite(inv)}
                          className="flex-1"
                        >
                          {resendingId !== inv.id && <RotateCw className="size-3.5" />}
                          Resend
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => {
                            setInviteToDelete(inv);
                            setIsDeleteInviteModalOpen(true);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                          Revoke
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-xs font-medium text-muted-foreground">
                          Email
                        </TableHead>
                        <TableHead className="w-[120px] text-xs font-medium text-muted-foreground">
                          Role
                        </TableHead>
                        <TableHead className="w-[150px] text-xs font-medium text-muted-foreground">
                          Sent
                        </TableHead>
                        <TableHead className="w-[180px] text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInvitations.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="size-8 shrink-0">
                                <AvatarFallback className="text-xs">
                                  <Mail className="size-3.5" />
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="text-sm font-medium text-foreground truncate block">
                                  {inv.email}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Awaiting acceptance
                                </span>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>{renderRoleBadge(inv.role)}</TableCell>

                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(inv.created_at)}
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                loading={resendingId === inv.id}
                                onClick={() => handleResendInvite(inv)}
                              >
                                {resendingId !== inv.id && (
                                  <RotateCw className="size-3.5" />
                                )}
                                Resend
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  setInviteToDelete(inv);
                                  setIsDeleteInviteModalOpen(true);
                                }}
                              >
                                Revoke
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Invite Member Dialog */}
      <Dialog open={isInviteModalOpen} onOpenChange={setIsInviteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSendInvite} className="space-y-5">
            <DialogHeader>
              <DialogTitle>Invite member</DialogTitle>
              <DialogDescription>
                Send an email invite to give someone access to {currentOrganization?.name || "this workspace"}.
              </DialogDescription>
            </DialogHeader>

            {invitePlanError && (
              <PlanUpgradeCard
                title="Team Seat Limit Reached"
                description={invitePlanError}
                dismissible={true}
                onDismiss={() => setInvitePlanError(null)}
              />
            )}

            <div className="space-y-2">
              <Label htmlFor="invite-email">Email address</Label>
              <Input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="name@company.com"
                autoComplete="email"
              />
            </div>

            <div className="space-y-2">
              <Label>Role</Label>
              <div className="divide-y divide-border rounded-md border border-border overflow-hidden">
                {(
                  [
                    {
                      id: "staff" as const,
                      title: "Staff",
                      desc: "Can view and manage assigned documents based on custom permissions.",
                    },
                    {
                      id: "admin" as const,
                      title: "Admin",
                      desc: "Full access to settings, billing, members, and all records.",
                    },
                  ]
                ).map((role) => {
                  const selected = inviteRole === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setInviteRole(role.id)}
                      className={`w-full flex items-start justify-between gap-3 px-3.5 py-3 text-left transition-colors cursor-pointer ${
                        selected ? "bg-accent/70" : "bg-card hover:bg-muted/40"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-sm font-medium text-foreground">
                          {role.title}
                        </span>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {role.desc}
                        </p>
                      </div>
                      <div
                        className={`mt-0.5 size-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input"
                        }`}
                      >
                        {selected && <Check className="size-2.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <Separator />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsInviteModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={inviteLoading}
                disabled={!inviteEmail.trim()}
              >
                {!inviteLoading && <Send className="size-4" />}
                Send invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Member Confirmation Dialog */}
      <Dialog open={isRemoveModalOpen} onOpenChange={setIsRemoveModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove member</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">
                {memberToRemove?.name}
              </span>{" "}
              ({memberToRemove?.email}) will immediately lose access to this workspace. You can re-invite them anytime.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRemoveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={removeLoading}
              onClick={handleRemoveMember}
            >
              Remove member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Invitation Confirmation Dialog */}
      <Dialog open={isDeleteInviteModalOpen} onOpenChange={setIsDeleteInviteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke invitation</DialogTitle>
            <DialogDescription>
              The invite link sent to{" "}
              <span className="font-medium text-foreground">
                {inviteToDelete?.email}
              </span>{" "}
              will immediately expire.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteInviteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={deleteInviteLoading}
              onClick={handleDeleteInvite}
            >
              Revoke invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Member Permissions Modal */}
      {currentOrganization?.id && (
        <MemberPermissionsModal
          isOpen={isPermissionsModalOpen}
          member={selectedMemberForPermissions}
          organizationId={currentOrganization.id}
          onClose={() => {
            setIsPermissionsModalOpen(false);
            setSelectedMemberForPermissions(null);
          }}
          onUpdated={fetchMembers}
        />
      )}

      {/* Upgrade Plan Modal */}
      <UpgradePlanModal
        open={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        feature="member"
        title="Team Seat Limit Reached"
        description={
          invitePlanError ||
          "Your Free plan allows 1 user seat. Upgrade to Professional to invite team members and assign custom permissions."
        }
      />
    </div>
  );
}
