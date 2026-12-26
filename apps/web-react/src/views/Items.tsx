import React, { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Package,
  Wrench,
  Boxes,
  AlertTriangle,
  IndianRupee,
  Layers,
  Trash2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  Pencil,
  FileSpreadsheet,
  FileUp,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StickyPageHeader } from "@/components/ui/StickyPageHeader";
import { BulkActionBar } from "@/components/ui/BulkActionBar";
import { BulkConfirmDialog } from "@/components/ui/BulkConfirmDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { BulkUploadModal } from "@/components/ui/BulkUploadModal";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { formatCurrency, exportToCsv, exportToJson } from "@accountiva/shared";
import { useItems, useDeleteItem } from "@accountiva/api";
import { AddItemModal } from "@/components/items/AddItemModal";
import { ViewGuard } from "@/components/auth/ViewGuard";
import { toast } from "sonner";
import { quickCreate } from "@/lib/quickCreate";
import { useAuth } from "@/context/AuthContext";

interface ItemRecord {
  id: string;
  name: string;
  type: "Product" | "Service" | string;
  productType?: "Inventory" | "Non-Inventory" | string | null;
  sku?: string;
  sellingPrice?: number;
  unitPrice?: number;
  costPrice?: number;
  salesTaxRate?: number;
  openingStock?: number;
  stockOnHand?: number;
  uom?: string;
  description?: string;
  category?: string;
  customFields?: Record<string, any>;
}

export function Items() {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  React.useEffect(() => {
    if (quickCreate.consume("item")) {
      setEditingItem(null);
      setIsAddOpen(true);
    }
    return quickCreate.subscribe((action) => {
      if (action === "item") {
        quickCreate.consume("item");
        setEditingItem(null);
        setIsAddOpen(true);
      }
    });
  }, []);

  const { currentOrganization } = useAuth();
  const currentOrgId = currentOrganization?.id;

  // Reset page-level state and selections when workspace changes
  React.useEffect(() => {
    setSelectedIds(new Set());
    setEditingItem(null);
    setIsAddOpen(false);
    setPage(1);
    setSearch("");
    setSelectedFilter("All");
  }, [currentOrgId]);

  const debouncedSearch = useDebouncedValue(search, 250);
  const { data: apiItems, isLoading, refetch } = useItems({
    search: debouncedSearch || undefined,
  });

  const deleteItemMutation = useDeleteItem();

  const itemList: ItemRecord[] = useMemo(() => {
    if (Array.isArray(apiItems)) return apiItems;
    if (Array.isArray(apiItems?.data)) return apiItems.data;
    if (Array.isArray(apiItems?.items)) return apiItems.items;
    return [];
  }, [apiItems]);

  // Compute 4 KPI stats matching Items.vue
  const stats = useMemo(() => {
    const totalItems = itemList.length;
    const activeInventory = itemList.filter(
      (i) => i.type === "Product" && i.productType === "Inventory"
    ).length;
    const totalStockValue = itemList.reduce((sum, i) => {
      const stock = Number(i.stockOnHand) || Number(i.openingStock) || 0;
      const price = Number(i.costPrice) || Number(i.sellingPrice) || Number(i.unitPrice) || 0;
      return sum + stock * price;
    }, 0);
    const lowStockCount = itemList.filter((i) => {
      if (i.type !== "Product") return false;
      const stock = Number(i.stockOnHand) || Number(i.openingStock) || 0;
      return stock <= 5;
    }).length;

    return [
      {
        title: "Total Catalog Items",
        amount: totalItems,
        subText: "products & services",
        icon: Layers,
        iconColor: "text-muted-foreground",
      },
      {
        title: "Active Inventory",
        amount: activeInventory,
        subText: "tracked physical stock",
        icon: Boxes,
        iconColor: "text-info",
      },
      {
        title: "Total Stock Valuation",
        amount: formatCurrency(totalStockValue),
        subText: "inventory asset value",
        icon: IndianRupee,
        iconColor: "text-success",
        isCurrency: true,
      },
      {
        title: "Low Stock Alerts",
        amount: lowStockCount,
        subText: "below reorder threshold",
        icon: AlertTriangle,
        iconColor: "text-destructive",
      },
    ];
  }, [itemList]);

  // Filter items
  const filteredItems = useMemo(() => {
    return itemList.filter((item) => {
      const q = search.toLowerCase();
      const matchesSearch =
        item.name.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q));

      let matchesFilter = true;
      if (selectedFilter === "Inventory") {
        matchesFilter = item.type === "Product" && item.productType === "Inventory";
      } else if (selectedFilter === "Non-Inventory") {
        matchesFilter = item.type === "Product" && item.productType === "Non-Inventory";
      } else if (selectedFilter === "Services") {
        matchesFilter = item.type === "Service";
      } else if (selectedFilter === "LowStock") {
        const stock = Number(item.stockOnHand) || Number(item.openingStock) || 0;
        matchesFilter = item.type === "Product" && stock <= 5;
      }

      return matchesSearch && matchesFilter;
    });
  }, [itemList, search, selectedFilter]);

  const totalPages = Math.ceil(filteredItems.length / pageSize) || 1;

  useEffect(() => {
    if (page > totalPages) {
      setPage(Math.max(1, totalPages));
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, page, pageSize]);

  // Bulk selection helpers
  const isAllSelected =
    paginatedItems.length > 0 && paginatedItems.every((i) => selectedIds.has(i.id));
  const isIndeterminate =
    paginatedItems.some((i) => selectedIds.has(i.id)) && !isAllSelected;

  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (isAllSelected) {
      paginatedItems.forEach((i) => next.delete(i.id));
    } else {
      paginatedItems.forEach((i) => next.add(i.id));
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

  const handleDelete = (id: string, name: string) => {
    setPendingDelete({ id, name });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { id, name } = pendingDelete;
    try {
      await deleteItemMutation.mutateAsync(id);
      toast.success("Item deleted", {
        description: `${name} has been removed.`,
      });
      const next = new Set(selectedIds);
      next.delete(id);
      setSelectedIds(next);
      setPendingDelete(null);
      refetch();
    } catch (err: any) {
      toast.error("Failed to delete item", {
        description: err.response?.data?.message || err.message,
      });
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      for (const id of Array.from(selectedIds)) {
        await deleteItemMutation.mutateAsync(id);
      }
      toast.success(`Deleted ${selectedIds.size} item(s)`);
      setSelectedIds(new Set());
      setShowBulkDeleteConfirm(false);
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to delete selected items");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkExport = (format: "csv" | "json") => {
    const target = selectedIds.size > 0
      ? itemList.filter((i) => selectedIds.has(i.id))
      : filteredItems;

    if (!target || target.length === 0) {
      toast.error("No items available to export");
      return;
    }
    const exportData = target.map((item) => ({
      Name: item.name,
      SKU: item.sku || "",
      Type: item.type,
      "Product Type": item.productType || "",
      Category: item.category || "",
      UOM: item.uom || "Unit",
      "Selling Price": Number(item.sellingPrice) || Number(item.unitPrice) || 0,
      "Cost Price": Number(item.costPrice) || 0,
      "Stock on Hand": Number(item.stockOnHand) || Number(item.openingStock) || 0,
      Description: item.description || "",
    }));

    if (format === "csv") {
      exportToCsv(exportData, "items");
    } else {
      exportToJson(exportData, "items");
    }
    toast.success(`Exported ${exportData.length} item(s) as ${format.toUpperCase()}`);
  };

  const filterTabs = [
    { id: "All", label: "All Items", icon: Layers },
    { id: "Inventory", label: "Inventory Products", icon: Boxes },
    { id: "Non-Inventory", label: "Non-Inventory Products", icon: Package },
    { id: "Services", label: "Services", icon: Wrench },
    { id: "LowStock", label: "Low Stock Alerts", icon: AlertTriangle },
  ];

  return (
    <ViewGuard module="items">
      <div className="flex-1 flex flex-col w-full">
      {/* Sticky Transitional Header */}
      <StickyPageHeader
        title="Products & Services"
        subtitle="Manage physical inventory, non-inventory goods, and professional services catalog."
        icon={Package}
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsBulkUploadOpen(true)}
          >
            <FileUp className="size-4 text-muted-foreground" />
            Import Items
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingItem(null);
              setIsAddOpen(true);
            }}
          >
            <Plus className="size-4" />
            Add Item / Service
          </Button>
        </div>
      </StickyPageHeader>

      <div className="px-4 sm:px-6 md:px-8 pt-2 pb-24 max-w-7xl mx-auto space-y-6 flex-1 w-full">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading && itemList.length === 0 ? (
            [1, 2, 3, 4].map((i) => (
              <Card key={i} size="sm" className="gap-2 py-4">
                <CardContent className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="size-4 rounded" />
                  </div>
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-3 w-32" />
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
                placeholder="Search name, SKU..."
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
              value={selectedFilter}
              onValueChange={(value) => {
                setSelectedFilter(value);
                setPage(1);
              }}
              className="max-w-full"
            >
              <TabsList className="overflow-x-auto max-w-full justify-start">
                {filterTabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <TabsTrigger key={tab.id} value={tab.id} className="text-xs gap-1.5 px-2.5">
                      <Icon className="size-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border/60">
            {isLoading && paginatedItems.length === 0 ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                </div>
              ))
            ) : paginatedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-12 px-4 text-center">
                <div className="size-12 rounded-lg bg-muted/60 flex items-center justify-center">
                  <Package className="size-6 text-muted-foreground/60" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">No catalog items found</h3>
                  <p className="text-xs text-muted-foreground">
                    Add your physical inventory products or consulting services.
                  </p>
                </div>
              </div>
            ) : (
              paginatedItems.map((item) => {
                const isRowSelected = selectedIds.has(item.id);
                const isService = item.type === "Service";
                const stock = Number(item.stockOnHand) || Number(item.openingStock) || 0;
                const sellPrice = Number(item.sellingPrice) || Number(item.unitPrice) || 0;
                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-2 transition-colors ${
                      isRowSelected ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isRowSelected}
                            onCheckedChange={() => toggleSelect(item.id)}
                            aria-label={`Select item ${item.name}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground truncate">
                            {item.name}
                          </div>
                          {item.sku && (
                            <div className="text-xs font-mono text-muted-foreground">
                              SKU: {item.sku}
                            </div>
                          )}
                        </div>
                      </div>
                      <Badge variant={isService ? "info" : "warning"} size="sm">
                        {isService ? <Wrench className="size-3" /> : <Package className="size-3" />}
                        {item.type}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pl-7 pt-1 text-xs">
                      <span className={stock <= 5 && !isService ? "text-destructive font-medium" : "text-muted-foreground"}>
                        {isService ? "Service" : `Stock: ${stock}${stock <= 5 ? " (Low)" : ""}`}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatCurrency(sellPrice)}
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
                    aria-label="Select all items"
                  />
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  Item / Service
                </TableHead>
                <TableHead className="w-[150px] text-xs font-medium text-muted-foreground">
                  Type
                </TableHead>
                <TableHead className="w-[150px] text-center text-xs font-medium text-muted-foreground">
                  Stock on Hand
                </TableHead>
                <TableHead className="w-[150px] text-right text-xs font-medium text-muted-foreground">
                  Selling Price
                </TableHead>
                <TableHead className="w-[150px] text-right text-xs font-medium text-muted-foreground">
                  Cost Price
                </TableHead>
                <TableHead className="w-[60px] text-right" />
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-border/60">
              {isLoading && paginatedItems.length === 0 ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <TableRow key={i} className="border-b border-border/60">
                    <TableCell className="py-4 px-4 text-center">
                      <Skeleton className="size-4 mx-auto rounded" />
                    </TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell className="py-4 px-6"><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="py-4 px-6 text-center"><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="py-4 px-6 text-right"><Skeleton className="size-8 ml-auto rounded-lg" /></TableCell>
                  </TableRow>
                ))
              ) : paginatedItems.length === 0 ? (
                <TableEmpty colSpan={7}>
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3 py-8">
                    <div className="size-12 rounded-lg bg-muted/60 flex items-center justify-center">
                      <Package className="size-6 text-muted-foreground/60" />
                    </div>
                    <div className="space-y-1 text-center">
                      <h3 className="text-sm font-bold text-foreground">No catalog items found</h3>
                      <p className="text-xs text-muted-foreground">
                        {search || selectedFilter !== "All"
                          ? "No items match your search or filter criteria."
                          : "Add your physical inventory products or consulting services."}
                      </p>
                    </div>
                  </div>
                </TableEmpty>
              ) : (
                paginatedItems.map((item) => {
                  const isRowSelected = selectedIds.has(item.id);
                  const isService = item.type === "Service";
                  const stock = Number(item.stockOnHand) || Number(item.openingStock) || 0;
                  const sellPrice = Number(item.sellingPrice) || Number(item.unitPrice) || 0;
                  const costPrice = Number(item.costPrice) || 0;

                  return (
                    <TableRow
                      key={item.id}
                      data-state={isRowSelected ? "selected" : undefined}
                      className={`hover:bg-muted/40 transition-colors group ${
                        isRowSelected ? "bg-primary/5" : ""
                      }`}
                    >
                      <TableCell className="py-4 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isRowSelected}
                          onCheckedChange={() => toggleSelect(item.id)}
                          aria-label={`Select item ${item.name}`}
                        />
                      </TableCell>

                      <TableCell className="py-4 px-6">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                            {item.name}
                          </span>
                          {item.sku && (
                            <span className="text-xs font-mono text-muted-foreground">
                              SKU: {item.sku}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-4 px-6">
                        <Badge variant={isService ? "info" : "warning"} size="sm">
                          {isService ? <Wrench className="size-3" /> : <Package className="size-3" />}
                          {item.type} {item.productType ? `• ${item.productType}` : ""}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-4 px-6 text-center tabular-nums text-xs font-medium">
                        {isService ? (
                          <span className="text-muted-foreground font-normal">—</span>
                        ) : (
                          <span className={stock <= 5 ? "text-destructive font-semibold" : "text-foreground"}>
                            {stock} {stock <= 5 && <span className="text-xs block font-medium text-destructive">Low</span>}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right font-mono text-xs font-bold text-foreground">
                        {formatCurrency(sellPrice)}
                      </TableCell>

                      <TableCell className="py-4 px-6 text-right font-mono text-xs text-muted-foreground">
                        {costPrice > 0 ? formatCurrency(costPrice) : "—"}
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
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingItem(item);
                                setIsAddOpen(true);
                              }}
                              className="cursor-pointer gap-2 text-xs font-semibold"
                            >
                              <Pencil className="size-3.5 text-muted-foreground" />
                              Edit Item
                            </DropdownMenuItem>

                            <DropdownMenuSeparator className="my-1 bg-border/60" />

                            <DropdownMenuItem
                              onClick={() => handleDelete(item.id, item.name)}
                              className="cursor-pointer gap-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3.5" />
                              Delete Item
                            </DropdownMenuItem>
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
            total={filteredItems.length}
            totalPages={totalPages}
            label="Items"
            onPageChange={setPage}
          />
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={filteredItems.length}
        label="items"
        enableExport={true}
        onClearSelection={() => setSelectedIds(new Set())}
        onDelete={() => setShowBulkDeleteConfirm(true)}
        onExport={handleBulkExport}
      />

      {/* Bulk Delete Confirm Dialog */}
      <BulkConfirmDialog
        open={showBulkDeleteConfirm}
        count={selectedIds.size}
        itemLabel="item"
        isPending={isBulkDeleting}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDeleteConfirm}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete item?"
        description={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.name}"?`
            : ""
        }
        confirmLabel="Delete"
        loading={deleteItemMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />

      {/* Bulk Upload Modal */}
      <BulkUploadModal
        open={isBulkUploadOpen}
        entity="items"
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => refetch()}
      />

      {/* Add / Edit Item Modal */}
      <AddItemModal
        isOpen={isAddOpen}
        itemToEdit={editingItem}
        onClose={() => {
          setIsAddOpen(false);
          setEditingItem(null);
        }}
        onSuccess={() => refetch()}
      />
      </div>
    </ViewGuard>
  );
}

export default Items;
