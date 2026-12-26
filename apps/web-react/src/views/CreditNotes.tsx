import React, { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  CreditCard,
  Clock,
  CheckCircle2,
  Trash2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  Pencil,
  FileSpreadsheet,
  IndianRupee,
  Eye,
  Link as LinkIcon,
  Printer,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StickyPageHeader } from "@/components/ui/StickyPageHeader";
import { BulkActionBar } from "@/components/ui/BulkActionBar";
import { BulkConfirmDialog } from "@/components/ui/BulkConfirmDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { StatusDot, getDocumentStatusTone } from "@/components/ui/status-dot";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { Modal } from "@/components/ui/modal";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import {
  formatCurrency,
  formatDate,
  getDocumentSummaryDetails,
  exportToCsv,
  exportToJson,
} from "@accountiva/shared";
import {
  fetchCreditNote,
  useCreditNotes,
  useDeleteCreditNote,
  useUpdateCreditNoteStatus,
  useSendCreditNote,
} from "@accountiva/api";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { printDocument } from "@/lib/printDocument";
import { CreateCreditNoteModal } from "@/components/credit-notes/CreateCreditNoteModal";
import {
  ApplyCreditNoteModal,
  type ApplicableCreditNote,
} from "@/components/credit-notes/ApplyCreditNoteModal";
import { ViewGuard } from "@/components/auth/ViewGuard";
import { toast } from "sonner";
import { quickCreate } from "@/lib/quickCreate";
import { useAuth } from "@/context/AuthContext";

interface CreditNoteRecord {
  id: string;
  customerId?: string;
  customerName?: string;
  customers?: { name: string; email?: string };
  creditNoteNumber: string;
  invoiceNumber?: string;
  date?: string;
  amount: number;
  remainingAmount?: number;
  reason?: string;
  notes?: string;
  referenceNumber?: string;
  referenceInvoiceId?: string;
  billingAddress?: string;
  shippingAddress?: string;
  termsConditions?: string;
  subtotal?: number;
  discountType?: string;
  discountValue?: number;
  discountAmount?: number;
  adjustment?: number;
  taxPercent?: number;
  taxAmount?: number;
  items?: Array<{
    id?: string;
    itemId?: string;
    itemName?: string;
    description?: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
  applications?: Array<{
    id: string;
    invoiceId?: string;
    invoiceNumber?: string;
    appliedAt?: string;
    amountApplied: number;
  }>;
  status: string;
  customFields?: Record<string, any>;
}

export function CreditNotes() {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCreditNote, setEditingCreditNote] = useState<CreditNoteRecord | null>(null);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<CreditNoteRecord | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [creditNoteToApply, setCreditNoteToApply] = useState<ApplicableCreditNote | null>(null);
  const [emailCreditNote, setEmailCreditNote] = useState<CreditNoteRecord | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [pendingAction, setPendingAction] = useState<{
    type: "delete" | "void";
    creditNote: CreditNoteRecord;
  } | null>(null);

  React.useEffect(() => {
    if (quickCreate.consume("creditNote" as any)) {
      setEditingCreditNote(null);
      setIsCreateOpen(true);
    }
  }, []);

  const { currentOrganization } = useAuth();
  const currentOrgId = currentOrganization?.id;

  // Reset page-level state and selections when workspace changes
  React.useEffect(() => {
    setSelectedIds(new Set());
    setEditingCreditNote(null);
    setIsCreateOpen(false);
    setSelectedDetail(null);
    setCreditNoteToApply(null);
    setIsPreviewOpen(false);
    setPage(1);
    setSearch("");
    setActiveFilter("All");
  }, [currentOrgId]);

  const { data: apiCreditNotes, isLoading, refetch } = useCreditNotes();
  const deleteCreditNoteMutation = useDeleteCreditNote();
  const updateCreditNoteStatusMutation = useUpdateCreditNoteStatus();
  const sendCreditNoteMutation = useSendCreditNote();

  const creditNoteList: CreditNoteRecord[] = useMemo(() => {
    if (Array.isArray(apiCreditNotes)) return apiCreditNotes;
    if (Array.isArray(apiCreditNotes?.data)) return apiCreditNotes.data;
    if (Array.isArray(apiCreditNotes?.creditNotes)) return apiCreditNotes.creditNotes;
    return [];
  }, [apiCreditNotes]);

  // Compute 3 KPI stats matching CreditNotes.vue
  const stats = useMemo(() => {
    const totalIssued = creditNoteList
      .filter((cn) => cn.status !== "Void")
      .reduce((sum, cn) => sum + (Number(cn.amount) || 0), 0);

    const totalApplied = creditNoteList
      .filter((cn) => cn.status !== "Void")
      .reduce((sum, cn) => {
        const amt = Number(cn.amount) || 0;
        const rem = Number(cn.remainingAmount ?? (cn.status === "Closed" ? 0 : amt));
        return sum + (amt - rem);
      }, 0);

    const remainingBalance = creditNoteList
      .filter((cn) => cn.status === "Open" || cn.status === "OPEN")
      .reduce((sum, cn) => sum + (Number(cn.remainingAmount ?? cn.amount) || 0), 0);

    return [
      {
        title: "Total Issued Credits",
        amount: formatCurrency(totalIssued),
        subText: "customer credits issued",
        icon: IndianRupee,
        iconColor: "text-warning",
      },
      {
        title: "Total Applied Credits",
        amount: formatCurrency(totalApplied),
        subText: "settled against invoices",
        icon: CheckCircle2,
        iconColor: "text-success",
      },
      {
        title: "Remaining Credit Balance",
        amount: formatCurrency(remainingBalance),
        subText: "available for future invoices",
        icon: Clock,
        iconColor: "text-muted-foreground",
      },
    ];
  }, [creditNoteList]);

  const filteredCreditNotes = useMemo(() => {
    return creditNoteList.filter((cn) => {
      const custName = cn.customerName || cn.customers?.name || "";
      const matchesSearch =
        custName.toLowerCase().includes(search.toLowerCase()) ||
        (cn.creditNoteNumber && cn.creditNoteNumber.toLowerCase().includes(search.toLowerCase()));

      const s = String(cn.status || "").toLowerCase();
      let matchesFilter = true;
      if (activeFilter === "Draft") matchesFilter = s === "draft";
      else if (activeFilter === "Open") matchesFilter = s === "open";
      else if (activeFilter === "Closed") matchesFilter = s === "closed";
      else if (activeFilter === "Void") matchesFilter = s === "void";

      return matchesSearch && matchesFilter;
    });
  }, [creditNoteList, search, activeFilter]);

  const totalPages = Math.ceil(filteredCreditNotes.length / pageSize) || 1;

  useEffect(() => {
    if (page > totalPages) {
      setPage(Math.max(1, totalPages));
    }
  }, [page, totalPages]);

  const paginatedCreditNotes = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredCreditNotes.slice(start, start + pageSize);
  }, [filteredCreditNotes, page, pageSize]);

  // Bulk selection helpers
  const isAllSelected =
    paginatedCreditNotes.length > 0 && paginatedCreditNotes.every((i) => selectedIds.has(i.id));
  const isIndeterminate =
    paginatedCreditNotes.some((i) => selectedIds.has(i.id)) && !isAllSelected;

  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (isAllSelected) {
      paginatedCreditNotes.forEach((i) => next.delete(i.id));
    } else {
      paginatedCreditNotes.forEach((i) => next.add(i.id));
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

  const isApplied = (creditNote: CreditNoteRecord) =>
    String(creditNote.status).toLowerCase() === "closed" ||
    Number(creditNote.remainingAmount ?? creditNote.amount) < Number(creditNote.amount) ||
    Boolean(creditNote.applications?.length);

  const handleDelete = (creditNote: CreditNoteRecord) => {
    setPendingAction({ type: "delete", creditNote });
  };

  const executeDelete = async (creditNote: CreditNoteRecord) => {
    try {
      await deleteCreditNoteMutation.mutateAsync(creditNote.id);
      toast.success(`Credit Note ${creditNote.creditNoteNumber} moved to Trash`);
      const next = new Set(selectedIds);
      next.delete(creditNote.id);
      setSelectedIds(next);
      if (selectedDetail?.id === creditNote.id) {
        setIsPreviewOpen(false);
        setSelectedDetail(null);
      }
      setPendingAction(null);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete credit note");
    }
  };

  const loadCreditNoteDetail = async (creditNote: CreditNoteRecord) => {
    const detail = await fetchCreditNote(creditNote.id) as CreditNoteRecord;
    return { ...creditNote, ...detail };
  };

  const handleViewPreview = async (creditNote: CreditNoteRecord) => {
    setSelectedDetail(creditNote);
    setIsPreviewOpen(true);
    setIsPreviewLoading(true);
    try {
      setSelectedDetail(await loadCreditNoteDetail(creditNote));
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to load credit note details");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleEdit = async (creditNote: CreditNoteRecord) => {
    setActionLoading(`${creditNote.id}-edit`);
    try {
      const detail = await loadCreditNoteDetail(creditNote);
      setEditingCreditNote(detail);
      setIsCreateOpen(true);
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to load credit note details");
    } finally {
      setActionLoading("");
    }
  };

  const handleVoid = (creditNote: CreditNoteRecord) => {
    setPendingAction({ type: "void", creditNote });
  };

  const executeVoid = async (creditNote: CreditNoteRecord) => {
    setActionLoading(`${creditNote.id}-void`);
    try {
      await updateCreditNoteStatusMutation.mutateAsync({ id: creditNote.id, status: "Void" });
      toast.success("Credit Note voided successfully");
      if (selectedDetail?.id === creditNote.id) {
        setSelectedDetail({ ...selectedDetail, status: "Void" });
      }
      setPendingAction(null);
    } catch (error: any) {
      toast.error(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to void Credit Note",
      );
    } finally {
      setActionLoading("");
    }
  };

  const handlePrintCreditNote = (cn?: CreditNoteRecord | null) => {
    const target = document.getElementById("credit-note-print-container");
    if (target instanceof HTMLElement) {
      printDocument(
        target,
        `CreditNote-${cn?.creditNoteNumber || selectedDetail?.creditNoteNumber || "CN"}`,
      );
    } else {
      window.print();
    }
  };

  const openEmailModal = (cn: CreditNoteRecord) => {
    const customerEmail = cn.customers?.email || "";
    const customerName = cn.customerName || cn.customers?.name || "Customer";
    setEmailCreditNote(cn);
    setEmailTo(customerEmail);
    setEmailSubject(`Credit Note ${cn.creditNoteNumber}`);
    setEmailMessage(
      `Dear ${customerName},\n\nPlease find the details for Credit Note ${cn.creditNoteNumber} dated ${formatDate(cn.date)} for ${formatCurrency(cn.amount)}.\n\nThank you.`,
    );
  };

  const handleSendCreditNoteEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailCreditNote) return;
    if (!emailTo.trim()) {
      toast.error("Please enter a recipient email address.");
      return;
    }
    try {
      await sendCreditNoteMutation.mutateAsync({
        id: emailCreditNote.id,
        payload: {
          recipientEmail: emailTo.trim(),
          subject: emailSubject.trim() || `Credit Note ${emailCreditNote.creditNoteNumber}`,
          message: emailMessage.trim(),
        },
      });
      toast.success(`Credit Note ${emailCreditNote.creditNoteNumber} sent to ${emailTo.trim()}`);
      setEmailCreditNote(null);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Email service unavailable — opening your email client instead.";
      toast.info(msg);
      const mailto = `mailto:${encodeURIComponent(emailTo.trim())}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailMessage)}`;
      window.open(mailto, "_blank", "noopener,noreferrer");
      setEmailCreditNote(null);
    }
  };

  const openApplyModal = (creditNote: CreditNoteRecord) => {
    if (!creditNote.customerId) {
      toast.error("This credit note is missing its customer reference");
      return;
    }
    setCreditNoteToApply({
      id: creditNote.id,
      creditNoteNumber: creditNote.creditNoteNumber,
      customerId: creditNote.customerId,
      amount: Number(creditNote.amount),
      remainingAmount: Number(creditNote.remainingAmount ?? creditNote.amount),
    });
  };

  const refreshAppliedCreditNote = async () => {
    if (!creditNoteToApply) return 0;
    const detail = await fetchCreditNote(creditNoteToApply.id) as CreditNoteRecord;
    const remainingAmount = Number(detail.remainingAmount) || 0;
    setCreditNoteToApply((current) => current ? { ...current, remainingAmount } : current);
    if (selectedDetail?.id === detail.id) {
      setSelectedDetail((current) => current ? { ...current, ...detail } : current);
    }
    await refetch();
    return remainingAmount;
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      for (const id of Array.from(selectedIds)) {
        await deleteCreditNoteMutation.mutateAsync(id);
      }
      toast.success(`Deleted ${selectedIds.size} credit note(s)`);
      setSelectedIds(new Set());
      setShowBulkDeleteConfirm(false);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete selected credit notes");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkExport = (format: "csv" | "json") => {
    const target = selectedIds.size > 0
      ? creditNoteList.filter((c) => selectedIds.has(c.id))
      : filteredCreditNotes;

    if (!target || target.length === 0) {
      toast.error("No credit notes available to export");
      return;
    }
    const exportData = target.map((cn) => ({
      "Credit Note #": cn.creditNoteNumber || "N/A",
      Customer: cn.customerName || cn.customers?.name || "N/A",
      Date: formatDate(cn.date),
      Amount: cn.amount,
      "Remaining Balance": cn.remainingAmount ?? cn.amount,
      Status: cn.status,
    }));

    if (format === "csv") {
      exportToCsv(exportData, "credit-notes");
    } else {
      exportToJson(exportData, "credit-notes");
    }
    toast.success(`Exported ${exportData.length} credit note(s) as ${format.toUpperCase()}`);
  };

  const renderStatusBadge = (status: string) => {
    const label = status ? String(status) : "Draft";
    return <StatusDot tone={getDocumentStatusTone(label)} label={label} />;
  };

  const filters = ["All", "Draft", "Open", "Closed", "Void"];

  return (
    <ViewGuard module="creditNotes">
      <div className="flex-1 flex flex-col w-full">
      {/* Sticky Transitional Header */}
      <StickyPageHeader
        title="Credit Notes"
        subtitle="Manage customer credit adjustments, returns, and invoice balance write-offs"
        icon={CreditCard}
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleBulkExport("csv")}
          >
            <FileSpreadsheet className="size-4 text-muted-foreground" />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingCreditNote(null);
              setIsCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            Create Credit Note
          </Button>
        </div>
      </StickyPageHeader>

      <div className="px-4 sm:px-6 md:px-8 pt-2 pb-24 max-w-7xl mx-auto space-y-6 flex-1 w-full">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {isLoading && creditNoteList.length === 0 ? (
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
          <div className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-border">
            {/* Search Input */}
            <div className="relative w-full sm:w-72 md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search credit notes..."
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

            {/* Filter Tabs */}
            <Tabs
              value={activeFilter}
              onValueChange={(value) => {
                setActiveFilter(value);
                setPage(1);
              }}
              className="max-w-full"
            >
              <TabsList className="overflow-x-auto max-w-full justify-start">
                {filters.map((f) => (
                  <TabsTrigger key={f} value={f} className="text-xs px-2.5">
                    {f}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border/60">
            {isLoading && paginatedCreditNotes.length === 0 ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                  <Skeleton className="h-4 w-36" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                </div>
              ))
            ) : paginatedCreditNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-12 px-4 text-center">
                <div className="size-12 rounded-lg bg-muted border border-border flex items-center justify-center">
                  <CreditCard className="size-6 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">No credit notes found</h3>
                  <p className="text-xs text-muted-foreground">
                    Issue customer credit notes to adjust invoice balances.
                  </p>
                </div>
              </div>
            ) : (
              paginatedCreditNotes.map((cn) => {
                const isRowSelected = selectedIds.has(cn.id);
                const rem = cn.remainingAmount ?? (cn.status === "Closed" ? 0 : cn.amount);
                return (
                  <div
                    key={cn.id}
                    onClick={() => void handleViewPreview(cn)}
                    className={`p-4 space-y-2 active:bg-muted/60 transition-colors cursor-pointer ${
                      isRowSelected ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isRowSelected}
                            onCheckedChange={() => toggleSelect(cn.id)}
                            aria-label={`Select credit note ${cn.creditNoteNumber}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-sm font-semibold text-foreground truncate">
                            {cn.creditNoteNumber}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {cn.customerName || cn.customers?.name || "Customer"}
                          </div>
                        </div>
                      </div>
                      {renderStatusBadge(cn.status)}
                    </div>
                    <div className="flex items-center justify-between pl-7 pt-1 text-xs">
                      <span className="text-muted-foreground">{formatDate(cn.date)}</span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-muted-foreground">Rem. {formatCurrency(rem)}</span>
                        <span className="text-sm font-semibold text-foreground">
                          {formatCurrency(cn.amount)}
                        </span>
                      </div>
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
                    aria-label="Select all credit notes"
                  />
                </TableHead>
                <TableHead className="w-[170px] text-xs font-medium text-muted-foreground">
                  Credit Note #
                </TableHead>
                <TableHead className="w-[140px] text-xs font-medium text-muted-foreground">
                  Date
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  Customer
                </TableHead>
                <TableHead className="w-[140px] text-center text-xs font-medium text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="w-[150px] text-right text-xs font-medium text-muted-foreground">
                  Amount
                </TableHead>
                <TableHead className="w-[150px] text-right text-xs font-medium text-muted-foreground">
                  Remaining
                </TableHead>
                <TableHead className="w-[60px] text-right" />
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-border/60">
              {isLoading && paginatedCreditNotes.length === 0 ? (
                [1, 2, 3].map((i) => (
                  <TableRow key={i} className="border-b border-border/60">
                    <TableCell className="py-4 px-4 text-center">
                      <Skeleton className="size-4 mx-auto rounded" />
                    </TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell className="py-4 px-6 text-center"><Skeleton className="h-6 w-16 mx-auto rounded-md" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="size-8 ml-auto rounded-lg" /></TableCell>
                  </TableRow>
                ))
              ) : paginatedCreditNotes.length === 0 ? (
                <TableEmpty colSpan={8}>
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-8">
                    <div className="size-12 rounded-lg bg-muted border border-border flex items-center justify-center">
                      <CreditCard className="size-6 text-muted-foreground" />
                    </div>
                    <div className="space-y-1 text-center">
                      <h3 className="text-sm font-semibold text-foreground">No credit notes found</h3>
                      <p className="text-xs text-muted-foreground">
                        {search || activeFilter !== "All"
                          ? "No credit notes match the filter criteria."
                          : "Issue customer credit notes to adjust invoice balances."}
                      </p>
                    </div>
                  </div>
                </TableEmpty>
              ) : (
                paginatedCreditNotes.map((cn) => {
                  const isRowSelected = selectedIds.has(cn.id);
                  const rem = cn.remainingAmount ?? (cn.status === "Closed" ? 0 : cn.amount);

                  return (
                    <TableRow
                      key={cn.id}
                      data-state={isRowSelected ? "selected" : undefined}
                      className={`hover:bg-muted/40 transition-colors group cursor-pointer ${
                        isRowSelected ? "bg-primary/5" : ""
                      }`}
                      onClick={() => void handleViewPreview(cn)}
                    >
                      <TableCell className="py-4 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isRowSelected}
                          onCheckedChange={() => toggleSelect(cn.id)}
                          aria-label={`Select credit note ${cn.creditNoteNumber}`}
                        />
                      </TableCell>

                      <TableCell className="py-4 px-6 font-mono text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                        {cn.creditNoteNumber}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-xs text-muted-foreground font-medium">
                        {formatDate(cn.date)}
                      </TableCell>

                      <TableCell className="py-4 px-6">
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground">
                            {cn.customerName || cn.customers?.name || "Customer"}
                          </span>
                          {cn.invoiceNumber && (
                            <span className="text-xs font-mono text-muted-foreground">
                              Inv: {cn.invoiceNumber}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-4 px-6 text-center">
                        {renderStatusBadge(cn.status)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right font-mono text-xs font-bold text-foreground">
                        {formatCurrency(cn.amount)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right font-mono text-xs font-bold text-primary">
                        {formatCurrency(rem)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Credit note actions"
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem
                              disabled={Boolean(actionLoading)}
                              onClick={() => void handleViewPreview(cn)}
                              className="cursor-pointer gap-2"
                            >
                              <Eye className="size-4 text-muted-foreground" />
                              Print Preview
                            </DropdownMenuItem>

                            <DropdownMenuItem
                              disabled={Boolean(actionLoading)}
                              onClick={() => openEmailModal(cn)}
                              className="cursor-pointer gap-2"
                            >
                              <Mail className="size-3.5 text-muted-foreground" />
                              Send via Email
                            </DropdownMenuItem>

                            {!["void", "closed"].includes(String(cn.status).toLowerCase()) && (
                              <DropdownMenuItem
                                disabled={Boolean(actionLoading)}
                                onClick={() => void handleEdit(cn)}
                                className="cursor-pointer gap-2 text-xs font-semibold"
                              >
                                {actionLoading === `${cn.id}-edit` ? (
                                  <Spinner className="size-3.5" />
                                ) : (
                                  <Pencil className="size-3.5 text-muted-foreground" />
                                )}
                                Edit Credit Note
                              </DropdownMenuItem>
                            )}

                            {String(cn.status).toLowerCase() === "open" && Number(rem) > 0 && (
                              <DropdownMenuItem
                                disabled={Boolean(actionLoading)}
                                onClick={() => openApplyModal(cn)}
                                className="cursor-pointer gap-2 text-xs font-bold text-primary"
                              >
                                <LinkIcon className="size-3.5" />
                                Apply to Invoice
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuItem
                              disabled={Boolean(actionLoading)}
                              onClick={() => void handleDelete(cn)}
                              className="cursor-pointer gap-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3.5" />
                              Move to Trash
                            </DropdownMenuItem>

                            {String(cn.status).toLowerCase() === "open" && Number(rem) === Number(cn.amount) && (
                              <DropdownMenuItem
                                disabled={Boolean(actionLoading)}
                                onClick={() => void handleVoid(cn)}
                                className="cursor-pointer gap-2 text-xs font-semibold text-destructive"
                              >
                                {actionLoading === `${cn.id}-void` ? (
                                  <Spinner className="size-3.5" />
                                ) : (
                                  <X className="size-3.5" />
                                )}
                                Void
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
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
            total={filteredCreditNotes.length}
            totalPages={totalPages}
            label="Credit Notes"
            onPageChange={setPage}
          />
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={filteredCreditNotes.length}
        label="credit notes"
        enableExport={true}
        onClearSelection={() => setSelectedIds(new Set())}
        onDelete={() => setShowBulkDeleteConfirm(true)}
        onExport={handleBulkExport}
      />

      {/* Bulk Delete Confirm Dialog */}
      <BulkConfirmDialog
        open={showBulkDeleteConfirm}
        count={selectedIds.size}
        itemLabel="credit note"
        isPending={isBulkDeleting}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDeleteConfirm}
      />

      {/* Single Credit Note Action Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === "void"
            ? `Void ${pendingAction.creditNote.creditNoteNumber}?`
            : "Move credit note to trash?"
        }
        description={
          pendingAction?.type === "void"
            ? `Credit Note ${pendingAction.creditNote.creditNoteNumber} will be marked as Void and can no longer be applied.`
            : pendingAction && isApplied(pendingAction.creditNote)
              ? "This credit note is applied to invoice(s). Moving it to trash will release those credits and increase the related invoice balances."
              : pendingAction
                ? `Credit Note ${pendingAction.creditNote.creditNoteNumber} will be moved to Recently Deleted.`
                : ""
        }
        confirmLabel={pendingAction?.type === "void" ? "Void Credit Note" : "Move to Trash"}
        loading={
          deleteCreditNoteMutation.isPending ||
          updateCreditNoteStatusMutation.isPending
        }
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (!pendingAction) return;
          return pendingAction.type === "void"
            ? executeVoid(pendingAction.creditNote)
            : executeDelete(pendingAction.creditNote);
        }}
      />

      {/* Create / Edit Credit Note Modal */}
      <CreateCreditNoteModal
        isOpen={isCreateOpen}
        creditNoteToEdit={editingCreditNote}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingCreditNote(null);
        }}
        onSuccess={() => refetch()}
      />

      <Sheet open={isPreviewOpen} onOpenChange={(open) => { if (!open) setIsPreviewOpen(false); }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl">
          <SheetHeader className="pr-12">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <SheetTitle className="tabular-nums truncate">
                  {selectedDetail?.creditNoteNumber || "Credit Note Details"}
                </SheetTitle>
                <SheetDescription className="truncate">
                  {selectedDetail?.customerName || selectedDetail?.customers?.name || "Credit note breakdown and applications"}
                </SheetDescription>
              </div>
              {selectedDetail && (
                <div className="shrink-0 mt-0.5">
                  {renderStatusBadge(selectedDetail.status)}
                </div>
              )}
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {selectedDetail && (() => {
              const cnSummary = getDocumentSummaryDetails(selectedDetail);
              return (
              <div id="credit-note-print-container" className="space-y-6 printable-document">
                {isPreviewLoading && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground print:hidden">
                    <Spinner className="size-3.5" /> Refreshing details...
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-semibold">{currentOrganization?.name || "Accountiva"}</h3>
                    <p className="text-xs text-muted-foreground">Credit Note #{selectedDetail.creditNoteNumber}</p>
                  </div>
                  {renderStatusBadge(selectedDetail.status)}
                </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 bg-muted/30 p-5 rounded-lg border border-border">
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1">Customer</span>
                <span className="text-sm font-medium text-foreground">{selectedDetail.customerName || selectedDetail.customers?.name || "Unknown Client"}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1">Date</span>
                <span className="text-sm font-medium text-foreground tabular-nums">{formatDate(selectedDetail.date)}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1">Total Credit</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(cnSummary.total)}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1">Remaining Balance</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(selectedDetail.remainingAmount ?? selectedDetail.amount)}</span>
              </div>
            </div>

            {selectedDetail.items && selectedDetail.items.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2.5">Item Details</h4>
                <div className="border border-border rounded-lg overflow-hidden">
                  <Table className="min-w-[560px]">
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="px-3">Item / Service</TableHead>
                        <TableHead className="px-3 text-center w-16">Qty</TableHead>
                        <TableHead className="px-3 text-right w-32">Rate</TableHead>
                        <TableHead className="px-3 text-right w-32">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedDetail.items.map((item, index) => (
                        <TableRow key={item.id || index}>
                          <TableCell className="px-3">
                            <span className="font-medium text-foreground">{item.itemName || item.description || "Item"}</span>
                            {item.description && <span className="block text-xs text-muted-foreground mt-0.5">{item.description}</span>}
                          </TableCell>
                          <TableCell className="px-3 text-center tabular-nums">{item.quantity}</TableCell>
                          <TableCell className="px-3 text-right tabular-nums">{formatCurrency(item.rate)}</TableCell>
                          <TableCell className="px-3 text-right tabular-nums font-medium">{formatCurrency(item.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Totals Breakdown in exact order: Subtotal > Discount > Charges > GST > Round Off > Total */}
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-foreground">{formatCurrency(cnSummary.subtotal)}</span>
                </div>
                {cnSummary.discountAmount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>
                      Discount{cnSummary.discountType === "percentage" && cnSummary.discountValue ? ` (${cnSummary.discountValue}%)` : ""}
                    </span>
                    <span className="tabular-nums font-medium">-{formatCurrency(cnSummary.discountAmount)}</span>
                  </div>
                )}
                {cnSummary.shippingCharges > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping Charges</span>
                    <span className="tabular-nums font-medium text-foreground">+{formatCurrency(cnSummary.shippingCharges)}</span>
                  </div>
                )}
                {cnSummary.packagingCharges > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Packaging Charges</span>
                    <span className="tabular-nums font-medium text-foreground">+{formatCurrency(cnSummary.packagingCharges)}</span>
                  </div>
                )}
                {cnSummary.taxAmount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST / Tax{cnSummary.taxPercent > 0 ? ` (${cnSummary.taxPercent}%)` : ""}</span>
                    <span className="tabular-nums font-medium text-foreground">{formatCurrency(cnSummary.taxAmount)}</span>
                  </div>
                )}
                {cnSummary.roundOff !== 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Round Off</span>
                    <span className="tabular-nums font-medium text-foreground">
                      {cnSummary.roundOff > 0 ? "+" : ""}{formatCurrency(cnSummary.roundOff)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-border text-base font-semibold text-foreground">
                  <span>Total Credit</span>
                  <span className="tabular-nums">{formatCurrency(cnSummary.total)}</span>
                </div>
              </div>
            </div>

            {selectedDetail.applications && selectedDetail.applications.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2.5">Applied to Invoices</h4>
                <div className="border border-border rounded-lg overflow-hidden">
                  <Table className="min-w-[500px]">
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="px-3">Invoice Number</TableHead>
                        <TableHead className="px-3">Applied Date</TableHead>
                        <TableHead className="px-3 text-right">Amount Applied</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedDetail.applications.map((application) => (
                        <TableRow key={application.id}>
                          <TableCell className="px-3 font-medium tabular-nums">{application.invoiceNumber || "Invoice"}</TableCell>
                          <TableCell className="px-3 text-muted-foreground tabular-nums">{formatDate(application.appliedAt)}</TableCell>
                          <TableCell className="px-3 text-right font-medium tabular-nums text-success">{formatCurrency(application.amountApplied)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {selectedDetail.notes && (
              <div>
                <span className="block text-xs font-medium text-muted-foreground mb-1">Notes</span>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{selectedDetail.notes}</p>
              </div>
            )}

              {selectedDetail.termsConditions && (
                <div>
                  <span className="block text-xs font-medium text-muted-foreground mb-1">Terms &amp; Conditions</span>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{selectedDetail.termsConditions}</p>
                </div>
              )}
              </div>
              );
            })()}
          </div>

          <SheetFooter>
            <div className="flex flex-wrap items-center gap-2">
              {selectedDetail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintCreditNote(selectedDetail)}
                >
                  <Printer className="size-3.5" /> Print
                </Button>
              )}
              {selectedDetail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEmailModal(selectedDetail)}
                >
                  <Mail className="size-3.5" /> Send
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 justify-end">
              {selectedDetail && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void handleDelete(selectedDetail)}
                >
                  <Trash2 className="size-3.5" /> Move to Trash
                </Button>
              )}
              {selectedDetail &&
                String(selectedDetail.status).toLowerCase() === "open" &&
                Number(selectedDetail.remainingAmount) > 0 && (
                  <Button type="button" size="sm" onClick={() => openApplyModal(selectedDetail)}>
                    <LinkIcon className="size-3.5" /> Apply credit
                  </Button>
                )}
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Modal
        open={Boolean(emailCreditNote)}
        onClose={() => setEmailCreditNote(null)}
        maxWidthClass="max-w-md"
        title={`Send Credit Note ${emailCreditNote?.creditNoteNumber || ""}`}
        description="Send this credit note directly to the customer via email."
      >
        <form onSubmit={handleSendCreditNoteEmail} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cn-email-to" className="text-xs font-semibold">Recipient Email</Label>
            <Input
              id="cn-email-to"
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="customer@example.com"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cn-email-subject" className="text-xs font-semibold">Subject</Label>
            <Input
              id="cn-email-subject"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cn-email-message" className="text-xs font-semibold">Message</Label>
            <Textarea
              id="cn-email-message"
              rows={4}
              value={emailMessage}
              onChange={(e) => setEmailMessage(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEmailCreditNote(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={sendCreditNoteMutation.isPending}>
              <Mail className="size-3.5 mr-1.5" /> Send Email
            </Button>
          </div>
        </form>
      </Modal>

      <ApplyCreditNoteModal
        open={Boolean(creditNoteToApply)}
        creditNote={creditNoteToApply}
        onClose={() => setCreditNoteToApply(null)}
        onApplied={async () => {
          await refreshAppliedCreditNote();
        }}
        refreshCreditBalance={refreshAppliedCreditNote}
      />
      </div>
    </ViewGuard>
  );
}

export default CreditNotes;
