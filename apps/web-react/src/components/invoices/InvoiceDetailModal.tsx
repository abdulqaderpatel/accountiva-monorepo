import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { calculateFinancialDocumentSubtotal, formatCurrency, getDocumentSummaryDetails } from "@accountiva/shared";
import { useUpdateInvoiceStatus } from "@accountiva/api";
import { toast } from "sonner";
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  Calendar,
  Printer,
  Share2,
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
  const status = String(invoice.status || "Draft").toUpperCase();

  const isPaid = status === "PAID";
  const isOverdue = status === "OVERDUE";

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Invoice ${invoice.invoiceNumber || invoice.number}`}
      description="View invoice breakdown, client billing details, and update status."
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Top Header Card */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border border-border bg-muted/30 gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-md bg-background border border-border flex items-center justify-center text-foreground">
              <FileText className="size-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground tabular-nums">
                {invoice.invoiceNumber || invoice.number}
              </div>
              <div className="text-xs text-muted-foreground">
                Issued to {invoice.customerName || invoice.customers?.name || invoice.customer || "Client"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isPaid ? (
              <Badge variant="success">
                <CheckCircle2 className="size-3" /> Paid
              </Badge>
            ) : isOverdue ? (
              <Badge variant="danger">
                <AlertCircle className="size-3" /> Overdue
              </Badge>
            ) : status === "DRAFT" ? (
              <Badge variant="secondary">
                <FileText className="size-3" /> Draft
              </Badge>
            ) : (
              <Badge variant="warning">
                <Clock className="size-3" /> Outstanding
              </Badge>
            )}
          </div>
        </div>

        {/* Client & Date Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-4 gap-1 shadow-none">
            <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Building2 className="size-3.5" /> Billed Client
            </div>
            <div className="text-sm font-semibold text-foreground mt-1">
              {invoice.customerName || invoice.customers?.name || invoice.customer || "Unknown Customer"}
            </div>
            <div className="text-xs text-muted-foreground">
              {invoice.email || invoice.customers?.email || "No email provided"}
            </div>
          </Card>

          <Card className="p-4 gap-1 shadow-none">
            <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Calendar className="size-3.5" /> Timeline
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Date: <span className="text-foreground font-medium tabular-nums">{invoice.date || invoice.issueDate || "Today"}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Due Date: <span className="text-foreground font-medium tabular-nums">{invoice.dueDate || "Net 15"}</span>
            </div>
          </Card>
        </div>

        {/* Line Items Table */}
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 font-medium text-muted-foreground text-xs">
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-center">Qty</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lineItems.length > 0 ? (
                lineItems.map((it: any, idx: number) => (
                  <tr key={idx} className="hover:bg-muted/30">
                    <td className="py-2.5 px-3 font-medium text-foreground">
                      {it.itemName || it.name || "Service Item"}
                      {it.description ? (
                        <div className="text-xs font-normal text-muted-foreground">{it.description}</div>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-3 text-center text-muted-foreground tabular-nums">
                      {it.quantity || 1}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                      {formatCurrency(Number(it.rate) || 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium text-foreground">
                      {formatCurrency(
                        Number.isFinite(Number(it.amount))
                          ? Number(it.amount)
                          : (Number(it.quantity) || 1) * (Number(it.rate) || 0),
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-2.5 px-3 font-medium text-foreground">
                    General Invoiced Services
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-muted-foreground">1</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                    {formatCurrency(rawSubtotal)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-medium text-foreground">
                    {formatCurrency(rawSubtotal)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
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

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="size-3.5" />
              <span>Print / PDF</span>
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

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
            <Button size="sm" variant="outline" onClick={() => setIsSendOpen(true)}>
              <Send className="size-3.5" />
              <span>Send Email</span>
            </Button>

            {!isPaid && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleStatusUpdate("Paid")}
                loading={updateStatusMutation.isPending && targetStatus === "Paid"}
                disabled={updateStatusMutation.isPending}
                className="text-success border-success/30 hover:bg-success/10 hover:text-success"
              >
                {(!updateStatusMutation.isPending || targetStatus !== "Paid") && <Check className="size-3.5" />}
                <span>Mark Paid</span>
              </Button>
            )}

            {status === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => handleStatusUpdate("Outstanding")}
                loading={updateStatusMutation.isPending && targetStatus === "Outstanding"}
                disabled={updateStatusMutation.isPending}
              >
                {(!updateStatusMutation.isPending || targetStatus !== "Outstanding") && <Check className="size-3.5" />}
                <span>Finalize Invoice</span>
              </Button>
            )}

            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>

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
    </Modal>
  );
}
