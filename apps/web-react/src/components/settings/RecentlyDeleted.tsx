import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Trash2,
  RotateCcw,
  Search,
  X,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface TrashItem {
  id: string;
  entityType?: string;
  entity_type?: string;
  title?: string;
  name?: string;
  subtitle?: string;
  number?: string;
  amount?: number | null;
  deletedAt?: string;
  deleted_at?: string;
  deletedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
  daysRemaining?: number;
}

interface TrashCounts {
  all: number;
  invoices: number;
  estimates: number;
  credit_notes: number;
  customers: number;
  items: number;
}

function getEntityType(item: TrashItem): string {
  return item.entityType || item.entity_type || "record";
}

function getDeletedAt(item: TrashItem): string {
  return item.deletedAt || item.deleted_at || "";
}

function getItemKey(item: TrashItem): string {
  return `${getEntityType(item)}:${item.id}`;
}

function formatEntityLabel(type: string): string {
  return type.replace(/_/g, " ");
}

const tabToEntityType: Record<string, string> = {
  invoices: "invoice",
  estimates: "estimate",
  credit_notes: "credit_note",
  customers: "customer",
  items: "item",
};

export function RecentlyDeleted() {
  const { currentOrganization } = useAuth();
  const canPermanentlyDelete = ["owner", "admin"].includes(
    currentOrganization?.role || ""
  );

  const [items, setItems] = useState<TrashItem[]>([]);
  const [counts, setCounts] = useState<TrashCounts>({
    all: 0,
    invoices: 0,
    estimates: 0,
    credit_notes: 0,
    customers: 0,
    items: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  // Dialogs
  const [itemToDelete, setItemToDelete] = useState<TrashItem | null>(null);
  const [isDeletingPermanent, setIsDeletingPermanent] = useState(false);
  const [isPermanentModalOpen, setIsPermanentModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);
  const [isBulkRestoring, setIsBulkRestoring] = useState(false);

  const tabs = [
    { id: "all", label: "All", count: counts.all },
    { id: "invoices", label: "Invoices", count: counts.invoices },
    { id: "estimates", label: "Estimates", count: counts.estimates },
    { id: "credit_notes", label: "Credit Notes", count: counts.credit_notes },
    { id: "customers", label: "Customers", count: counts.customers },
    { id: "items", label: "Items", count: counts.items },
  ];

  const fetchTrash = useCallback(async () => {
    if (!currentOrganization?.id) return;
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (activeTab !== "all") params.entityType = activeTab;
      if (search.trim()) params.search = search.trim();

      const { data } = await api.get("/trash", { params });
      const list = Array.isArray(data) ? data : data?.items || data?.data || [];
      setItems(list);
      if (data?.counts) {
        setCounts({
          all: Number(data.counts.all || 0),
          invoices: Number(data.counts.invoices || 0),
          estimates: Number(data.counts.estimates || 0),
          credit_notes: Number(data.counts.credit_notes || 0),
          customers: Number(data.counts.customers || 0),
          items: Number(data.counts.items || 0),
        });
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to load deleted records");
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, currentOrganization?.id]);

  useEffect(() => {
    setItems([]);
    setSelectedKeys([]);
    fetchTrash();
  }, [fetchTrash]);

  const filteredItems = useMemo(() => {
    const expectedSingular = tabToEntityType[activeTab];
    return items.filter((item) => {
      const entityType = getEntityType(item);
      if (expectedSingular && entityType !== expectedSingular) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const title = (item.title || item.name || item.number || "").toLowerCase();
        const subtitle = (item.subtitle || "").toLowerCase();
        const type = entityType.toLowerCase();
        if (!title.includes(q) && !subtitle.includes(q) && !type.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, activeTab, search]);

  const allSelected =
    filteredItems.length > 0 && selectedKeys.length === filteredItems.length;

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedKeys(filteredItems.map(getItemKey));
    } else {
      setSelectedKeys([]);
    }
  };

  const toggleSelectItem = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleRestore = async (item: TrashItem) => {
    const entityType = getEntityType(item);
    const key = getItemKey(item);
    try {
      setRestoringKey(key);
      await api.post("/trash/restore", {
        id: item.id,
        entityType,
      });
      toast.success(
        `Restored ${item.title || item.name || formatEntityLabel(entityType)}`
      );
      setSelectedKeys((prev) => prev.filter((k) => k !== key));
      await fetchTrash();
    } catch (err: any) {
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to restore record"
      );
    } finally {
      setRestoringKey(null);
    }
  };

  const handleBulkRestore = async () => {
    const selected = filteredItems.filter((i) =>
      selectedKeys.includes(getItemKey(i))
    );
    if (selected.length === 0) return;

    try {
      setIsBulkRestoring(true);
      await api.post("/trash/restore", {
        items: selected.map((i) => ({ id: i.id, entityType: getEntityType(i) })),
      });
      toast.success(`Restored ${selected.length} item(s)`);
      setSelectedKeys([]);
      await fetchTrash();
    } catch (err: any) {
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to restore items"
      );
    } finally {
      setIsBulkRestoring(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!itemToDelete) return;
    const entityType = getEntityType(itemToDelete);
    try {
      setIsDeletingPermanent(true);
      await api.delete("/trash/permanent", {
        data: { id: itemToDelete.id, entityType },
      });
      toast.success("Record permanently deleted");
      setIsPermanentModalOpen(false);
      setItemToDelete(null);
      setSelectedKeys([]);
      await fetchTrash();
    } catch (err: any) {
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to permanently delete record"
      );
    } finally {
      setIsDeletingPermanent(false);
    }
  };

  const handleBulkPermanentDelete = async () => {
    const selected = filteredItems.filter((i) =>
      selectedKeys.includes(getItemKey(i))
    );
    if (selected.length === 0) return;

    try {
      setIsBulkDeleting(true);
      await api.delete("/trash/permanent", {
        data: {
          items: selected.map((i) => ({ id: i.id, entityType: getEntityType(i) })),
        },
      });
      toast.success(`Permanently deleted ${selected.length} record(s)`);
      setSelectedKeys([]);
      setIsBulkModalOpen(false);
      await fetchTrash();
    } catch (err: any) {
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to delete records"
      );
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString(undefined, {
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
      {/* Section Header */}
      <div className="space-y-1">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">
          Recently deleted
        </h3>
        <p className="text-sm text-muted-foreground">
          Restore deleted records within the 30-day retention window, or permanently remove them.
        </p>
      </div>

      {/* Tabs + Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(value);
            setSelectedKeys([]);
          }}
          className="max-w-full"
        >
          <TabsList className="overflow-x-auto max-w-full justify-start">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="gap-1.5 text-xs">
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="tabular-nums text-muted-foreground">
                    {tab.count}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter deleted records..."
            className="pl-9 pr-8 h-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedKeys.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/50 px-4 py-2.5">
          <span className="text-xs font-medium text-foreground">
            {selectedKeys.length} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={isBulkRestoring}
              onClick={handleBulkRestore}
            >
              {!isBulkRestoring && <RotateCcw className="size-3.5" />}
              Restore
            </Button>
            {canPermanentlyDelete && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setIsBulkModalOpen(true)}
              >
                <Trash2 className="size-3.5" />
                Delete permanently
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Trash Directory */}
      <Card className="py-0 gap-0 overflow-hidden">
        {loading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-4 rounded" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-52" />
                  </div>
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="size-10 rounded-full bg-muted flex items-center justify-center mb-3">
              <Trash2 className="size-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">Trash is empty</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              {search
                ? "No deleted records match your search."
                : "Deleted invoices, estimates, credit notes, customers, and items will appear here."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Stacked List */}
            <div className="sm:hidden divide-y divide-border">
              {filteredItems.map((item) => {
                const key = getItemKey(item);
                const entityType = getEntityType(item);
                const isSelected = selectedKeys.includes(key);
                return (
                  <div key={key} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelectItem(key)}
                          aria-label={`Select ${item.title || item.name || entityType}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-foreground truncate">
                            {item.title || item.name || item.number || "Untitled Record"}
                          </span>
                          <Badge variant="outline" size="sm" className="capitalize shrink-0 text-muted-foreground">
                            {formatEntityLabel(entityType)}
                          </Badge>
                        </div>
                        {item.subtitle && (
                          <p className="text-xs text-muted-foreground truncate">
                            {item.subtitle}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Deleted {formatDate(getDeletedAt(item))}
                          {typeof item.daysRemaining === "number"
                            ? ` · ${item.daysRemaining}d left`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pl-7">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        loading={restoringKey === key}
                        onClick={() => handleRestore(item)}
                      >
                        {restoringKey !== key && <RotateCcw className="size-3.5" />}
                        Restore
                      </Button>
                      {canPermanentlyDelete && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => {
                            setItemToDelete(item);
                            setIsPermanentModalOpen(true);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                        aria-label="Select all deleted records"
                      />
                    </TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground">
                      Record
                    </TableHead>
                    <TableHead className="w-[120px] text-xs font-medium text-muted-foreground">
                      Type
                    </TableHead>
                    <TableHead className="w-[190px] text-xs font-medium text-muted-foreground">
                      Deleted
                    </TableHead>
                    <TableHead className="w-[180px] text-right" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const key = getItemKey(item);
                    const entityType = getEntityType(item);
                    const isSelected = selectedKeys.includes(key);
                    return (
                      <TableRow key={key}>
                        <TableCell>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectItem(key)}
                            aria-label={`Select ${item.title || item.name || entityType}`}
                          />
                        </TableCell>

                        <TableCell>
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-foreground block truncate">
                              {item.title || item.name || item.number || "Untitled Record"}
                            </span>
                            {item.subtitle && (
                              <span className="text-xs text-muted-foreground block truncate">
                                {item.subtitle}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="outline" size="sm" className="capitalize text-muted-foreground">
                            {formatEntityLabel(entityType)}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            <div>{formatDate(getDeletedAt(item))}</div>
                            {(typeof item.daysRemaining === "number" || item.deletedBy?.name) && (
                              <div className="text-muted-foreground/80">
                                {typeof item.daysRemaining === "number"
                                  ? `${item.daysRemaining}d left`
                                  : ""}
                                {typeof item.daysRemaining === "number" && item.deletedBy?.name
                                  ? " · "
                                  : ""}
                                {item.deletedBy?.name ? `by ${item.deletedBy.name}` : ""}
                              </div>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={restoringKey === key}
                              onClick={() => handleRestore(item)}
                            >
                              {restoringKey !== key && <RotateCcw className="size-3.5" />}
                              Restore
                            </Button>
                            {canPermanentlyDelete && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  setItemToDelete(item);
                                  setIsPermanentModalOpen(true);
                                }}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Card>

      {/* Delete Single Permanent Confirmation Dialog */}
      <Dialog open={isPermanentModalOpen} onOpenChange={setIsPermanentModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-destructive" />
              Delete permanently
            </DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">
                {itemToDelete?.title ||
                  itemToDelete?.name ||
                  (itemToDelete ? formatEntityLabel(getEntityType(itemToDelete)) : "This record")}
              </span>{" "}
              will be permanently erased from the database. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <Separator />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPermanentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={isDeletingPermanent}
              onClick={handlePermanentDelete}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Permanent Delete Dialog */}
      <Dialog open={isBulkModalOpen} onOpenChange={setIsBulkModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-destructive" />
              Delete {selectedKeys.length} records permanently
            </DialogTitle>
            <DialogDescription>
              All selected items will be permanently erased from the database. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <Separator />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={isBulkDeleting}
              onClick={handleBulkPermanentDelete}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
