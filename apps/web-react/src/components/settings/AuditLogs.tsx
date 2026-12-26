import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  X,
  Calendar,
  Activity,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AuditLog {
  id: string;
  action: string;
  user_email?: string;
  user_name?: string;
  entity_type?: string;
  entity_id?: string;
  details?: any;
  ip_address?: string;
  created_at: string;
}

export function AuditLogs() {
  const { currentOrganization } = useAuth();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!currentOrganization?.id) return;
    try {
      setLoading(true);
      const params: any = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (actionFilter !== "all") params.action = actionFilter;
      if (entityFilter !== "all") params.entity_type = entityFilter;

      const { data } = await api.get(`/organizations/${currentOrganization.id}/audit-logs`, { params });
      if (Array.isArray(data)) {
        setLogs(data);
        setTotalPages(1);
        setTotalCount(data.length);
      } else {
        setLogs(data?.logs || data?.data || []);
        setTotalPages(data?.totalPages || 1);
        setTotalCount(data?.total || data?.count || 0);
      }
    } catch {
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [currentOrganization?.id, page, search, actionFilter, entityFilter]);

  useEffect(() => {
    setLogs([]);
    setPage(1);
    setExpandedLogId(null);
  }, [currentOrganization?.id]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const resetFilters = () => {
    setSearch("");
    setActionFilter("all");
    setEntityFilter("all");
    setPage(1);
  };

  const getActionBadgeVariant = (action: string): "success" | "warning" | "danger" | "secondary" => {
    const act = action.toUpperCase();
    if (act.includes("CREATE")) return "success";
    if (act.includes("UPDATE")) return "warning";
    if (act.includes("DELETE") || act.includes("REMOVE")) return "danger";
    return "secondary";
  };

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden py-0 gap-0">
        <CardHeader className="p-5 md:p-6 border-b border-border flex flex-row items-center justify-between gap-4">
          <div className="min-w-0">
            <CardTitle className="text-base font-semibold text-foreground">
              Audit Logs
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground mt-0.5">
              Track sensitive security events, record modifications, and user access history across your workspace.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchLogs()}
            disabled={loading}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardHeader>

        {/* Filters Toolbar */}
        <div className="p-4 border-b border-border flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, action, or entity..."
              className="pl-9 pr-8"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Filter className="size-3.5 text-muted-foreground" />
                <span>Action: {actionFilter === "all" ? "All" : actionFilter}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {["all", "CREATE", "UPDATE", "DELETE", "SEND_EMAIL", "STATUS_CHANGE"].map((act) => (
                <DropdownMenuItem key={act} onClick={() => setActionFilter(act)}>
                  {act === "all" ? "All Actions" : act}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {(search || actionFilter !== "all" || entityFilter !== "all") && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="divide-y divide-border">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
                  <Skeleton className="h-3.5 w-28 shrink-0 hidden sm:block" />
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Skeleton className="size-7 rounded-full shrink-0" />
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-16 rounded-md shrink-0" />
                  <Skeleton className="h-5 w-16 rounded-md shrink-0 hidden sm:block" />
                  <Skeleton className="h-7 w-14 rounded-md shrink-0" />
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Activity className="size-8 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium text-foreground">No audit events recorded</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Audit trail entries are logged automatically as administrative actions take place.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground">Date &amp; Time</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground">Actor</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground">Action</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground">Entity</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <React.Fragment key={log.id}>
                      <TableRow>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatDate(log.created_at)}
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">
                          {log.user_email || log.user_name || "System"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={getActionBadgeVariant(log.action)} size="sm">
                            {log.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground capitalize">
                          {log.entity_type || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {log.details ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            >
                              {isExpanded ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                              {isExpanded ? "Hide" : "Inspect"}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>

                      {isExpanded && log.details && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell colSpan={5} className="p-4">
                            <div className="bg-background rounded-md border border-border p-3 font-mono text-xs overflow-x-auto text-muted-foreground">
                              <pre>{typeof log.details === "string" ? log.details : JSON.stringify(log.details, null, 2)}</pre>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span>Page {page} of {totalPages}</span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

