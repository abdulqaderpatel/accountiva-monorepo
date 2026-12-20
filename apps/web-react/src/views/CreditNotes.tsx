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
import { PaginationBar } from "@/components/ui/PaginationBar";
import { Modal } from "@/components/ui/modal";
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
        color: "text-amber-700 dark:text-amber-400",
        bg: "bg-amber-500/10 border border-amber-500/15",
        accentBar: "bg-amber-500/50",
      },
      {
        title: "Total Applied Credits",
        amount: formatCurrency(totalApplied),
        subText: "settled against invoices",
        icon: CheckCircle2,
        color: "text-emerald-700 dark:text-emerald-400",
        bg: "bg-emerald-500/10 border border-emerald-500/15",
        accentBar: "bg-emerald-500/50",
      },
      {
        title: "Remaining Credit Balance",
        amount: formatCurrency(remainingBalance),
        subText: "available for future invoices",
        icon: Clock,
        color: "text-primary",
        bg: "bg-primary/10 border border-primary/20",
        accentBar: "bg-primary/50",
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
    const s = String(status || "").toLowerCase();
    switch (s) {
      case "closed":
        return (
          <Badge variant="success" size="sm" className="gap-1">
            <CheckCircle2 className="size-3" /> Closed
          </Badge>
        );
      case "open":
        return (
          <Badge variant="info" size="sm">
            Open
          </Badge>
        );
      case "void":
        return (
          <Badge variant="destructive" size="sm">
            Void
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" size="sm">
            Draft
          </Badge>
        );
    }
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
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleBulkExport("csv")}
            className="h-9 px-3.5 text-xs font-medium border-border shadow-2xs cursor-pointer"
          >
            <FileSpreadsheet className="size-3.5 mr-1.5 text-muted-foreground" />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingCreditNote(null);
              setIsCreateOpen(true);
            }}
            className="h-9 px-4 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="size-3.5 mr-1.5" />
            Create Credit Note
          </Button>
        </div>
      </StickyPageHeader>

      <div className="px-8 pt-2 pb-36 max-w-7xl mx-auto space-y-8 flex-1 w-full">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {isLoading && creditNoteList.length === 0 ? (
            [1, 2, 3].map((i) => (
              <Card key={i} className="bg-card/50 border-border/60 overflow-hidden shadow-2xs">
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="size-9 rounded-xl" />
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
                <Card
                  key={stat.title}
                  className="border border-border bg-card shadow-xs ring-0 py-0 gap-0 transition-colors hover:border-primary/30"
                >
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-medium text-muted-foreground">
                        {stat.title}
                      </span>
                      <div
                        className={`size-8 rounded-lg flex items-center justify-center ${stat.bg} ${stat.color}`}
                      >
                        <Icon className="size-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-semibold text-foreground tracking-tight font-mono mb-0.5">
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
        <div className="bg-card/60 border border-border/60 rounded-2xl overflow-hidden shadow-2xs min-h-[300px]">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-border/60 bg-muted/25">
            {/* Search Input */}
            <div className="relative w-full sm:w-72 md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/60 group-focus-within:text-primary transition-colors duration-150" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search credit notes..."
                className="h-9 w-full pl-9 pr-8 bg-background/50 hover:bg-background/80 focus:bg-background/90 border-border/70 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/30 rounded-lg text-xs font-medium placeholder:text-muted-foreground/60 shadow-none transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-muted-foreground/50 hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="inline-flex h-9 items-center gap-1 bg-muted/45 p-1 rounded-lg border border-border/60 overflow-x-auto shadow-2xs max-w-full">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setActiveFilter(f);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-md text-xs transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    activeFilter === f
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "text-muted-foreground font-medium hover:text-foreground hover:bg-primary/5"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <Table>
            <TableHeader className="bg-muted/35 border-b border-border/70">
              <TableRow className="hover:bg-transparent border-b border-border/70">
                <TableHead className="py-3.5 px-4 w-[48px] text-center">
                  <Checkbox
                    checked={isAllSelected ? true : isIndeterminate ? "indeterminate" : false}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Select all credit notes"
                  />
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 w-[170px]">
                  Credit Note #
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 w-[140px]">
                  Date
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90">
                  Customer
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 text-center w-[140px]">
                  Status
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 text-right w-[150px]">
                  Amount
                </TableHead>
                <TableHead className="py-3.5 px-6 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 text-right w-[150px]">
                  Remaining
                </TableHead>
                <TableHead className="py-3.5 px-6 text-right w-[60px]" />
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
                    <div className="size-14 rounded-2xl bg-muted/60 flex items-center justify-center">
                      <CreditCard className="size-7 text-muted-foreground/40" />
                    </div>
                    <div className="space-y-1 text-center">
                      <h3 className="text-sm font-bold text-foreground">No credit notes found</h3>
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
                            <span className="text-[10px] font-mono text-muted-foreground">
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
                              className="size-8 rounded-lg text-muted-foreground/70 hover:text-foreground hover:bg-primary/10 transition-colors opacity-70 group-hover:opacity-100 cursor-pointer"
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl p-1 shadow-xl">
                            <DropdownMenuItem
                              disabled={Boolean(actionLoading)}
                              onClick={() => void handleViewPreview(cn)}
                              className="cursor-pointer gap-2 text-xs font-semibold"
                            >
                              <Eye className="size-3.5 text-muted-foreground" />
                              Print Preview
                            </DropdownMenuItem>

                            <DropdownMenuItem
                              disabled={Boolean(actionLoading)}
                              onClick={() => openEmailModal(cn)}
                              className="cursor-pointer gap-2 text-xs font-semibold"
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

      <Modal
        open={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        maxWidthClass="max-w-4xl"
        title="Credit Note Details"
        description={selectedDetail?.creditNoteNumber}
        footer={
          <div className="flex flex-wrap justify-between items-center gap-2 w-full">
            <div className="flex flex-wrap items-center gap-2">
              {selectedDetail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintCreditNote(selectedDetail)}
                >
                  <Printer className="size-3.5 mr-1.5" /> Print / PDF
                </Button>
              )}
              {selectedDetail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEmailModal(selectedDetail)}
                >
                  <Mail className="size-3.5 mr-1.5" /> Send Email
                </Button>
              )}
              {selectedDetail &&
                String(selectedDetail.status).toLowerCase() === "open" &&
                Number(selectedDetail.remainingAmount) > 0 && (
                  <Button type="button" size="sm" onClick={() => openApplyModal(selectedDetail)}>
                    <LinkIcon className="size-3.5 mr-1.5" /> Apply credit
                  </Button>
                )}
              {selectedDetail && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void handleDelete(selectedDetail)}
                >
                  <Trash2 className="size-3.5 mr-1.5" /> Move to Trash
                </Button>
              )}
            </div>
            <Button type="button" variant="ghost" onClick={() => setIsPreviewOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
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
                <h3 className="text-lg font-bold">{currentOrganization?.name || "Accountiva"}</h3>
                <p className="text-xs text-muted-foreground">Credit Note #{selectedDetail.creditNoteNumber}</p>
              </div>
              {renderStatusBadge(selectedDetail.status)}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-muted/20 p-6 rounded-2xl border border-border/50">
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Customer</span>
                <span className="text-xs font-bold">{selectedDetail.customerName || selectedDetail.customers?.name || "Unknown Client"}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Date</span>
                <span className="text-xs font-semibold">{formatDate(selectedDetail.date)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Total Credit</span>
                <span className="text-xs font-bold font-mono">{formatCurrency(cnSummary.total)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Remaining Balance</span>
                <span className="text-xs font-bold font-mono text-primary">{formatCurrency(selectedDetail.remainingAmount ?? selectedDetail.amount)}</span>
              </div>
            </div>

            {selectedDetail.items && selectedDetail.items.length > 0 && (
              <div>
                <h4 className="text-xs uppercase font-bold tracking-widest text-muted-foreground mb-3">Item details</h4>
                <div className="border border-border/50 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[560px]">
                    <thead>
                      <tr className="bg-muted/30 border-b border-border/50 font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="p-3">Item / Service</th>
                        <th className="p-3 text-center w-16">Qty</th>
                        <th className="p-3 text-right w-32">Rate</th>
                        <th className="p-3 text-right w-32">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDetail.items.map((item, index) => (
                        <tr key={item.id || index} className="border-b border-border/30 last:border-0">
                          <td className="p-3">
                            <span className="font-bold">{item.itemName || item.description || "Item"}</span>
                            {item.description && <span className="block text-[10px] text-muted-foreground mt-1">{item.description}</span>}
                          </td>
                          <td className="p-3 text-center">{item.quantity}</td>
                          <td className="p-3 text-right font-mono">{formatCurrency(item.rate)}</td>
                          <td className="p-3 text-right font-mono font-semibold">{formatCurrency(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Totals Breakdown in exact order: Subtotal > Discount > Charges > GST > Round Off > Total */}
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold text-foreground">{formatCurrency(cnSummary.subtotal)}</span>
                </div>
                {cnSummary.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>
                      Discount{cnSummary.discountType === "percentage" && cnSummary.discountValue ? ` (${cnSummary.discountValue}%)` : ""}
                    </span>
                    <span className="font-mono font-semibold">-{formatCurrency(cnSummary.discountAmount)}</span>
                  </div>
                )}
                {cnSummary.shippingCharges > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping Charges</span>
                    <span className="font-mono font-semibold text-foreground">+{formatCurrency(cnSummary.shippingCharges)}</span>
                  </div>
                )}
                {cnSummary.packagingCharges > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Packaging Charges</span>
                    <span className="font-mono font-semibold text-foreground">+{formatCurrency(cnSummary.packagingCharges)}</span>
                  </div>
                )}
                {cnSummary.taxAmount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST / Tax{cnSummary.taxPercent > 0 ? ` (${cnSummary.taxPercent}%)` : ""}</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(cnSummary.taxAmount)}</span>
                  </div>
                )}
                {cnSummary.roundOff !== 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Round Off</span>
                    <span className="font-mono font-semibold text-foreground">
                      {cnSummary.roundOff > 0 ? "+" : ""}{formatCurrency(cnSummary.roundOff)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-border/60 text-sm font-bold text-foreground">
                  <span>Total Credit</span>
                  <span className="font-mono text-primary">{formatCurrency(cnSummary.total)}</span>
                </div>
              </div>
            </div>

            {selectedDetail.applications && selectedDetail.applications.length > 0 && (
              <div>
                <h4 className="text-xs uppercase font-bold tracking-widest text-muted-foreground mb-3">Applied To Invoices</h4>
                <div className="border border-border/50 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[500px]">
                    <thead>
                      <tr className="bg-muted/30 border-b border-border/50 font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="p-3">Invoice Number</th>
                        <th className="p-3">Applied Date</th>
                        <th className="p-3 text-right">Amount Applied</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDetail.applications.map((application) => (
                        <tr key={application.id} className="border-b border-border/30 last:border-0">
                          <td className="p-3 font-semibold font-mono">{application.invoiceNumber || "Invoice"}</td>
                          <td className="p-3 text-muted-foreground">{formatDate(application.appliedAt)}</td>
                          <td className="p-3 text-right font-bold font-mono text-emerald-600">{formatCurrency(application.amountApplied)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {selectedDetail.notes && (
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Notes</span>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">{selectedDetail.notes}</p>
              </div>
            )}

            {selectedDetail.termsConditions && (
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">Terms &amp; Conditions</span>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">{selectedDetail.termsConditions}</p>
              </div>
            )}
          </div>
          );
        })()}
      </Modal>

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
