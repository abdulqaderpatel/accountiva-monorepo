import React, { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Mail,
  Phone,
  Building2,
  MapPin,
  FileText,
  Calculator,
  TrendingUp,
  TrendingDown,
  Plus,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate, exportToCsv } from "@accountiva/shared";
import {
  useCustomer,
  useInvoices,
  useEstimates,
} from "@accountiva/api";
import { AddCustomerModal } from "@/components/customers/AddCustomerModal";
import { CreateInvoiceModal } from "@/components/invoices/CreateInvoiceModal";
import { toast } from "sonner";

export function CustomerDetail() {
  const { id } = useParams({ strict: false }) as { id: string };
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"Transactions" | "Statements" | "Details">("Transactions");
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  const { data: customerData, isLoading: isCustLoading, isError, refetch } = useCustomer(id);
  const { data: apiInvoices, refetch: refetchInvoices } = useInvoices();
  const { data: apiEstimates, refetch: refetchEstimates } = useEstimates();

  const customer = customerData?.data || customerData || {};

  useEffect(() => {
    if (isError) {
      toast.error("Failed to load customer profile");
      navigate({ to: "/customers" });
    }
  }, [isError, navigate]);

  // Find invoices & estimates for this customer (prioritize embedded data from details endpoint)
  const customerInvoices = useMemo(() => {
    if (Array.isArray(customer?.invoices) && customer.invoices.length > 0) {
      return customer.invoices;
    }
    const raw: any[] = Array.isArray(apiInvoices)
      ? apiInvoices
      : Array.isArray(apiInvoices?.data)
      ? apiInvoices.data
      : Array.isArray(apiInvoices?.invoices)
      ? apiInvoices.invoices
      : [];
    return raw.filter(
      (inv) =>
        inv.customerId === id ||
        (customer?.name && (inv.customerName === customer.name || inv.customers?.name === customer.name))
    );
  }, [customer?.invoices, apiInvoices, id, customer?.name]);

  const customerEstimates = useMemo(() => {
    if (Array.isArray(customer?.estimates) && customer.estimates.length > 0) {
      return customer.estimates;
    }
    const raw: any[] = Array.isArray(apiEstimates)
      ? apiEstimates
      : Array.isArray(apiEstimates?.data)
      ? apiEstimates.data
      : Array.isArray(apiEstimates?.estimates)
      ? apiEstimates.estimates
      : [];
    return raw.filter(
      (est) =>
        est.customerId === id ||
        (customer?.name && (est.customerName === customer.name || est.customers?.name === customer.name))
    );
  }, [customer?.estimates, apiEstimates, id, customer?.name]);

  const customerExpenses = useMemo(() => {
    return Array.isArray(customer?.expenses) ? customer.expenses : [];
  }, [customer?.expenses]);

  // Combined sorted transactions matching Vue
  const sortedTransactions = useMemo(() => {
    const invoices = customerInvoices.map((inv: any) => ({
      ...inv,
      type: "Invoice",
      date: inv.date || inv.issueDate || inv.createdAt || "",
      amount: Number(inv.amount) || 0,
    }));
    const estimates = customerEstimates.map((est: any) => ({
      ...est,
      type: "Estimate",
      date: est.date || est.expiryDate || est.createdAt || "",
      amount: Number(est.amount) || 0,
    }));
    const expenses = customerExpenses.map((exp: any) => ({
      ...exp,
      type: "Expense",
      date: exp.date || exp.createdAt || "",
      amount: Number(exp.amount) || 0,
    }));
    const creditNotes = (Array.isArray(customer?.credit_notes) ? customer.credit_notes : []).map((cn: any) => ({
      ...cn,
      type: "Credit Note",
      date: cn.date || cn.created_at || cn.createdAt || "",
      amount: Number(cn.amount) || 0,
    }));

    return [...invoices, ...estimates, ...expenses, ...creditNotes].sort(
      (a: any, b: any) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
  }, [customerInvoices, customerEstimates, customerExpenses, customer?.credit_notes]);

  const statements = useMemo(() => sortedTransactions, [sortedTransactions]);

  // Summary and statistics matching Vue
  const outstandingBalance = useMemo(() => {
    if (customer?.summary?.outstandingBalance !== undefined) {
      return Number(customer.summary.outstandingBalance) || 0;
    }
    return customerInvoices
      .filter((i: any) => {
        const s = String(i.status || "").toLowerCase();
        return s !== "paid" && s !== "draft";
      })
      .reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0);
  }, [customer?.summary?.outstandingBalance, customerInvoices]);

  const totalPaidRevenue = useMemo(() => {
    if (customer?.summary?.totalPaid !== undefined) {
      return Number(customer.summary.totalPaid) || 0;
    }
    return customerInvoices
      .filter((i: any) => String(i.status || "").toLowerCase() === "paid")
      .reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0);
  }, [customer?.summary?.totalPaid, customerInvoices]);

  const summaryEstimatedProfit = useMemo(() => {
    if (customer?.summary?.estimatedProfit !== undefined) {
      return Number(customer.summary.estimatedProfit) || 0;
    }
    return totalPaidRevenue;
  }, [customer?.summary?.estimatedProfit, totalPaidRevenue]);

  const summaryEstimateCount = useMemo(() => {
    if (customer?.summary?.estimateCount !== undefined) {
      return customer.summary.estimateCount;
    }
    return customerEstimates.length;
  }, [customer?.summary?.estimateCount, customerEstimates.length]);

  const stats = [
    {
      title: "Outstanding Balance",
      amount: formatCurrency(outstandingBalance),
      icon: TrendingUp,
      iconColor: "text-destructive",
    },
    {
      title: "Total Revenue",
      amount: formatCurrency(totalPaidRevenue),
      icon: TrendingDown,
      iconColor: "text-success",
    },
    {
      title: "Estimated Profit",
      amount: formatCurrency(summaryEstimatedProfit),
      icon: TrendingUp,
      iconColor: "text-warning",
    },
  ];

  const handleExportStatement = () => {
    if (!statements || statements.length === 0) {
      toast.error("No statement records to export");
      return;
    }
    const exportData = statements.map((s: any) => ({
      Date: s.date ? formatDate(s.date) : "",
      Type: s.type,
      Reference:
        s.invoice_number ||
        s.estimate_number ||
        s.invoiceNumber ||
        s.estimateNumber ||
        s.reference ||
        s.id,
      Amount: s.amount || 0,
      Status: s.status || "",
    }));
    const filename = customer?.name
      ? `statement-${customer.name.toLowerCase().replace(/\s+/g, "-")}`
      : "customer-statement";
    exportToCsv(exportData, filename);
    toast.success("Account statement exported as CSV");
  };

  const tabs = ["Transactions", "Statements", "Details"] as const;

  return (
    <div className="px-4 sm:px-6 md:px-8 pt-4 md:pt-6 pb-16 max-w-7xl mx-auto space-y-6 flex-1 w-full">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => navigate({ to: "/customers" })}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Customers</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground text-xl font-semibold">
              {customer?.name?.charAt(0) || "C"}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  {customer?.name || (isCustLoading ? "Loading..." : "Customer Profile")}
                </h1>
                {(customer?.gst_number || customer?.gstNumber) && (
                  <span className="px-2 py-0.5 rounded-md bg-muted text-xs font-medium text-muted-foreground border border-border tabular-nums">
                    GSTIN: {customer.gst_number || customer.gstNumber}
                  </span>
                )}
                {customer?.pan && (
                  <span className="px-2 py-0.5 rounded-md bg-muted text-xs font-medium text-muted-foreground border border-border tabular-nums">
                    PAN: {customer.pan}
                  </span>
                )}
              </div>
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Building2 className="size-4" />
                {customer?.company || "Individual Customer"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsEditingCustomer(true)}
              variant="outline"
              size="sm"
            >
              Edit Profile
            </Button>
            <Button
              onClick={() => setIsInvoiceOpen(true)}
              size="sm"
            >
              <Plus className="size-4" />
              New Invoice
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {isCustLoading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} size="sm" className="gap-2 py-4">
              <CardContent className="space-y-2.5">
                <Skeleton className="h-4 w-24" />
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
                    Total lifetime value
                  </p>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Main Content Grid: 1/3 Left Column, 2/3 Right Column */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Details & Contact */}
        <div className="space-y-6">
          <Card className="gap-0 py-0 overflow-hidden">
            <CardHeader className="border-b border-border py-3.5 px-6">
              <CardTitle className="text-base">Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Mail className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Email
                    </p>
                    <p className="text-sm font-medium text-foreground">
                      {customer?.email || "No email provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Phone className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Phone
                    </p>
                    <p className="text-sm font-medium text-foreground">
                      {customer?.phone || "No phone provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <MapPin className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">
                      Billing Address
                    </p>
                    <p className="text-sm font-medium text-foreground leading-relaxed whitespace-pre-line">
                      {customer?.billingAddress || customer?.address || "No address provided"}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden py-0 gap-0">
            <CardHeader className="border-b border-border py-4 px-6">
              <CardTitle className="text-sm font-semibold">Relationship Stats</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Customer Since</span>
                  <span className="text-sm font-medium text-foreground tabular-nums">
                    {formatDate(customer?.created_at || customer?.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Estimated Profit</span>
                  <span className="text-sm font-medium text-foreground tabular-nums">
                    {formatCurrency(summaryEstimatedProfit)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Outstanding Quotes</span>
                  <span className="text-sm font-medium text-foreground tabular-nums">
                    {summaryEstimateCount}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Tabs Content */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-muted p-1 rounded-lg flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Transactions Tab */}
          {activeTab === "Transactions" && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {isCustLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-lg" />
                  ))}
                </div>
              ) : sortedTransactions.length > 0 ? (
                <div className="space-y-2.5">
                  {sortedTransactions.map((item) => (
                    <div
                      key={`${item.type}-${item.id}`}
                      onClick={() => {
                        if (item.type === "Invoice") navigate({ to: "/invoices" });
                        else if (item.type === "Credit Note") navigate({ to: "/sales/credit-notes" });
                        else navigate({ to: "/estimates" });
                      }}
                      className="p-4 rounded-lg bg-card border border-border hover:bg-accent/50 transition-colors flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`size-9 rounded-md flex items-center justify-center border ${
                            item.type === "Invoice"
                              ? "bg-muted text-foreground border-transparent"
                              : "bg-warning/12 text-warning border-transparent"
                          }`}
                        >
                          {item.type === "Invoice" ? (
                            <FileText className="size-4" />
                          ) : item.type === "Estimate" ? (
                            <Calculator className="size-4" />
                          ) : (
                            <TrendingDown className="size-4" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-foreground tabular-nums">
                              {item.invoice_number ||
                                item.estimate_number ||
                                item.credit_note_number ||
                                item.invoiceNumber ||
                                item.estimateNumber ||
                                item.creditNoteNumber ||
                                item.number ||
                                item.id}
                            </p>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                                item.status === "Paid" || item.status === "Accepted"
                                  ? "border-transparent bg-success/12 text-success"
                                  : "border-transparent bg-secondary text-secondary-foreground"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {item.type} • {formatDate(item.date)} •{" "}
                            {item.type === "Expense"
                              ? item.expense_account
                              : item.invoice_number ||
                                item.estimate_number ||
                                item.credit_note_number ||
                                item.invoiceNumber ||
                                item.estimateNumber ||
                                item.creditNoteNumber ||
                                item.number ||
                                item.id}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground tabular-nums">
                            {formatCurrency(item.amount)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Amount
                          </p>
                        </div>
                        <ChevronRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-muted/20 rounded-lg border border-dashed border-border">
                  <FileText className="size-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground">No transactions found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Start by creating an invoice for this customer.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Statements Tab */}
          {activeTab === "Statements" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Card className="overflow-hidden py-0 gap-0">
                <CardHeader className="border-b border-border py-4 px-6">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">Account Statement</CardTitle>
                    <Button variant="outline" size="sm" onClick={handleExportStatement}>
                      <FileText className="size-3.5" /> Export Statement
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        <th className="px-6 py-3 text-xs font-medium text-muted-foreground">
                          Date
                        </th>
                        <th className="px-6 py-3 text-xs font-medium text-muted-foreground">
                          Reference
                        </th>
                        <th className="px-6 py-3 text-xs font-medium text-muted-foreground text-right">
                          Amount
                        </th>
                        <th className="px-6 py-3 text-xs font-medium text-muted-foreground text-right">
                          Balance
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {statements.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-8 text-center text-sm text-muted-foreground">
                            No statement records found
                          </td>
                        </tr>
                      ) : (
                        statements.map((item, index) => (
                          <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-6 py-3.5 text-sm text-muted-foreground tabular-nums">{formatDate(item.date)}</td>
                            <td className="px-6 py-3.5">
                              <p className="text-sm font-medium text-foreground tabular-nums">
                                {item.invoice_number ||
                                  item.estimate_number ||
                                  item.invoiceNumber ||
                                  item.estimateNumber ||
                                  item.number ||
                                  item.id}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.type}
                              </p>
                            </td>
                            <td className="px-6 py-3.5 text-sm font-medium text-right text-foreground tabular-nums">
                              {formatCurrency(item.amount)}
                            </td>
                            <td className="px-6 py-3.5 text-sm font-semibold text-right text-foreground tabular-nums">
                              {formatCurrency(
                                statements.slice(index).reduce((sum, s) => sum + Number(s.amount || 0), 0)
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Details Tab */}
          {activeTab === "Details" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Card className="overflow-hidden py-0 gap-0">
                <CardHeader className="border-b border-border py-4 px-6">
                  <CardTitle className="text-sm font-semibold">Full Business Details</CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid sm:grid-cols-2 gap-8">
                    <div className="space-y-5">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Legal Name
                        </p>
                        <p className="text-sm font-medium text-foreground">{customer?.name || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Company / Trade Name
                        </p>
                        <p className="text-sm font-medium text-foreground">{customer?.company || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          GST Treatment
                        </p>
                        <p className="text-sm font-medium text-foreground">
                          {customer?.gstTreatment || customer?.gst_treatment || "N/A"}
                        </p>
                      </div>
                      {(customer?.gstNumber || customer?.gst_number) && (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground mb-1">
                            GST Identification Number
                          </p>
                          <p className="text-sm tabular-nums font-medium text-foreground">
                            {customer?.gstNumber || customer?.gst_number}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Payment Terms
                        </p>
                        <p className="text-sm font-medium text-foreground">{customer?.paymentTerms || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Currency
                        </p>
                        <p className="text-sm font-medium text-foreground">{customer?.currency || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Website
                        </p>
                        <p className="text-sm font-medium text-foreground">{customer?.website || "N/A"}</p>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          General Address
                        </p>
                        <p className="text-sm font-medium text-foreground leading-relaxed">{customer?.address || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Billing Address
                        </p>
                        <p className="text-sm font-medium text-foreground leading-relaxed whitespace-pre-line">
                          {customer?.billingAddress || "N/A"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Shipping Address
                        </p>
                        <p className="text-sm font-medium text-foreground leading-relaxed whitespace-pre-line">
                          {customer?.shippingAddress || "N/A"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Internal Notes
                        </p>
                        <p
                          className={`text-sm text-muted-foreground leading-relaxed whitespace-pre-line ${
                            !customer?.notes ? "italic text-muted-foreground/70" : ""
                          }`}
                        >
                          {customer?.notes || "No internal notes added for this customer."}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Modals matching Vue */}
      <AddCustomerModal
        isOpen={isEditingCustomer}
        customer={customer}
        onClose={() => setIsEditingCustomer(false)}
        onSuccess={() => refetch()}
      />

      <CreateInvoiceModal
        isOpen={isInvoiceOpen}
        initialCustomerId={id}
        onClose={() => setIsInvoiceOpen(false)}
        onSuccess={() => {
          refetch();
          refetchInvoices();
        }}
      />
    </div>
  );
}

export default CustomerDetail;
