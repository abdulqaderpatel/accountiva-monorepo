import React, { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusDot, getDocumentStatusTone } from "@/components/ui/status-dot";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { formatCurrency, getDocumentSummaryDetails } from "@accountiva/shared";
import { useUpdateInvoiceStatus } from "@accountiva/api";
import { toast } from "sonner";
import {
  FileText,
  Building2,
  Calendar,
  Printer,
  Send,
  Check,
  Copy,
} from "lucide-react";
import { SendInvoiceModal } from "./SendInvoiceModal";
import { InvoiceTemplate } from "./InvoiceTemplate";
import { printDocument } from "@/lib/printDocument";

interface InvoiceDetailModalProps {
  isOpen: boolean;
  invoice: any | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function InvoiceDetailModal({
  isOpen,
  invoice,
  onClose,
  onSuccess,
}: InvoiceDetailModalProps) {
  const [isSendOpen, setIsSendOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<"Paid" | "Outstanding" | null>(null);
  const updateStatusMutation = useUpdateInvoiceStatus();

  if (!invoice) return null;

  const lineItems = Array.isArray(invoice.items) ? invoice.items : [];
  const summary = getDocumentSummaryDetails(invoice);
  const rawAmount = summary.total;
  const rawTax = summary.taxAmount;
  const rawDiscount = summary.discountAmount;
  const rawShipping = summary.shippingCharges;
  const rawAdjustment = summary.adjustment;
  const rawSubtotal = summary.subtotal;
  const statusLabel = String(invoice.status || "Draft");
  const statusUpper = statusLabel.toUpperCase();
  const isPaid = statusUpper === "PAID";

  const handleStatusUpdate = async (newStatus: "Paid" | "Outstanding") => {
    setTargetStatus(newStatus);
    try {
      await updateStatusMutation.mutateAsync({
        id: invoice.id,
        status: newStatus,
      });
      toast.success(
        newStatus === "Outstanding" ? "Invoice finalized!" : "Invoice marked as Paid!",
      );
      onSuccess?.();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to update status");
    } finally {
      setTargetStatus(null);
    }
  };

  const handlePrint = () => {
    const target = document.getElementById("invoice-detail-print-container");
    if (target instanceof HTMLElement) {
      printDocument(
        target,
        `Invoice-${invoice?.invoiceNumber || invoice?.number || "INV"}`
      );
    } else {
      window.print();
    }
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader className="pr-12">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-md bg-muted border border-border flex items-center justify-center text-foreground shrink-0">
                  <FileText className="size-4" />
                </div>
                <div className="min-w-0">
                  <SheetTitle className="tabular-nums truncate">
                    {invoice.invoiceNumber || invoice.number}
                  </SheetTitle>
                  <SheetDescription className="truncate">
                    Issued to {invoice.customerName || invoice.customers?.name || invoice.customer || "Client"}
                  </SheetDescription>
                </div>
              </div>
              <StatusDot
                tone={getDocumentStatusTone(statusLabel)}
                label={statusLabel}
                className="shrink-0 mt-1"
              />
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Total highlight bar */}
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3.5">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Total Amount</div>
                <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums mt-0.5">
                  {formatCurrency(rawAmount)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-medium text-muted-foreground">Due Date</div>
                <div className="text-sm font-medium text-foreground tabular-nums mt-0.5">
                  {invoice.dueDate || "Net 15"}
                </div>
              </div>
            </div>

            {/* Client & Timeline Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card className="p-4 gap-1 shadow-none">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Building2 className="size-3.5" /> Billed Client
                </div>
                <div className="text-sm font-medium text-foreground mt-1">
                  {invoice.customerName || invoice.customers?.name || invoice.customer || "Unknown Customer"}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {invoice.email || invoice.customers?.email || "No email provided"}
                </div>
              </Card>

              <Card className="p-4 gap-1 shadow-none">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="size-3.5" /> Timeline
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Issued: <span className="text-foreground font-medium tabular-nums">{invoice.date || invoice.issueDate || "Today"}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Due: <span className="text-foreground font-medium tabular-nums">{invoice.dueDate || "Net 15"}</span>
                </div>
              </Card>
            </div>

            {/* Line Items Table */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">Line Items</h3>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="px-3">Description</TableHead>
                      <TableHead className="px-3 text-center w-14">Qty</TableHead>
                      <TableHead className="px-3 text-right">Rate</TableHead>
                      <TableHead className="px-3 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineItems.length > 0 ? (
                      lineItems.map((it: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="px-3 font-medium text-foreground">
                            {it.itemName || it.name || "Service Item"}
                            {it.description ? (
                              <div className="text-xs font-normal text-muted-foreground mt-0.5">{it.description}</div>
                            ) : null}
                          </TableCell>
                          <TableCell className="px-3 text-center text-muted-foreground tabular-nums">
                            {it.quantity || 1}
                          </TableCell>
                          <TableCell className="px-3 text-right tabular-nums text-muted-foreground">
                            {formatCurrency(Number(it.rate) || 0)}
                          </TableCell>
                          <TableCell className="px-3 text-right tabular-nums font-medium text-foreground">
                            {formatCurrency(
                              Number.isFinite(Number(it.amount))
                                ? Number(it.amount)
                                : (Number(it.quantity) || 1) * (Number(it.rate) || 0),
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell className="px-3 font-medium text-foreground">
                          General Invoiced Services
                        </TableCell>
                        <TableCell className="px-3 text-center tabular-nums text-muted-foreground">1</TableCell>
                        <TableCell className="px-3 text-right tabular-nums text-muted-foreground">
                          {formatCurrency(rawSubtotal)}
                        </TableCell>
                        <TableCell className="px-3 text-right tabular-nums font-medium text-foreground">
                          {formatCurrency(rawSubtotal)}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Calculation Totals */}
            <div className="flex justify-end pt-1">
              <div className="w-64 space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-foreground font-medium">
                    {formatCurrency(rawSubtotal)}
                  </span>
                </div>
                {rawDiscount > 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>
                      Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}
                    </span>
                    <span className="tabular-nums text-success font-medium">
                      - {formatCurrency(rawDiscount)}
                    </span>
                  </div>
                ) : null}
                {rawShipping !== 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span className="tabular-nums text-foreground font-medium">
                      {formatCurrency(rawShipping)}
                    </span>
                  </div>
                ) : null}
                {summary.packagingCharges > 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Packaging</span>
                    <span className="tabular-nums text-foreground font-medium">
                      {formatCurrency(summary.packagingCharges)}
                    </span>
                  </div>
                ) : null}
                {(rawDiscount > 0 || (summary.taxOnCharges && (rawShipping > 0 || summary.packagingCharges > 0))) && rawTax > 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Taxable Value</span>
                    <span className="tabular-nums text-foreground font-medium">
                      {formatCurrency(summary.taxableValue)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-muted-foreground">
                  <span>
                    Tax{summary.taxPercent > 0 ? ` (GST ${summary.taxPercent}%)` : ""}
                  </span>
                  <span className="tabular-nums text-foreground font-medium">
                    {formatCurrency(rawTax)}
                  </span>
                </div>
                {rawAdjustment !== 0 ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Adjustment</span>
                    <span className="tabular-nums text-foreground font-medium">
                      {formatCurrency(rawAdjustment)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between pt-2 border-t border-border text-base font-semibold text-foreground">
                  <span>Total Amount</span>
                  <span className="tabular-nums">
                    {formatCurrency(rawAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <SheetFooter>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="size-3.5" />
                <span>Print</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const url = `${window.location.origin}/invoices/view/${invoice.id}`;
                  navigator.clipboard.writeText(url);
                  toast.success("Public invoice link copied to clipboard!");
                }}
              >
                <Copy className="size-3.5" />
                <span>Copy Link</span>
              </Button>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              <Button size="sm" variant="outline" onClick={() => setIsSendOpen(true)}>
                <Send className="size-3.5" />
                <span>Send</span>
              </Button>

              {!isPaid && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleStatusUpdate("Paid")}
                  loading={updateStatusMutation.isPending && targetStatus === "Paid"}
                  disabled={updateStatusMutation.isPending}
                >
                  {(!updateStatusMutation.isPending || targetStatus !== "Paid") && <Check className="size-3.5" />}
                  <span>Mark Paid</span>
                </Button>
              )}

              {statusUpper === "DRAFT" && (
                <Button
                  size="sm"
                  onClick={() => handleStatusUpdate("Outstanding")}
                  loading={updateStatusMutation.isPending && targetStatus === "Outstanding"}
                  disabled={updateStatusMutation.isPending}
                >
                  {(!updateStatusMutation.isPending || targetStatus !== "Outstanding") && <Check className="size-3.5" />}
                  <span>Finalize</span>
                </Button>
              )}
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Send Invoice Modal */}
      <SendInvoiceModal
        isOpen={isSendOpen}
        invoice={invoice}
        onClose={() => setIsSendOpen(false)}
        onSuccess={() => {
          onSuccess?.();
        }}
      />

      {/* Hidden Invoice Template for Clean Isolated Printing */}
      <div id="invoice-detail-print-container" style={{ display: "none" }}>
        <InvoiceTemplate invoice={invoice} />
      </div>
    </>
  );
}
