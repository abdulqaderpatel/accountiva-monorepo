import React, { useMemo } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import {
  Plus,
  TrendingUp,
  Receipt,
  FileText,
  Calculator,
  ChevronRight,
  Briefcase,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
  Package,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusDot, getDocumentStatusTone } from "@/components/ui/status-dot";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { formatCurrency, isFeatureEnabled } from "@accountiva/shared";
import {
  useInvoices,
  useEstimates,
  useDashboardMetrics,
} from "@accountiva/api";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { quickCreate } from "@/lib/quickCreate";

export function Dashboard() {
  const navigate = useNavigate();
  const { currentOrganization, user } = useAuth();
  const { canView } = usePermissions();
  const currency = currentOrganization?.currency || "INR";

  const { data: metricsData, isLoading: metricsLoading } = useDashboardMetrics();
  const { data: apiInvoices, isLoading: invoicesLoading } = useInvoices({
    limit: 10,
    page: 1,
  });
  const { data: apiEstimates, isLoading: estimatesLoading } = useEstimates();

  const handleCreateInvoice = () => {
    quickCreate.trigger("invoice");
    navigate({ to: "/invoices" });
  };

  const rawInvoices: any[] = useMemo(() => {
    if (Array.isArray(apiInvoices)) return apiInvoices;
    if (Array.isArray(apiInvoices?.data)) return apiInvoices.data;
    if (Array.isArray(apiInvoices?.invoices)) return apiInvoices.invoices;
    return [];
  }, [apiInvoices]);

  const rawEstimates: any[] = useMemo(() => {
    if (Array.isArray(apiEstimates)) return apiEstimates;
    if (Array.isArray(apiEstimates?.data)) return apiEstimates.data;
    if (Array.isArray(apiEstimates?.estimates)) return apiEstimates.estimates;
    return [];
  }, [apiEstimates]);

  // Compute metrics strictly for Invoicing
  const totalReceivables = useMemo(() => {
    if (metricsData?.receivables !== undefined) return metricsData.receivables;
    return rawInvoices
      .filter((inv) => {
        const st = String(inv.status || "").toLowerCase();
        return st !== "paid" && st !== "draft";
      })
      .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);
  }, [metricsData, rawInvoices]);

  const totalPaid = useMemo(() => {
    return rawInvoices
      .filter((inv) => String(inv.status || "").toLowerCase() === "paid")
      .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);
  }, [rawInvoices]);

  const totalRevenue = useMemo(() => {
    if (metricsData?.revenue !== undefined) return metricsData.revenue;
    return rawInvoices
      .filter((inv) => String(inv.status || "").toLowerCase() !== "draft")
      .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);
  }, [metricsData, rawInvoices]);

  const totalOverdue = useMemo(() => {
    const now = new Date();
    return rawInvoices
      .filter((inv) => {
        const st = String(inv.status || "").toLowerCase();
        if (st === "paid" || st === "draft") return false;
        if (inv.dueDate) {
          return new Date(inv.dueDate) < now;
        }
        return false;
      })
      .reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);
  }, [rawInvoices]);

  const activeEstimates = useMemo(() => {
    return rawEstimates.filter((e) => {
      const s = String(e.status || "").toLowerCase();
      return s === "sent" || s === "accepted";
    });
  }, [rawEstimates]);

  const activeEstimatesValue = useMemo(() => {
    return activeEstimates.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [activeEstimates]);

  // Real cash flow / revenue trend from dashboard metrics endpoint
  const cashFlowSeries = useMemo(() => {
    const raw = Array.isArray(metricsData?.cashFlow) ? metricsData.cashFlow : [];
    const points = raw.slice(-6).map((p) => {
      const parsed = p.date ? new Date(p.date) : null;
      const label =
        parsed && !Number.isNaN(parsed.getTime())
          ? parsed.toLocaleDateString(undefined, { month: "short" })
          : String(p.date || "").slice(0, 6);
      return {
        key: String(p.date || label),
        label,
        income: Math.max(0, Number(p.income) || 0),
      };
    });
    const max = points.reduce((m, p) => Math.max(m, p.income), 0);
    return { points, max };
  }, [metricsData]);

  // Invoice collection breakdown
  const invoiceBreakdown = useMemo(() => {
    let paidCount = 0;
    let paidAmount = 0;
    let outstandingCount = 0;
    let outstandingAmount = 0;
    let overdueCount = 0;
    let overdueAmount = 0;
    let draftCount = 0;
    let draftAmount = 0;

    const now = new Date();

    rawInvoices.forEach((inv) => {
      const amt = Number(inv.amount) || 0;
      const st = String(inv.status || "").toLowerCase();

      if (st === "paid") {
        paidCount++;
        paidAmount += amt;
      } else if (st === "draft") {
        draftCount++;
        draftAmount += amt;
      } else {
        const isPastDue = inv.dueDate && new Date(inv.dueDate) < now;
        if (isPastDue || st === "overdue") {
          overdueCount++;
          overdueAmount += amt;
        } else {
          outstandingCount++;
          outstandingAmount += amt;
        }
      }
    });

    const totalCount = rawInvoices.length || 1;
    return {
      paid: { count: paidCount, amount: paidAmount, pct: Math.round((paidCount / totalCount) * 100) },
      outstanding: { count: outstandingCount, amount: outstandingAmount, pct: Math.round((outstandingCount / totalCount) * 100) },
      overdue: { count: overdueCount, amount: overdueAmount, pct: Math.round((overdueCount / totalCount) * 100) },
      draft: { count: draftCount, amount: draftAmount, pct: Math.round((draftCount / totalCount) * 100) },
      totalCount: rawInvoices.length,
    };
  }, [rawInvoices]);

  const collectionRate = useMemo(() => {
    if (totalRevenue <= 0) return 0;
    return Math.min(100, Math.round((totalPaid / totalRevenue) * 100));
  }, [totalPaid, totalRevenue]);

  // Invoicing Summary Stats Strip (4 distinct invoicing metrics)
  const summaryStats = useMemo(() => {
    const stats: Array<{
      title: string;
      amount: string;
      description: string;
      icon: any;
      iconColor: string;
    }> = [
      {
        title: "Total Receivables",
        amount: formatCurrency(totalReceivables, currency),
        description: "Outstanding payments",
        icon: Clock,
        iconColor: "text-warning",
      },
      {
        title: "Total Collected",
        amount: formatCurrency(totalPaid, currency),
        description: "Paid invoices to date",
        icon: CheckCircle2,
        iconColor: "text-success",
      },
      {
        title: "Total Invoiced",
        amount: formatCurrency(totalRevenue, currency),
        description: "Total invoiced to date",
        icon: TrendingUp,
        iconColor: "text-muted-foreground",
      },
    ];

    if (isFeatureEnabled("estimates")) {
      stats.push({
        title: "Active Estimates",
        amount: formatCurrency(activeEstimatesValue, currency),
        description: `${activeEstimates.length} quotes in pipeline`,
        icon: Calculator,
        iconColor: "text-info",
      });
    } else {
      stats.push({
        title: "Overdue Amount",
        amount: formatCurrency(totalOverdue, currency),
        description: "Unpaid past due",
        icon: AlertCircle,
        iconColor: "text-destructive",
      });
    }

    return stats;
  }, [totalReceivables, totalPaid, totalRevenue, totalOverdue, activeEstimatesValue, activeEstimates.length, currency]);

  // Recent Invoices Activity
  const recentActivity = useMemo(() => {
    const sorted = [...rawInvoices].sort((a, b) => {
      const dateA = new Date(a.date || a.issueDate || a.createdAt || 0).getTime();
      const dateB = new Date(b.date || b.issueDate || b.createdAt || 0).getTime();
      return dateB - dateA;
    });

    return sorted.slice(0, 7).map((inv: any) => {
      const rawDate = inv.date || inv.issueDate || inv.createdAt || new Date();
      const dateStr = new Date(rawDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const customerName = inv.customers?.name || inv.customerName || "Customer";
      const invNumber = inv.invoiceNumber || `INV-${inv.id}`;
      const status = inv.status || "Draft";
      const st = String(status).toLowerCase();
      const isPaid = st === "paid";
      const isOverdue = st === "overdue" || (inv.dueDate && new Date(inv.dueDate) < new Date() && st !== "paid" && st !== "draft");

      return {
        id: inv.id,
        date: dateStr,
        invoiceNumber: invNumber,
        customerName: customerName,
        status: isOverdue ? "Overdue" : status,
        amount: formatCurrency(Number(inv.amount) || 0, currency),
        isPaid,
        isOverdue,
      };
    });
  }, [rawInvoices, currency]);

  const userName = user?.name ? user.name.split(" ")[0] : "Member";

  return (
    <div className="px-4 sm:px-6 md:px-8 pt-4 md:pt-6 pb-24 max-w-7xl mx-auto space-y-6 flex-1 w-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
            <Briefcase className="size-4" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Hello, {userName}
            </h1>
            <p className="text-sm text-muted-foreground">
              Your financial overview for today.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleCreateInvoice}>
            <Plus className="size-4" />
            Create Invoice
          </Button>
        </div>
      </div>

      {/* Body Content */}
      <div className="flex-1 space-y-6 min-h-0">
        {/* Invoicing Summary Stats Strip */}
        <div id="dashboard-stats" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryStats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.title} size="sm" className="gap-2 py-4">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.title}
                  </CardTitle>
                  <Icon className={`size-4 shrink-0 ${stat.iconColor}`} />
                </CardHeader>
                <CardContent className="space-y-1">
                  {(metricsLoading && !metricsData) || (invoicesLoading && rawInvoices.length === 0) ? (
                    <Skeleton className="h-8 w-28" />
                  ) : (
                    <div className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                      {stat.amount}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {stat.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Recent Invoices & Collection Performance */}
          <div className="lg:col-span-8 space-y-6">
            {/* Recent Invoices Card */}
            <Card className="gap-0 py-0 overflow-hidden min-h-[340px]">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border px-6 py-4">
                <div className="space-y-1">
                  <CardTitle className="text-base">Recent Invoices</CardTitle>
                  <CardDescription>
                    Latest generated invoices and payment status
                  </CardDescription>
                </div>
                <Link to="/invoices">
                  <Button variant="ghost" size="sm">
                    View all
                    <ChevronRight className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {invoicesLoading && recentActivity.length === 0 ? (
                  <div className="divide-y divide-border">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="px-6 py-4 flex items-center justify-between">
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-3 w-16" />
                          <Skeleton className="h-4 w-44" />
                        </div>
                        <Skeleton className="h-5 w-16 rounded-md mr-6" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                ) : recentActivity.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground text-sm space-y-1.5">
                    <FileText className="size-8 mx-auto text-muted-foreground/50" />
                    <p className="font-medium text-foreground">No invoices generated yet</p>
                    <p className="text-xs">Create your first invoice to begin tracking billing status.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-6">Invoice &amp; Client</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="px-6 text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentActivity.map((inv) => (
                        <TableRow
                          key={inv.id}
                          onClick={() => navigate({ to: "/invoices" })}
                          className="cursor-pointer"
                        >
                          <TableCell className="px-6">
                            <div className="flex flex-col">
                              <span className="font-medium tabular-nums text-foreground">
                                {inv.invoiceNumber}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {inv.customerName}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {inv.date}
                          </TableCell>
                          <TableCell className="text-center">
                            <StatusDot
                              tone={
                                inv.isPaid
                                  ? "success"
                                  : inv.isOverdue
                                  ? "danger"
                                  : getDocumentStatusTone(inv.status)
                              }
                              label={inv.status}
                            />
                          </TableCell>
                          <TableCell
                            className={`px-6 text-right font-medium tabular-nums ${
                              inv.isPaid ? "text-success" : "text-foreground"
                            }`}
                          >
                            {inv.amount}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Invoicing Collection Performance */}
            <Card className="gap-0 py-0 overflow-hidden">
              <CardHeader className="border-b border-border px-6 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <CardTitle className="text-base">Collection Performance</CardTitle>
                    <CardDescription>
                      Rate of collected revenue vs outstanding receivables
                    </CardDescription>
                  </div>
                  <Badge variant="success" className="tabular-nums">
                    {collectionRate}% Collected
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                {/* Visual Progress Bar */}
                <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden flex">
                  <div
                    className="bg-success transition-all duration-500"
                    style={{ width: `${invoiceBreakdown.paid.pct}%` }}
                    title={`Paid: ${invoiceBreakdown.paid.pct}%`}
                  />
                  <div
                    className="bg-warning transition-all duration-500"
                    style={{ width: `${invoiceBreakdown.outstanding.pct}%` }}
                    title={`Outstanding: ${invoiceBreakdown.outstanding.pct}%`}
                  />
                  <div
                    className="bg-destructive transition-all duration-500"
                    style={{ width: `${invoiceBreakdown.overdue.pct}%` }}
                    title={`Overdue: ${invoiceBreakdown.overdue.pct}%`}
                  />
                  <div
                    className="bg-muted-foreground/30 transition-all duration-500"
                    style={{ width: `${invoiceBreakdown.draft.pct}%` }}
                    title={`Draft: ${invoiceBreakdown.draft.pct}%`}
                  />
                </div>

                {/* Legend & Breakdown Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <span className="size-2 rounded-full bg-success" />
                      Paid
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(invoiceBreakdown.paid.amount, currency)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {invoiceBreakdown.paid.count} {invoiceBreakdown.paid.count === 1 ? "invoice" : "invoices"}
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <span className="size-2 rounded-full bg-warning" />
                      Outstanding
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(invoiceBreakdown.outstanding.amount, currency)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {invoiceBreakdown.outstanding.count} {invoiceBreakdown.outstanding.count === 1 ? "invoice" : "invoices"}
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <span className="size-2 rounded-full bg-destructive" />
                      Overdue
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(invoiceBreakdown.overdue.amount, currency)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {invoiceBreakdown.overdue.count} {invoiceBreakdown.overdue.count === 1 ? "invoice" : "invoices"}
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <span className="size-2 rounded-full bg-muted-foreground/40" />
                      Draft
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(invoiceBreakdown.draft.amount, currency)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {invoiceBreakdown.draft.count} {invoiceBreakdown.draft.count === 1 ? "invoice" : "invoices"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Revenue Trend (only shown when real series data is available) */}
            {cashFlowSeries.points.length > 0 && cashFlowSeries.max > 0 && (
              <Card className="gap-0 py-0 overflow-hidden">
                <CardHeader className="border-b border-border px-6 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <CardTitle className="text-base">Revenue Trend</CardTitle>
                      <CardDescription>
                        Recent period inflows across paid invoices
                      </CardDescription>
                    </div>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      Peak {formatCurrency(cashFlowSeries.max, currency)}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="px-6 pt-6 pb-5">
                  <div
                    className="grid items-end gap-3 h-40"
                    style={{
                      gridTemplateColumns: `repeat(${cashFlowSeries.points.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {cashFlowSeries.points.map((pt) => {
                      const heightPct = Math.max(4, Math.round((pt.income / cashFlowSeries.max) * 100));
                      return (
                        <div
                          key={pt.key}
                          className="flex flex-col items-center gap-2 h-full justify-end group"
                          title={`${pt.label}: ${formatCurrency(pt.income, currency)}`}
                        >
                          <div className="w-full flex-1 flex items-end justify-center">
                            <div
                              className="w-full max-w-10 rounded-t-sm bg-foreground/85 group-hover:bg-primary transition-colors duration-150"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-muted-foreground tabular-nums truncate">
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Pipeline & Quick Actions */}
          <div className="lg:col-span-4 space-y-6">
            {/* Sales Pipeline */}
            <Card className="gap-0 py-0 overflow-hidden">
              <CardHeader className="border-b border-border px-6 py-4 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Sales Pipeline</CardTitle>
                <Link to="/estimates">
                  <Button variant="ghost" size="sm">
                    Estimates
                    <ChevronRight className="size-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                {(["Sent", "Accepted"] as const).map((status) => {
                  const count = rawEstimates.filter(
                    (e) => String(e.status || "").toLowerCase() === status.toLowerCase()
                  ).length;
                  const total = rawEstimates.length || 1;
                  const pct = Math.round((count / total) * 100);

                  return (
                    <div key={status} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-medium text-muted-foreground">
                        <span>{status === "Sent" ? "Sent estimates" : "Accepted estimates"}</span>
                        <span className="tabular-nums text-foreground">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="border-t border-border pt-3">
                  <p className="text-xs text-muted-foreground">
                    Pipeline potential:{" "}
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatCurrency(activeEstimatesValue, currency)}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Quick Invoicing Actions */}
            <Card className="gap-0 py-0 overflow-hidden">
              <CardHeader className="border-b border-border px-6 py-4">
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2">
                {isFeatureEnabled("invoices") && canView("invoices") && (
                  <Button
                    variant="outline"
                    onClick={handleCreateInvoice}
                    className="w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="size-4 text-muted-foreground" />
                      New Invoice
                    </span>
                    <Plus className="size-4 text-muted-foreground" />
                  </Button>
                )}

                {isFeatureEnabled("estimates") && canView("estimates") && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      quickCreate.trigger("estimate");
                      navigate({ to: "/estimates" });
                    }}
                    className="w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Calculator className="size-4 text-muted-foreground" />
                      New Estimate
                    </span>
                    <Plus className="size-4 text-muted-foreground" />
                  </Button>
                )}

                {isFeatureEnabled("customers") && canView("customers") && (
                  <Button
                    variant="outline"
                    onClick={() => navigate({ to: "/customers" })}
                    className="w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Users className="size-4 text-muted-foreground" />
                      Manage Clients
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Button>
                )}

                {isFeatureEnabled("items") && canView("items") && (
                  <Button
                    variant="outline"
                    onClick={() => navigate({ to: "/products-and-services/items" })}
                    className="w-full justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Package className="size-4 text-muted-foreground" />
                      Manage Items
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
