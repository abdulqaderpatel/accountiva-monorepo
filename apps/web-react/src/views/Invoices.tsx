import React, { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  Upload,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  Send,
  Pencil,
  Check,
  FileSpreadsheet,
  FileUp,
  Bookmark as BookmarkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StickyPageHeader } from "@/components/ui/StickyPageHeader";
import { BulkActionBar } from "@/components/ui/BulkActionBar";
import { BulkConfirmDialog } from "@/components/ui/BulkConfirmDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { StatusDot, getDocumentStatusTone } from "@/components/ui/status-dot";
import { BulkUploadModal } from "@/components/ui/BulkUploadModal";
import { ImportSourceModal } from "@/components/invoices/ImportSourceModal";
import { ZohoImportModal } from "@/components/invoices/ZohoImportModal";
import { PaginationBar } from "@/components/ui/PaginationBar";
import {
  formatCurrency,
  formatDate,
  exportToCsv,
  exportToJson,
  type InvoiceStatus,
} from "@accountiva/shared";
import {
  useInvoices,
  useDeleteInvoice,
  useUpdateInvoiceStatus,
  useBulkUpdateInvoiceStatus,
} from "@accountiva/api";
import { CreateInvoiceModal } from "@/components/invoices/CreateInvoiceModal";
import { InvoiceDetailModal } from "@/components/invoices/InvoiceDetailModal";
import { InvoicePreviewModal } from "@/components/invoices/InvoicePreviewModal";
import { SendInvoiceModal } from "@/components/invoices/SendInvoiceModal";
import { InvoiceFilterBar, InvoiceFiltersState } from "@/components/invoices/InvoiceFilterBar";
import { ViewGuard } from "@/components/auth/ViewGuard";
import { useBookmarks } from "@/context/BookmarkContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { quickCreate } from "@/lib/quickCreate";

interface InvoiceRecord {
  id: string;
  customerName?: string;
  customerId?: string;
  customers?: { name: string; email?: string };
  invoiceNumber: string;
  date?: string;
  issueDate?: string;
  dueDate: string;
  amount: number;
  subtotal?: number;
  taxAmount?: number;
  taxPercent?: number;
  notes?: string;
  status: string;
  items?: any[];
  customFields?: Record<string, any>;
}

export function Invoices() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<InvoiceFiltersState>({
    status: "All",
    timeframe: "all",
    minAmount: null,
    maxAmount: null,
    bookmarkedOnly: false,
  });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const handleUpdateFilter = <K extends keyof InvoiceFiltersState>(
    key: K,
    value: InvoiceFiltersState[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters({
      status: "All",
      timeframe: "all",
      minAmount: null,
      maxAmount: null,
      bookmarkedOnly: false,
    });
    setPage(1);
  };

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportSourceOpen, setIsImportSourceOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [isZohoImportOpen, setIsZohoImportOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceRecord | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [autoPrintPreview, setAutoPrintPreview] = useState(false);
  const [emailInvoice, setEmailInvoice] = useState<InvoiceRecord | null>(null);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; num: string } | null>(null);

  React.useEffect(() => {
    if (quickCreate.consume("invoice")) {
      setEditingInvoice(null);
      setIsCreateOpen(true);
    }
    return quickCreate.subscribe((action) => {
      if (action === "invoice") {
        quickCreate.consume("invoice");
        setEditingInvoice(null);
        setIsCreateOpen(true);
      }
    });
  }, []);

  const { currentOrganization } = useAuth();
  const currentOrgId = currentOrganization?.id;

  // Reset page-level state and selections when workspace changes
  React.useEffect(() => {
    setSelectedIds(new Set());
    setSelectedInvoice(null);
    setEditingInvoice(null);
    setEmailInvoice(null);
    setPage(1);
    setSearch("");
    handleResetFilters();
  }, [currentOrgId]);

  const debouncedSearch = useDebouncedValue(search, 250);
  const { data: apiInvoices, isLoading, refetch } = useInvoices({
    search: debouncedSearch || undefined,
  });

  const deleteInvoiceMutation = useDeleteInvoice();
  const updateStatusMutation = useUpdateInvoiceStatus();
  const bulkUpdateStatusMutation = useBulkUpdateInvoiceStatus();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const handleToggleBookmark = (inv: InvoiceRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    toggleBookmark({
      entity_type: "invoice",
      entity_id: inv.id,
      title: inv.invoiceNumber,
      subtitle: inv.customerName || inv.customers?.name || null,
      route: "/invoices",
      metadata: {
        amount: inv.amount,
        status: inv.status,
        date: inv.issueDate,
        customerName: inv.customerName || inv.customers?.name,
      },
    });
  };

  const rawInvoices: InvoiceRecord[] = useMemo(() => {
    if (Array.isArray(apiInvoices)) return apiInvoices;
    if (Array.isArray(apiInvoices?.data)) return apiInvoices.data;
    if (Array.isArray(apiInvoices?.invoices)) return apiInvoices.invoices;
    return [];
  }, [apiInvoices]);

  // Compute stats across all raw invoices
  const stats = useMemo(() => {
    const outstanding = rawInvoices
      .filter((i) => {
        const s = String(i.status || "").toLowerCase();
        return s === "outstanding";
      })
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const overdue = rawInvoices
      .filter((i) => {
        const s = String(i.status || "").toLowerCase();
        return s === "overdue";
      })
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const paid = rawInvoices
      .filter((i) => {
        const s = String(i.status || "").toLowerCase();
        return s === "paid";
      })
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    return [
      {
        title: "Total Outstanding",
        amount: formatCurrency(outstanding),
        subText: "across all clients",
        icon: Clock,
        iconColor: "text-warning",
      },
      {
        title: "Overdue",
        amount: formatCurrency(overdue),
        subText: "unpaid past due",
        icon: AlertCircle,
        iconColor: "text-destructive",
      },
      {
        title: "Paid (Total)",
        amount: formatCurrency(paid),
        subText: "collected revenue",
        icon: CheckCircle2,
        iconColor: "text-success",
      },
    ];
  }, [rawInvoices]);

  // Filtered list based on search, status, timeframe, amount, and bookmarks
  const filteredInvoices = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return rawInvoices.filter((inv) => {
      const custName = inv.customerName || inv.customers?.name || "";
      const matchesSearch =
        custName.toLowerCase().includes(search.toLowerCase()) ||
        (inv.invoiceNumber && inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;

      // 1. Status Filter
      const s = String(inv.status || "").toLowerCase();
      if (filters.status && filters.status !== "All") {
        if (filters.status === "Draft" && s !== "draft") return false;
        if (
          (filters.status === "Due" || filters.status === "Outstanding") &&
          s !== "outstanding" &&
          s !== "due"
        )
          return false;
        if (filters.status === "Paid" && s !== "paid") return false;
        if (filters.status === "Overdue" && s !== "overdue") return false;
      }

      // 2. Timeframe Filter
      if (filters.timeframe && filters.timeframe !== "all") {
        const dueDate = inv.dueDate ? new Date(inv.dueDate) : null;
        const issueDate = inv.issueDate ? new Date(inv.issueDate) : null;
        const targetDate = dueDate || issueDate;

        if (filters.timeframe === "overdue") {
          if (s === "paid" || !dueDate || dueDate >= today) return false;
        } else if (filters.timeframe === "due_soon") {
          const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          if (s === "paid" || !dueDate || dueDate < today || dueDate > sevenDaysFromNow) return false;
        } else if (filters.timeframe === "this_month") {
          if (
            !targetDate ||
            targetDate.getFullYear() !== now.getFullYear() ||
            targetDate.getMonth() !== now.getMonth()
          )
            return false;
        } else if (filters.timeframe === "last_month") {
          const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
          const lastMonthYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
          if (
            !targetDate ||
            targetDate.getFullYear() !== lastMonthYear ||
            targetDate.getMonth() !== lastMonth
          )
            return false;
        }
      }

      // 3. Amount Range Filter
      const amount = Number(inv.amount || 0);
      if (filters.minAmount != null && !isNaN(filters.minAmount) && amount < filters.minAmount) {
        return false;
      }
      if (filters.maxAmount != null && !isNaN(filters.maxAmount) && amount > filters.maxAmount) {
        return false;
      }

      // 4. Bookmarked Filter
      if (filters.bookmarkedOnly && !isBookmarked("invoice", inv.id)) {
        return false;
      }

      return true;
    });
  }, [rawInvoices, search, filters, isBookmarked]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredInvoices.length / pageSize) || 1;

  useEffect(() => {
    if (page > totalPages) {
      setPage(Math.max(1, totalPages));
    }
  }, [page, totalPages]);

  const paginatedInvoices = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredInvoices.slice(start, start + pageSize);
  }, [filteredInvoices, page, pageSize]);

  // Bulk selection helpers
  const isAllSelected =
    paginatedInvoices.length > 0 && paginatedInvoices.every((i) => selectedIds.has(i.id));
  const isIndeterminate =
    paginatedInvoices.some((i) => selectedIds.has(i.id)) && !isAllSelected;

  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (isAllSelected) {
      paginatedInvoices.forEach((i) => next.delete(i.id));
    } else {
      paginatedInvoices.forEach((i) => next.add(i.id));
    }
    setSelectedIds(next);
  };

  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleDeleteInvoice = (id: string, num: string) => {
    setPendingDelete({ id, num });
  };

  const confirmDeleteInvoice = async () => {
    if (!pendingDelete) return;
    const { id, num } = pendingDelete;
    try {
      await deleteInvoiceMutation.mutateAsync(id);
      toast.success(`Invoice ${num} deleted`);
      const next = new Set(selectedIds);
      next.delete(id);
      setSelectedIds(next);
      setPendingDelete(null);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete invoice");
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      for (const id of Array.from(selectedIds)) {
        await deleteInvoiceMutation.mutateAsync(id);
      }
      toast.success(`Deleted ${selectedIds.size} invoice(s)`);
      setSelectedIds(new Set());
      setShowBulkDeleteConfirm(false);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete selected invoices");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkStatus = async (status: InvoiceStatus) => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    try {
      await bulkUpdateStatusMutation.mutateAsync({ ids, status });
      toast.success(`Marked ${ids.length} invoice(s) as ${status}`);
      setSelectedIds(new Set());
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to update invoices");
    }
  };

  const handleStatusUpdate = async (invoice: InvoiceRecord, status: InvoiceStatus) => {
    try {
      await updateStatusMutation.mutateAsync({ id: invoice.id, status });
      toast.success(
        status === "Outstanding"
          ? `Invoice ${invoice.invoiceNumber} finalized`
          : `Invoice ${invoice.invoiceNumber} marked as ${status}`,
      );
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error || err.message || "Failed to update status");
    }
  };

  const handleBulkExport = (format: "csv" | "json") => {
    const target = selectedIds.size > 0
      ? rawInvoices.filter((i) => selectedIds.has(i.id))
      : filteredInvoices;

    if (!target || target.length === 0) {
      toast.error("No invoices available to export");
      return;
    }
    const exportData = target.map((inv) => ({
      "Invoice #": inv.invoiceNumber || "N/A",
      Customer: inv.customerName || inv.customers?.name || "N/A",
      Date: formatDate(inv.date || inv.issueDate),
      "Due Date": formatDate(inv.dueDate),
      Amount: inv.amount,
      Status: inv.status,
      Notes: inv.notes || "",
    }));

    if (format === "csv") {
      exportToCsv(exportData, "invoices");
    } else {
      exportToJson(exportData, "invoices");
    }
    toast.success(`Exported ${exportData.length} invoice(s) as ${format.toUpperCase()}`);
  };

  const renderStatusBadge = (status: string) => {
    const label = status ? String(status) : "Draft";
    return <StatusDot tone={getDocumentStatusTone(label)} label={label} />;
  };

  return (
    <ViewGuard module="invoices">
      <div className="flex-1 flex flex-col w-full">
      {/* Sticky Transitional Header */}
      <StickyPageHeader
        title="Invoices"
        subtitle="Manage, track, and send invoices to clients"
        icon={FileText}
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsImportSourceOpen(true)}
          >
            <FileUp className="size-4 text-muted-foreground" />
            Import Invoices
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingInvoice(null);
              setIsCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Invoice
          </Button>
        </div>
      </StickyPageHeader>

      <div className="px-4 sm:px-6 md:px-8 pt-2 pb-24 max-w-7xl mx-auto space-y-6 flex-1 w-full">
        {/* KPI Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {isLoading && rawInvoices.length === 0 ? (
            [1, 2, 3].map((i) => (
              <Card key={i} size="sm" className="gap-2 py-4">
                <CardContent className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="size-4 rounded" />
                  </div>
                  <Skeleton className="h-8 w-32" />
                  <Skeleton className="h-3 w-40" />
                </CardContent>
              </Card>
            ))
          ) : (
            stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.title} size="sm" className="gap-2 py-4">
                  <CardContent className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">
                        {stat.title}
                      </span>
                      <Icon className={`size-4 shrink-0 ${stat.iconColor}`} />
                    </div>
                    <div className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                      {stat.amount}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {stat.subText}
                    </p>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Filter & Table Card */}
        <div className="rounded-lg border border-border bg-card shadow-xs overflow-hidden min-h-[300px]">
          <div className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 border-b border-border">
            {/* Search Input */}
            <div className="relative w-full sm:w-64 md:w-72 lg:w-80 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search clients, invoices..."
                className="pl-9 pr-8"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Invoice Faceted Filter Bar */}
            <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar justify-start md:justify-end shrink-0 max-w-full py-1.5 -my-1.5">
              <InvoiceFilterBar
                filters={filters}
                onUpdateFilter={handleUpdateFilter}
                onResetFilters={handleResetFilters}
              />
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border/60">
            {isLoading && paginatedInvoices.length === 0 ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                  <Skeleton className="h-4 w-40" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                </div>
              ))
            ) : paginatedInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-12 px-4 text-center">
                <div className="size-12 rounded-lg bg-muted/60 flex items-center justify-center">
                  <FileText className="size-6 text-muted-foreground/60" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">No invoices found</h3>
                  <p className="text-xs text-muted-foreground">
                    Create and issue your first invoice to get paid faster.
                  </p>
                </div>
              </div>
            ) : (
              paginatedInvoices.map((inv) => {
                const isRowSelected = selectedIds.has(inv.id);
                return (
                  <div
                    key={inv.id}
                    onClick={() => setSelectedInvoice(inv)}
                    className={`p-4 space-y-2 active:bg-muted/60 transition-colors cursor-pointer ${
                      isRowSelected ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isRowSelected}
                            onCheckedChange={() => toggleSelect(inv.id)}
                            aria-label={`Select invoice ${inv.invoiceNumber}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-sm font-semibold text-foreground truncate">
                            {inv.invoiceNumber}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {inv.customerName || inv.customers?.name || "Client"}
                          </div>
                        </div>
                      </div>
                      {renderStatusBadge(inv.status)}
                    </div>
                    <div className="flex items-center justify-between pl-7 pt-1 text-xs">
                      <span className="text-muted-foreground">Due {formatDate(inv.dueDate)}</span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatCurrency(inv.amount)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Table (Desktop) */}
          <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[48px] px-4 text-center">
                  <Checkbox
                    checked={isAllSelected ? true : isIndeterminate ? "indeterminate" : false}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Select all invoices"
                  />
                </TableHead>
                <TableHead className="w-[170px] text-xs font-medium text-muted-foreground">
                  Invoice #
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  Client
                </TableHead>
                <TableHead className="w-[150px] text-xs font-medium text-muted-foreground">
                  Due Date
                </TableHead>
                <TableHead className="w-[150px] text-right text-xs font-medium text-muted-foreground">
                  Amount
                </TableHead>
                <TableHead className="w-[160px] text-center text-xs font-medium text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="w-[60px] text-right" />
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-border/60">
              {isLoading && paginatedInvoices.length === 0 ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <TableRow key={i} className="border-b border-border/60">
                    <TableCell className="py-4 px-4 text-center">
                      <Skeleton className="size-4 mx-auto rounded" />
                    </TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-center"><Skeleton className="h-6 w-20 rounded-md mx-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="size-8 ml-auto rounded-lg" /></TableCell>
                  </TableRow>
                ))
              ) : paginatedInvoices.length === 0 ? (
                <TableEmpty colSpan={7}>
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-8">
                    <div className="size-12 rounded-lg bg-muted/60 flex items-center justify-center">
                      <FileText className="size-6 text-muted-foreground/60" />
                    </div>
                    <div className="space-y-1 text-center">
                      <h3 className="text-sm font-bold text-foreground">No invoices found</h3>
                      <p className="text-xs text-muted-foreground">
                        {search ||
                        (filters.status && filters.status !== "All") ||
                        (filters.timeframe && filters.timeframe !== "all") ||
                        filters.minAmount != null ||
                        filters.maxAmount != null ||
                        filters.bookmarkedOnly
                          ? "No invoices match the selected filter criteria."
                          : "Create and issue your first invoice to get paid faster."}
                      </p>
                    </div>
                  </div>
                </TableEmpty>
              ) : (
                paginatedInvoices.map((inv) => {
                  const isRowSelected = selectedIds.has(inv.id);
                  return (
                    <TableRow
                      key={inv.id}
                      data-state={isRowSelected ? "selected" : undefined}
                      onClick={() => setSelectedInvoice(inv)}
                      className={`hover:bg-muted/40 transition-colors group cursor-pointer ${
                        isRowSelected ? "bg-primary/5" : ""
                      }`}
                    >
                      <TableCell className="py-4 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isRowSelected}
                          onCheckedChange={() => toggleSelect(inv.id)}
                          aria-label={`Select invoice ${inv.invoiceNumber}`}
                        />
                      </TableCell>

                      <TableCell className="py-4 px-6 font-mono text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                        {inv.invoiceNumber}
                      </TableCell>

                      <TableCell className="py-4 px-6">
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground">
                            {inv.customerName || inv.customers?.name || "Client"}
                          </span>
                          {inv.customers?.email && (
                            <span className="text-xs text-muted-foreground">
                              {inv.customers.email}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-4 px-6 text-xs text-muted-foreground font-medium">
                        {formatDate(inv.dueDate)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right font-mono text-xs font-bold text-foreground">
                        {formatCurrency(inv.amount)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-center">
                        {renderStatusBadge(inv.status)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => handleToggleBookmark(inv, e)}
                            className="p-1.5 rounded-lg text-muted-foreground/50 hover:text-foreground transition-colors cursor-pointer"
                            title={isBookmarked("invoice", inv.id) ? "Remove Bookmark" : "Bookmark Invoice"}
                          >
                            <BookmarkIcon
                              className={`size-3.5 transition-colors ${
                                isBookmarked("invoice", inv.id)
                                  ? "fill-primary text-primary"
                                  : "text-muted-foreground/40 hover:text-foreground"
                              }`}
                            />
                          </button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="size-8 rounded-lg text-muted-foreground/70 hover:text-foreground hover:bg-primary/10 transition-colors opacity-70 group-hover:opacity-100 cursor-pointer"
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                onClick={(e) => handleToggleBookmark(inv, e)}
                                className="cursor-pointer gap-2 text-xs font-medium"
                              >
                                <BookmarkIcon
                                  className={`size-3.5 ${
                                    isBookmarked("invoice", inv.id)
                                      ? "fill-primary text-primary"
                                      : "text-muted-foreground"
                                  }`}
                                />
                                {isBookmarked("invoice", inv.id) ? "Remove Bookmark" : "Bookmark Invoice"}
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={() => setSelectedInvoice(inv)}
                                className="cursor-pointer gap-2 text-xs font-medium"
                              >
                                <Eye className="size-3.5 text-muted-foreground" />
                                View Preview
                              </DropdownMenuItem>

                            {String(inv.status || "").toLowerCase() === "draft" && (
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditingInvoice(inv);
                                  setIsCreateOpen(true);
                                }}
                                className="cursor-pointer gap-2 text-xs font-medium"
                              >
                                <Pencil className="size-3.5 text-muted-foreground" />
                                Edit Invoice
                              </DropdownMenuItem>
                            )}

                            {inv.status === "Draft" && (
                              <DropdownMenuItem
                                onClick={() => void handleStatusUpdate(inv, "Outstanding")}
                                disabled={updateStatusMutation.isPending}
                                className="cursor-pointer gap-2 text-xs font-medium text-info"
                              >
                                <Send className="size-3.5" />
                                Finalize Invoice
                              </DropdownMenuItem>
                            )}

                            {inv.status !== "Paid" && (
                              <DropdownMenuItem
                                onClick={() => void handleStatusUpdate(inv, "Paid")}
                                disabled={updateStatusMutation.isPending}
                                className="cursor-pointer gap-2 text-xs font-medium text-success"
                              >
                                <Check className="size-3.5" />
                                Mark as Paid
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuItem
                              onClick={() => setEmailInvoice(inv)}
                              className="cursor-pointer gap-2 text-xs font-medium"
                            >
                              <Send className="size-3.5 text-muted-foreground" />
                              Send via Email
                            </DropdownMenuItem>

                            <DropdownMenuSeparator className="my-1 bg-border/60" />

                            <DropdownMenuItem
                              onClick={() => handleDeleteInvoice(inv.id, inv.invoiceNumber)}
                              className="cursor-pointer gap-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3.5" />
                              Delete Invoice
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          </div>

          {/* Pagination Controls */}
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={filteredInvoices.length}
            totalPages={totalPages}
            label="Invoices"
            onPageChange={setPage}
          />
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={filteredInvoices.length}
        label="invoices"
        enableExport={true}
        onClearSelection={() => setSelectedIds(new Set())}
        onDelete={() => setShowBulkDeleteConfirm(true)}
        onExport={handleBulkExport}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={bulkUpdateStatusMutation.isPending}
              className="h-8 text-xs font-bold gap-1.5 bg-background border-border shadow-xs cursor-pointer"
            >
              Status
              <ChevronRight className="size-3.5 rotate-90 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="w-40">
            <DropdownMenuItem onClick={() => void handleBulkStatus("Draft")} className="text-xs cursor-pointer">
              Mark as Draft
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleBulkStatus("Outstanding")} className="text-xs cursor-pointer">
              Mark as Outstanding
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleBulkStatus("Paid")} className="text-xs cursor-pointer">
              Mark as Paid
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </BulkActionBar>

      {/* Bulk Delete Confirm Dialog */}
      <BulkConfirmDialog
        open={showBulkDeleteConfirm}
        count={selectedIds.size}
        itemLabel="invoice"
        isPending={isBulkDeleting}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDeleteConfirm}
      />

      {/* Single Invoice Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete invoice?"
        description={
          pendingDelete
            ? `Move invoice ${pendingDelete.num} to trash? You can restore it from Recently Deleted.`
            : ""
        }
        confirmLabel="Move to Trash"
        loading={deleteInvoiceMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteInvoice}
      />

      {/* Import Source Selector Modal */}
      <ImportSourceModal
        isOpen={isImportSourceOpen}
        onClose={() => setIsImportSourceOpen(false)}
        onSelectAccountiva={() => setIsBulkUploadOpen(true)}
        onSelectZoho={() => setIsZohoImportOpen(true)}
      />

      {/* Zoho Books Importer Modal */}
      <ZohoImportModal
        isOpen={isZohoImportOpen}
        onClose={() => setIsZohoImportOpen(false)}
        onSuccess={() => refetch()}
      />

      {/* Bulk Upload Modal */}
      <BulkUploadModal
        open={isBulkUploadOpen}
        entity="invoices"
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => refetch()}
      />

      {/* Create / Edit Invoice Modal */}
      <CreateInvoiceModal
        isOpen={isCreateOpen}
        invoiceToEdit={editingInvoice}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingInvoice(null);
        }}
        onSuccess={() => refetch()}
        onSaveAndPrint={(savedInvoice) => {
          setAutoPrintPreview(true);
          setSelectedInvoice(savedInvoice);
        }}
      />

      {/* Invoice Multi-Template Preview Modal */}
      <InvoicePreviewModal
        open={Boolean(selectedInvoice)}
        invoice={selectedInvoice}
        autoPrint={autoPrintPreview}
        onAutoPrintDone={() => setAutoPrintPreview(false)}
        onClose={() => {
          setAutoPrintPreview(false);
          setSelectedInvoice(null);
        }}
        onSuccess={() => refetch()}
      />

      {/* Send Invoice Modal */}
      {emailInvoice && (
        <SendInvoiceModal
          isOpen={Boolean(emailInvoice)}
          invoiceId={emailInvoice.id}
          invoiceNumber={emailInvoice.invoiceNumber}
          customerEmail={emailInvoice.customers?.email || ""}
          customerName={emailInvoice.customerName || emailInvoice.customers?.name || "Client"}
          onClose={() => setEmailInvoice(null)}
        />
      )}
      </div>
    </ViewGuard>
  );
}

export default Invoices;
