import React, { useMemo } from "react";
import { formatCurrency, formatDate, getDocumentSummaryDetails } from "@accountiva/shared";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

export interface TemplateSettings {
  showLogo: boolean;
  showOrgName: boolean;
  showOrgAddress: boolean;
  showGSTIN: boolean;
  showInvoiceNumber: boolean;
  showDate: boolean;
  showDueDate: boolean;
  showClientCompany: boolean;
  showClientAddress: boolean;
  showItemDescription: boolean;
  showQuantity: boolean;
  showRate: boolean;
  showTax: boolean;
  showSubtotal: boolean;
  showFooter: boolean;
}

export const defaultTemplateSettings: TemplateSettings = {
  showLogo: true,
  showOrgName: true,
  showOrgAddress: true,
  showGSTIN: true,
  showInvoiceNumber: true,
  showDate: true,
  showDueDate: true,
  showClientCompany: true,
  showClientAddress: true,
  showItemDescription: true,
  showQuantity: true,
  showRate: true,
  showTax: true,
  showSubtotal: true,
  showFooter: true,
};

export type TemplateId = "standard" | "modern" | "minimal" | "premium" | "bw-minimalist";

export interface InvoiceTemplateProps {
  invoice: any;
  organization?: any;
  templateId?: TemplateId;
  settings?: TemplateSettings;
  showWatermark?: boolean;
}

export function InvoiceTemplate({
  invoice,
  organization,
  templateId = "standard",
  settings = defaultTemplateSettings,
  showWatermark,
}: InvoiceTemplateProps) {
  const { currentOrganization } = useAuth();
  const org = organization || currentOrganization || {};

  const shouldShowWatermark = useMemo(() => {
    if (typeof showWatermark === "boolean") return showWatermark;
    return String(org.plan || "").toLowerCase() !== "pro";
  }, [showWatermark, org.plan]);

  const documentLogoUrl = org.large_logo_url || org.logo_url || org.small_logo_url;

  const invoiceItems = useMemo(() => {
    if (Array.isArray(invoice?.items) && invoice.items.length > 0) {
      return invoice.items;
    }
    return [
      {
        id: "1",
        name: invoice?.description || "Services Rendered",
        description: "Professional accounting consultancy and development",
        quantity: 1,
        rate: Number(invoice?.amount) || 0,
        amount: Number(invoice?.amount) || 0,
      },
    ];
  }, [invoice]);

  const summary = useMemo(() => {
    return getDocumentSummaryDetails(invoice);
  }, [invoice]);

  const subtotal = summary.subtotal;
  const discount = summary.discountAmount;
  const taxableAmount = summary.taxableAmount;
  const tax = summary.taxAmount;
  const taxPercent = summary.taxPercent;
  const shippingCharges = summary.shippingCharges;
  const packagingCharges = summary.packagingCharges;
  const otherCharges = summary.otherCharges || 0;
  const adjustment = summary.adjustment;
  const roundOff = summary.roundOff;
  const total = summary.total;

  const sumOfKnownBreakdown = useMemo(() => {
    return (
      Math.round(
        (taxableAmount +
          tax +
          shippingCharges +
          packagingCharges +
          otherCharges +
          roundOff +
          Number.EPSILON) *
          100
      ) / 100
    );
  }, [
    taxableAmount,
    tax,
    shippingCharges,
    packagingCharges,
    otherCharges,
    roundOff,
  ]);

  const unlistedAdjustment = useMemo(() => {
    const diff =
      Math.round((total - sumOfKnownBreakdown + Number.EPSILON) * 100) / 100;
    return Math.abs(diff) > 0.01 ? diff : 0;
  }, [total, sumOfKnownBreakdown]);

  const printableCustomFields = useMemo(() => {
    if (!invoice?.customFields) return [];
    if (Array.isArray(invoice.customFields)) {
      return invoice.customFields.filter(
        (f: any) =>
          f.printOnDocument !== false &&
          f.value !== null &&
          f.value !== undefined &&
          f.value !== ""
      );
    }
    return [];
  }, [invoice]);

  const isEstimate = Boolean(invoice?.estimateNumber && !invoice?.invoiceNumber);
  const docTitle = isEstimate ? "Estimate" : "Invoice";
  const docNumber = invoice?.estimateNumber || invoice?.invoiceNumber || invoice?.number || "";
  const docEndDate = invoice?.expiryDate || invoice?.dueDate;
  const docEndDateLabel = invoice?.expiryDate ? "Expiry Date" : "Due Date";
  const docEndDateShortLabel = invoice?.expiryDate ? "Expires" : "Due";

  const customerName =
    invoice?.customers?.name ||
    invoice?.customerName ||
    invoice?.customer?.name ||
    "Valued Client";

  const customerAddress =
    invoice?.billingAddress ||
    invoice?.billing_address ||
    invoice?.customers?.billingAddress ||
    invoice?.customers?.billing_address ||
    invoice?.customers?.address ||
    invoice?.customerAddress ||
    invoice?.customer?.address ||
    "";

  const customerShippingAddress =
    invoice?.shippingAddress ||
    invoice?.shipping_address ||
    invoice?.customers?.shippingAddress ||
    invoice?.customers?.shipping_address ||
    "";

  const customerCompany =
    invoice?.customers?.company ||
    invoice?.customerCompany ||
    invoice?.customer?.company ||
    "";

  const customerPhone =
    invoice?.customers?.phone ||
    invoice?.customerPhone ||
    invoice?.customer?.phone ||
    "";

  const customerEmail =
    invoice?.customers?.email ||
    invoice?.customerEmail ||
    invoice?.customer?.email ||
    "";

  const customerWebsite =
    invoice?.customers?.website ||
    invoice?.customerWebsite ||
    invoice?.customer?.website ||
    "";

  const customerGstin =
    invoice?.customers?.gstNumber ||
    invoice?.customers?.gst_number ||
    invoice?.customers?.gstin ||
    invoice?.customerGstin ||
    invoice?.customer?.gstNumber ||
    "";

  const customerNotes =
    (typeof invoice?.notes === "string" && invoice.notes.trim()) ||
    (typeof invoice?.customerNotes === "string" && invoice.customerNotes.trim()) ||
    "";

  const termsConditionsText =
    (typeof invoice?.termsConditions === "string" && invoice.termsConditions.trim()) ||
    (typeof invoice?.terms_conditions === "string" && invoice.terms_conditions.trim()) ||
    "";

  const formatAmount = (val: number, _alwaysShowDecimals = true) => {
    const rounded = Math.round((Number(val) || 0) * 100) / 100;
    return formatCurrency(rounded, org.currency, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className={cn("w-full max-w-[800px] mx-auto select-text printable-document print:max-w-none print:m-0 print:w-full", `template-${templateId}`)}>
      {/* 1. Standard Template */}
      {templateId === "standard" && (
        <div className="p-8 bg-white text-slate-800 font-sans shadow-xs rounded-xl border border-slate-100 print:shadow-none print:border-none print:p-3 print:py-2 print:rounded-none">
          <div className="flex justify-between items-start mb-10 print:mb-2">
            <div>
              {documentLogoUrl && settings.showLogo && (
                <img
                  src={documentLogoUrl}
                  alt="Logo"
                  className="h-12 mb-3 object-contain print:h-9 print:mb-1"
                />
              )}
              {settings.showOrgName && (
                <h1 className="text-2xl font-bold text-slate-900 uppercase tracking-tight print:text-lg">
                  {org.name || "Accountiva"}
                </h1>
              )}
              {settings.showOrgAddress && org.address && (
                <p className="text-xs text-slate-500 whitespace-pre-line max-w-[260px] leading-relaxed mt-1 print:mt-0 print:text-[11px]">
                  {org.address}
                </p>
              )}
              {settings.showGSTIN && org.gstin && (
                <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase font-mono print:mt-0">
                  GSTIN: {org.gstin}
                </p>
              )}
            </div>

            <div className="text-right">
              <h2 className="text-4xl font-light text-slate-300 uppercase tracking-widest mb-3 print:mb-1 print:text-2xl">
                {docTitle}
              </h2>
              {settings.showInvoiceNumber && (
                <p className="text-sm font-bold text-slate-800 font-mono print:text-xs">
                  #{docNumber}
                </p>
              )}
              {settings.showDate && invoice.date && (
                <p className="text-xs text-slate-500 mt-0.5 print:text-[11px]">
                  Date: {formatDate(invoice.date)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 mb-10 border-y border-slate-100 py-6 print:py-2 print:mb-2 print:gap-4">
            <div>
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 print:mb-0.5">
                Bill To:
              </h3>
              <p className="text-sm font-bold text-slate-800 print:text-xs">{customerName}</p>
              {settings.showClientCompany && customerCompany && (
                <p className="text-xs text-slate-600 mt-0.5 print:text-[11px]">{customerCompany}</p>
              )}
              {settings.showClientAddress && customerAddress && (
                <p className="text-xs text-slate-500 whitespace-pre-line mt-1 leading-relaxed print:mt-0.5 print:text-[10px]">
                  {customerAddress}
                </p>
              )}
              {(customerPhone || customerEmail || customerWebsite || customerGstin) && (
                <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 print:text-[9px] print:mt-0.5">
                  {customerPhone && <p>Phone: {customerPhone}</p>}
                  {customerEmail && <p>Email: {customerEmail}</p>}
                  {customerWebsite && <p>Web: {customerWebsite}</p>}
                  {customerGstin && <p className="font-mono font-semibold text-slate-600">GSTIN: {customerGstin}</p>}
                </div>
              )}
              {settings.showClientAddress && customerShippingAddress && (
                <div className="mt-3 pt-2 border-t border-slate-100 print:mt-1 print:pt-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                    Ship To:
                  </h4>
                  <p className="text-xs text-slate-500 whitespace-pre-line leading-relaxed print:text-[10px]">
                    {customerShippingAddress}
                  </p>
                </div>
              )}
            </div>

            <div className="text-right">
              {settings.showDueDate && docEndDate && (
                <>
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 print:mb-0.5">
                    {docEndDateLabel}:
                  </h3>
                  <p className="text-sm font-bold text-slate-800 print:text-xs">
                    {formatDate(docEndDate)}
                  </p>
                </>
              )}

              <div className="mt-3 inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border uppercase tracking-wider bg-slate-50 text-slate-700 border-slate-200 print:mt-1 print:text-[10px]">
                Status: {invoice.status || "Draft"}
              </div>

              {printableCustomFields.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1 print:mt-1 print:pt-1">
                  {printableCustomFields.map((cf: any) => (
                    <div key={cf.name} className="text-xs print:text-[10px]">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1.5">
                        {cf.name}:
                      </span>
                      <span className="font-bold text-slate-700">
                        {typeof cf.value === "boolean" ? (cf.value ? "Yes" : "No") : String(cf.value)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <table className="w-full mb-10 text-left print:mb-2">
            <thead>
              <tr className="border-b-2 border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <th className="py-3 text-left print:py-1">Description</th>
                {settings.showQuantity && <th className="py-3 text-right w-16 print:py-1">Qty</th>}
                {settings.showRate && <th className="py-3 text-right w-28 pr-4 print:py-1 print:pr-2">Rate</th>}
                <th className="py-3 text-right w-28 print:py-1">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {invoiceItems.map((item: any, idx: number) => (
                <tr key={item.id || idx} className="avoid-page-break">
                  <td className="py-3.5 print:py-1">
                    <p className="text-sm font-bold text-slate-800 print:text-xs">
                      {item.name || item.itemName}
                    </p>
                    {settings.showItemDescription && item.description && (
                      <p className="text-xs text-slate-400 mt-0.5 print:text-[10px]">{item.description}</p>
                    )}
                  </td>
                  {settings.showQuantity && (
                    <td className="py-3.5 text-right text-sm text-slate-600 font-mono print:py-1 print:text-xs">
                      {item.quantity}
                    </td>
                  )}
                  {settings.showRate && (
                    <td className="py-3.5 text-right text-sm text-slate-600 pr-4 font-mono print:py-1 print:pr-2 print:text-xs">
                      {formatCurrency(item.rate)}
                    </td>
                  )}
                  <td className="py-3.5 text-right text-sm font-bold text-slate-800 font-mono print:py-1 print:text-xs">
                    {formatCurrency(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end print:mt-1">
            <div className="w-64 space-y-2 text-xs print:w-72 print:space-y-1 print:text-[11px]">
              {settings.showSubtotal && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Subtotal</span>
                  <span className="text-slate-700 font-bold font-mono">{formatCurrency(subtotal)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">
                    Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}
                  </span>
                  <span className="text-emerald-600 font-bold font-mono">- {formatCurrency(discount)}</span>
                </div>
              )}
              {shippingCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Shipping</span>
                  <span className="text-slate-700 font-bold font-mono">{formatCurrency(shippingCharges)}</span>
                </div>
              )}
              {packagingCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Packaging</span>
                  <span className="text-slate-700 font-bold font-mono">{formatCurrency(packagingCharges)}</span>
                </div>
              )}
              {otherCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Other Charges</span>
                  <span className="text-slate-700 font-bold font-mono">{formatCurrency(otherCharges)}</span>
                </div>
              )}
              {(discount > 0 || (summary.taxOnCharges && (shippingCharges > 0 || packagingCharges > 0 || otherCharges > 0))) && tax > 0 && (
                <div className="flex justify-between text-slate-400">
                  <span className="font-semibold uppercase tracking-wider text-[10px]">Taxable Value</span>
                  <span className="font-mono text-slate-600 font-semibold">{formatCurrency(summary.taxableValue)}</span>
                </div>
              )}
              {settings.showTax && tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">
                    GST {taxPercent > 0 ? `(${taxPercent}%)` : ""}
                  </span>
                  <span className="text-slate-700 font-bold font-mono">{formatCurrency(tax)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">
                    {Math.abs(roundOff) < 5 ? "Round Off" : "Adjustment"}
                  </span>
                  <span className="text-slate-700 font-bold font-mono">
                    {roundOff > 0 ? "+" : ""}{formatAmount(roundOff, true)}
                  </span>
                </div>
              )}
              {unlistedAdjustment !== 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase tracking-wider">Adjustment</span>
                  <span className="text-slate-700 font-bold font-mono">
                    {unlistedAdjustment > 0 ? "+" : ""}{formatAmount(unlistedAdjustment, true)}
                  </span>
                </div>
              )}
              <div className="h-px bg-slate-100 my-1.5 print:my-0.5" />
              <div className="flex justify-between items-center text-sm pt-1 print:pt-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Amount</span>
                <span className="text-xl font-black text-slate-900 font-mono print:text-base">{formatAmount(total)}</span>
              </div>
            </div>
          </div>

          {(customerNotes || termsConditionsText) && (
            <div className="mt-8 pt-4 border-t border-slate-100 space-y-3 print:mt-2 print:pt-1 print:space-y-1">
              {customerNotes && (
                <div>
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                    Notes
                  </h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">
                    {customerNotes}
                  </p>
                </div>
              )}
              {termsConditionsText && (
                <div>
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                    Terms &amp; Conditions
                  </h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">
                    {termsConditionsText}
                  </p>
                </div>
              )}
            </div>
          )}

          {settings.showFooter && (
            <div className="mt-16 pt-6 border-t border-slate-100 text-center print:mt-2 print:pt-1">
              <p className="text-[10px] text-slate-400 font-medium italic">
                Thank you for your business. Please make payment by the due date.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. Modern Template */}
      {templateId === "modern" && (
        <div className="bg-white min-h-[600px] shadow-sm rounded-2xl overflow-hidden font-sans border border-slate-100 print:border-none print:shadow-none print:rounded-none print:min-h-0">
          <div className="bg-slate-950 p-8 sm:p-10 text-white flex justify-between items-end print:p-3 print:py-2.5">
            <div>
              {(settings.showLogo || settings.showOrgName) && (
                <div className="bg-white/10 p-3.5 rounded-xl backdrop-blur-md inline-block mb-5 border border-white/15 print:p-1.5 print:mb-1">
                  {documentLogoUrl && settings.showLogo ? (
                    <img src={documentLogoUrl} alt="Logo" className="h-9 filter invert brightness-0 print:h-7" />
                  ) : (
                    <span className="text-lg font-black tracking-tight print:text-sm">{org.name || "Accountiva"}</span>
                  )}
                </div>
              )}
              <h1 className="text-4xl font-black uppercase tracking-tight opacity-20 mb-1 leading-none print:text-2xl print:mb-0.5">
                {docTitle}
              </h1>
              <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest opacity-60 print:gap-2 print:text-[9px]">
                {settings.showInvoiceNumber && <span>#{docNumber}</span>}
                {settings.showDate && invoice.date && <span>Issued: {formatDate(invoice.date)}</span>}
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl sm:text-4xl font-black mb-1 font-mono print:text-xl print:mb-0">{formatCurrency(total)}</div>
              <div className="text-[10px] font-bold uppercase tracking-[0.25em] opacity-40 print:text-[9px]">
                {isEstimate ? "Estimated Total" : "Total Due"}
              </div>
            </div>
          </div>

          <div className="p-8 sm:p-10 grid grid-cols-1 sm:grid-cols-3 gap-8 print:p-3 print:py-2 print:gap-3">
            <div className="sm:col-span-2">
              <div className="bg-slate-50 p-6 rounded-2xl h-full border border-slate-100 print:p-2.5 print:rounded-lg">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 print:mb-1">Recipient</h3>
                <p className="text-base font-bold text-slate-900 print:text-xs">{customerName}</p>
                {settings.showClientCompany && customerCompany && (
                  <p className="text-xs text-slate-600 mt-0.5 print:text-[10px]">{customerCompany}</p>
                )}
                {settings.showClientAddress && customerAddress && (
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed whitespace-pre-line print:text-[10px] print:mt-0.5">{customerAddress}</p>
                )}
                {(customerPhone || customerEmail || customerWebsite || customerGstin) && (
                  <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 print:text-[9px]">
                    {customerPhone && <p>Phone: {customerPhone}</p>}
                    {customerEmail && <p>Email: {customerEmail}</p>}
                    {customerWebsite && <p>Web: {customerWebsite}</p>}
                    {customerGstin && <p className="font-mono font-semibold text-slate-600">GSTIN: {customerGstin}</p>}
                  </div>
                )}
                {settings.showClientAddress && customerShippingAddress && (
                  <div className="mt-3 pt-2 border-t border-slate-100 print:mt-1 print:pt-1">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Ship To</h4>
                    <p className="text-xs text-slate-500 whitespace-pre-line leading-relaxed print:text-[10px]">{customerShippingAddress}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between py-1 space-y-3 print:space-y-1 print:py-0">
              {settings.showDueDate && docEndDate && (
                <div>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 print:mb-0.5">{docEndDateLabel}</h3>
                  <p className="text-xs font-bold text-slate-900 print:text-[11px]">{formatDate(docEndDate)}</p>
                </div>
              )}
              {settings.showOrgAddress && org.address && (
                <div className="pt-3 border-t border-slate-100 print:pt-1">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 print:mb-0.5">Company</h3>
                  <p className="text-xs font-bold text-slate-700 print:text-[11px]">{org.name}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug print:text-[9px]">{org.address}</p>
                </div>
              )}
            </div>
          </div>

          <div className="px-8 sm:px-10 mb-8 print:px-3 print:mb-2">
            <div className="border border-slate-100 rounded-2xl overflow-hidden print:rounded-lg">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <th className="py-3.5 px-5 print:py-1 print:px-2">Item Description</th>
                    {settings.showQuantity && <th className="py-3.5 px-4 text-center print:py-1 print:px-2">Qty</th>}
                    {settings.showRate && <th className="py-3.5 px-4 text-right print:py-1 print:px-2">Price</th>}
                    <th className="py-3.5 px-5 text-right print:py-1 print:px-2">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoiceItems.map((item: any, idx: number) => (
                    <tr key={item.id || idx} className="text-xs hover:bg-slate-50/50 transition-colors avoid-page-break print:text-[11px]">
                      <td className="py-4 px-5 print:py-1 print:px-2">
                        <p className="font-bold text-slate-800 print:text-xs">{item.name || item.itemName}</p>
                        {settings.showItemDescription && item.description && (
                          <p className="text-[10px] text-slate-400 mt-0.5 print:text-[9px]">{item.description}</p>
                        )}
                      </td>
                      {settings.showQuantity && (
                        <td className="py-4 px-4 text-center text-slate-600 font-medium font-mono print:py-1 print:px-2">{item.quantity}</td>
                      )}
                      {settings.showRate && (
                        <td className="py-4 px-4 text-right text-slate-600 font-mono print:py-1 print:px-2">{formatCurrency(item.rate)}</td>
                      )}
                      <td className="py-4 px-5 text-right font-bold text-slate-900 font-mono print:py-1 print:px-2">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-8 sm:p-10 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 border-t border-slate-100 print:p-3 print:py-2 print:gap-2">
            {settings.showFooter && (
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic max-w-xs print:text-[9px]">
                Please remit payment within the specified timeframe.
              </div>
            )}
            <div className="w-full sm:w-64 space-y-1.5 text-xs ml-auto print:w-72 print:space-y-1 print:text-[11px]">
              {settings.showSubtotal && (
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-mono font-bold text-slate-800">{formatCurrency(subtotal)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}</span>
                  <span className="font-mono">- {formatCurrency(discount)}</span>
                </div>
              )}
              {shippingCharges > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Shipping</span>
                  <span className="font-mono font-bold text-slate-800">{formatCurrency(shippingCharges)}</span>
                </div>
              )}
              {packagingCharges > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Packaging</span>
                  <span className="font-mono font-bold text-slate-800">{formatCurrency(packagingCharges)}</span>
                </div>
              )}
              {otherCharges > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Other Charges</span>
                  <span className="font-mono font-bold text-slate-800">{formatCurrency(otherCharges)}</span>
                </div>
              )}
              {settings.showTax && tax > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>GST {taxPercent > 0 ? `(${taxPercent}%)` : ""}</span>
                  <span className="font-mono font-bold text-slate-800">{formatCurrency(tax)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>{Math.abs(roundOff) < 5 ? "Round Off" : "Adjustment"}</span>
                  <span className="font-mono font-bold text-slate-800">
                    {roundOff > 0 ? "+" : ""}{formatAmount(roundOff, true)}
                  </span>
                </div>
              )}
              {unlistedAdjustment !== 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Adjustment</span>
                  <span className="font-mono font-bold text-slate-800">
                    {unlistedAdjustment > 0 ? "+" : ""}{formatAmount(unlistedAdjustment, true)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline print:pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Grand Total</span>
                <span className="text-2xl font-black text-slate-900 font-mono print:text-base">{formatAmount(total)}</span>
              </div>
              {customerNotes && (
                <div className="pt-3 border-t border-slate-200 mt-3 print:pt-1 print:mt-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Notes</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">{customerNotes}</p>
                </div>
              )}
              {termsConditionsText && (
                <div className="pt-3 border-t border-slate-200 mt-3 print:pt-1 print:mt-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Terms &amp; Conditions</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">{termsConditionsText}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Minimal Template */}
      {templateId === "minimal" && (
        <div className="p-10 bg-white text-gray-900 font-mono text-xs max-w-2xl mx-auto shadow-xs border border-gray-100 print:border-none print:shadow-none print:rounded-none print:max-w-none print:p-3 print:py-2">
          <div className="border-b border-gray-100 pb-6 mb-6 flex justify-between items-start print:pb-2 print:mb-2">
            <div>
              {settings.showOrgName && <h1 className="text-base font-bold print:text-sm">{org.name || "Accountiva"}</h1>}
              {settings.showOrgAddress && org.address && (
                <p className="mt-1 opacity-60 text-[11px] max-w-[200px] leading-relaxed print:text-[10px] print:mt-0">{org.address}</p>
              )}
            </div>
            <div className="text-right">
              {settings.showInvoiceNumber && <p className="font-bold print:text-[11px]">{docTitle.toUpperCase()} #{docNumber}</p>}
              {settings.showDate && invoice.date && <p className="mt-1 opacity-60 print:text-[10px] print:mt-0">{formatDate(invoice.date)}</p>}
            </div>
          </div>

          <div className="mb-8 flex justify-between items-start gap-6 print:mb-2">
            <div>
              <p className="text-[10px] font-bold uppercase mb-1 opacity-40 print:mb-0">Client</p>
              <p className="font-bold print:text-xs">{customerName}</p>
              {settings.showClientCompany && customerCompany && (
                <p className="opacity-70 text-[11px]">{customerCompany}</p>
              )}
              {settings.showClientAddress && customerAddress && (
                <p className="mt-1 opacity-60 text-[11px] leading-relaxed whitespace-pre-line print:text-[10px] print:mt-0">{customerAddress}</p>
              )}
              {(customerPhone || customerEmail || customerWebsite || customerGstin) && (
                <div className="mt-1 space-y-0.5 text-[10px] opacity-60 print:text-[9px]">
                  {customerPhone && <p>Phone: {customerPhone}</p>}
                  {customerEmail && <p>Email: {customerEmail}</p>}
                  {customerWebsite && <p>Web: {customerWebsite}</p>}
                  {customerGstin && <p>GSTIN: {customerGstin}</p>}
                </div>
              )}
            </div>
            {settings.showClientAddress && customerShippingAddress && (
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase mb-1 opacity-40 print:mb-0">Ship To</p>
                <p className="opacity-60 text-[11px] leading-relaxed whitespace-pre-line print:text-[10px]">{customerShippingAddress}</p>
              </div>
            )}
          </div>

          <div className="space-y-3 mb-8 print:space-y-1 print:mb-2">
            <div className="border-b border-gray-100 pb-2 text-[10px] font-bold uppercase opacity-40 flex justify-between print:pb-1">
              <span>Description</span>
              <div className="flex gap-8 print:gap-4">
                {settings.showQuantity && <span className="w-12 text-right">Qty</span>}
                <span className="w-20 text-right">Total</span>
              </div>
            </div>
            {invoiceItems.map((item: any, idx: number) => (
              <div key={item.id || idx} className="flex justify-between items-start text-[11px] avoid-page-break print:py-0.5">
                <div className="flex-1 pr-6 print:pr-2">
                  <p className="font-bold">{item.name || item.itemName}</p>
                  {settings.showItemDescription && item.description && (
                    <p className="mt-0.5 opacity-50 text-[10px] leading-relaxed print:text-[9px]">{item.description}</p>
                  )}
                </div>
                <div className="flex gap-8 print:gap-4">
                  {settings.showQuantity && <span className="w-12 text-right opacity-60">{item.quantity}</span>}
                  <span className="w-20 text-right font-bold">{formatCurrency(item.amount)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 pt-6 flex justify-end print:pt-2">
            <div className="w-56 space-y-1.5 text-[11px] print:w-72 print:space-y-1">
              {settings.showSubtotal && (
                <div className="flex justify-between opacity-60">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}</span>
                  <span>- {formatCurrency(discount)}</span>
                </div>
              )}
              {shippingCharges > 0 && (
                <div className="flex justify-between opacity-60">
                  <span>Shipping</span>
                  <span>{formatCurrency(shippingCharges)}</span>
                </div>
              )}
              {packagingCharges > 0 && (
                <div className="flex justify-between opacity-60">
                  <span>Packaging</span>
                  <span>{formatCurrency(packagingCharges)}</span>
                </div>
              )}
              {otherCharges > 0 && (
                <div className="flex justify-between opacity-60">
                  <span>Other Charges</span>
                  <span>{formatCurrency(otherCharges)}</span>
                </div>
              )}
              {settings.showTax && tax > 0 && (
                <div className="flex justify-between opacity-60">
                  <span>Tax {taxPercent > 0 ? `(${taxPercent}%)` : ""}</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between opacity-60">
                  <span>{Math.abs(roundOff) < 5 ? "Round Off" : "Adjustment"}</span>
                  <span>{roundOff > 0 ? "+" : ""}{formatAmount(roundOff, true)}</span>
                </div>
              )}
              {unlistedAdjustment !== 0 && (
                <div className="flex justify-between opacity-60">
                  <span>Adjustment</span>
                  <span>{unlistedAdjustment > 0 ? "+" : ""}{formatAmount(unlistedAdjustment, true)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-gray-100 print:pt-1">
                <span>Total</span>
                <span>{formatAmount(total)}</span>
              </div>
            </div>
          </div>
          {(customerNotes || termsConditionsText) && (
            <div className="mt-6 pt-4 border-t border-gray-100 text-[11px] space-y-2 print:mt-2 print:pt-1 print:text-[10px]">
              {customerNotes && (
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-40 mb-1">Notes</p>
                  <p className="opacity-70 whitespace-pre-line">{customerNotes}</p>
                </div>
              )}
              {termsConditionsText && (
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-40 mb-1">Terms &amp; Conditions</p>
                  <p className="opacity-70 whitespace-pre-line">{termsConditionsText}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Premium Template */}
      {templateId === "premium" && (
        <div className="bg-slate-50 p-1 rounded-xl shadow-md overflow-hidden border border-slate-200 print:border-none print:shadow-none print:p-0 print:bg-white print:rounded-none">
          <div className="bg-white border-[10px] border-slate-900 p-8 sm:p-10 min-h-[650px] flex flex-col font-serif print:min-h-0 print:border-[2px] print:p-3 print:py-2">
            <div className="flex justify-between items-start mb-12 print:mb-2">
              <div>
                {documentLogoUrl && settings.showLogo ? (
                  <img src={documentLogoUrl} alt="Logo" className="h-14 mb-4 object-contain print:h-8 print:mb-1" />
                ) : (
                  settings.showOrgName && (
                    <h1 className="text-2xl font-black italic tracking-tight text-slate-900 mb-2 print:text-lg print:mb-0.5">
                      {org.name || "Accountiva"}
                    </h1>
                  )
                )}
                {settings.showOrgAddress && org.address && (
                  <div className="text-xs italic text-slate-500 max-w-xs leading-relaxed print:text-[10px]">{org.address}</div>
                )}
              </div>
              <div className="text-right">
                <h2 className="text-5xl font-black text-slate-100 uppercase mb-2 leading-none select-none print:text-2xl print:mb-0">
                  {docTitle}
                </h2>
                <div className="space-y-0.5 text-xs text-slate-600 font-sans print:text-[10px]">
                  {settings.showInvoiceNumber && (
                    <p className="font-bold text-slate-900 font-mono">Ref: {docNumber}</p>
                  )}
                  {settings.showDate && invoice.date && <p>Date: {formatDate(invoice.date)}</p>}
                  {settings.showDueDate && docEndDate && <p>{docEndDateShortLabel}: {formatDate(docEndDate)}</p>}
                </div>
              </div>
            </div>

            <div className="mb-10 border-l-4 border-slate-900 pl-6 print:mb-2 print:pl-3 flex flex-col sm:flex-row sm:justify-between gap-4">
              <div>
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] mb-2 font-sans print:mb-0.5">
                  Prepared For
                </h3>
                <p className="text-xl font-bold text-slate-900 print:text-xs">{customerName}</p>
                {settings.showClientCompany && customerCompany && (
                  <p className="text-xs text-slate-600 mt-1 font-sans print:text-[10px] print:mt-0">{customerCompany}</p>
                )}
                {settings.showClientAddress && customerAddress && (
                  <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed whitespace-pre-line font-sans print:text-[10px] print:mt-0">
                    {customerAddress}
                  </p>
                )}
                {(customerPhone || customerEmail || customerWebsite || customerGstin) && (
                  <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 font-sans print:text-[9px]">
                    {customerPhone && <p>Phone: {customerPhone}</p>}
                    {customerEmail && <p>Email: {customerEmail}</p>}
                    {customerWebsite && <p>Web: {customerWebsite}</p>}
                    {customerGstin && <p className="font-mono font-semibold text-slate-700">GSTIN: {customerGstin}</p>}
                  </div>
                )}
              </div>
              {settings.showClientAddress && customerShippingAddress && (
                <div className="sm:text-right font-sans">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Ship To</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed whitespace-pre-line print:text-[10px]">
                    {customerShippingAddress}
                  </p>
                </div>
              )}
            </div>

            <div className="flex-1 mb-8 print:mb-2">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-900/15 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] font-sans">
                    <th className="py-3 print:py-1">Description</th>
                    {settings.showQuantity && <th className="py-3 text-right w-16 print:py-1">Qty</th>}
                    {settings.showRate && <th className="py-3 text-right w-28 pl-4 print:py-1">Price</th>}
                    <th className="py-3 text-right w-28 pl-4 print:py-1">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoiceItems.map((item: any, idx: number) => (
                    <tr key={item.id || idx} className="avoid-page-break">
                      <td className="py-4 pr-4 print:py-1">
                        <p className="text-base font-bold text-slate-800 print:text-xs">{item.name || item.itemName}</p>
                        {settings.showItemDescription && item.description && (
                          <p className="text-xs italic text-slate-400 mt-0.5 print:text-[9px]">{item.description}</p>
                        )}
                      </td>
                      {settings.showQuantity && (
                        <td className="py-4 text-right text-xs text-slate-600 font-sans font-mono print:py-1 print:text-[10px]">
                          {item.quantity}
                        </td>
                      )}
                      {settings.showRate && (
                        <td className="py-4 text-right text-xs text-slate-600 font-sans font-mono pl-4 print:py-1 print:text-[10px]">
                          {formatAmount(item.rate)}
                        </td>
                      )}
                      <td className="py-4 text-right text-base font-bold text-slate-900 font-sans font-mono pl-4 print:py-1 print:text-xs">
                        {formatAmount(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex justify-between items-end border-t-2 border-slate-900 pt-6 print:mt-2 print:pt-1">
              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.4em] font-sans hidden sm:block">
                Accountiva Premium
              </div>
              <div className="w-full sm:w-64 space-y-2 text-xs font-sans print:w-72 print:space-y-1 print:text-[11px]">
                {settings.showSubtotal && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatCurrency(subtotal)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium italic">
                    <span>Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}</span>
                    <span className="font-mono">- {formatCurrency(discount)}</span>
                  </div>
                )}
                {shippingCharges > 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Shipping</span>
                    <span className="font-mono">{formatCurrency(shippingCharges)}</span>
                  </div>
                )}
                {packagingCharges > 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Packaging</span>
                    <span className="font-mono">{formatCurrency(packagingCharges)}</span>
                  </div>
                )}
                {otherCharges > 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Other Charges</span>
                    <span className="font-mono">{formatCurrency(otherCharges)}</span>
                  </div>
                )}
                {settings.showTax && tax > 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Tax {taxPercent > 0 ? `(${taxPercent}%)` : ""}</span>
                    <span className="font-mono">{formatCurrency(tax)}</span>
                  </div>
                )}
                {roundOff !== 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>{Math.abs(roundOff) < 5 ? "Round Off" : "Adjustment"}</span>
                    <span className="font-mono">{roundOff > 0 ? "+" : ""}{formatAmount(roundOff, true)}</span>
                  </div>
                )}
                {unlistedAdjustment !== 0 && (
                  <div className="flex justify-between text-slate-500 italic">
                    <span>Adjustment</span>
                    <span className="font-mono">{unlistedAdjustment > 0 ? "+" : ""}{formatAmount(unlistedAdjustment, true)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-slate-100 print:pt-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Grand Total</span>
                  <span className="text-2xl font-black text-slate-900 font-mono print:text-base">{formatAmount(total)}</span>
                </div>
              </div>
            </div>
            {(customerNotes || termsConditionsText) && (
              <div className="mt-6 pt-4 border-t border-slate-200 font-sans space-y-2 print:mt-2 print:pt-1">
                {customerNotes && (
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Notes</h4>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">{customerNotes}</p>
                  </div>
                )}
                {termsConditionsText && (
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Terms &amp; Conditions</h4>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed print:text-[10px]">{termsConditionsText}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Black & White Minimalist Template */}
      {templateId === "bw-minimalist" && (
        <div className="p-8 sm:p-10 bg-white text-black font-sans border border-black print:border-none print:p-3 print:py-2">
          <div className="flex justify-between items-start pb-6 border-b-2 border-black mb-6 print:pb-2 print:mb-2">
            <div>
              {documentLogoUrl && settings.showLogo && (
                <img
                  src={documentLogoUrl}
                  alt="Logo"
                  className="h-10 mb-2 object-contain grayscale contrast-125 print:h-8 print:mb-1"
                />
              )}
              {settings.showOrgName && (
                <h1 className="text-xl font-black uppercase tracking-wider text-black print:text-base">
                  {org.name || "Accountiva"}
                </h1>
              )}
              {settings.showOrgAddress && org.address && (
                <p className="text-[11px] text-neutral-700 whitespace-pre-line max-w-[260px] mt-1 leading-snug print:text-[10px]">
                  {org.address}
                </p>
              )}
              {settings.showGSTIN && org.gstin && (
                <p className="text-[10px] font-mono font-bold text-black mt-1 uppercase">
                  GSTIN: {org.gstin}
                </p>
              )}
            </div>
            <div className="text-right">
              <h2 className="text-3xl font-black uppercase tracking-[0.2em] text-black print:text-xl">
                {docTitle}
              </h2>
              {settings.showInvoiceNumber && (
                <p className="text-sm font-mono font-bold text-black mt-1 print:text-xs">
                  #{docNumber}
                </p>
              )}
              {settings.showDate && invoice.date && (
                <p className="text-[11px] text-neutral-700 mt-0.5">
                  Date: {formatDate(invoice.date)}
                </p>
              )}
              {settings.showDueDate && docEndDate && (
                <p className="text-[11px] text-neutral-700">
                  {docEndDateLabel}: {formatDate(docEndDate)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-black/20 mb-6 print:pb-2 print:mb-2 print:gap-3">
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1">
                Bill To
              </h3>
              <p className="text-sm font-bold text-black print:text-xs">{customerName}</p>
              {settings.showClientCompany && customerCompany && (
                <p className="text-xs text-neutral-800">{customerCompany}</p>
              )}
              {settings.showClientAddress && customerAddress && (
                <p className="text-[11px] text-neutral-700 whitespace-pre-line mt-1 leading-snug print:text-[10px]">
                  {customerAddress}
                </p>
              )}
              {(customerPhone || customerEmail || customerWebsite || customerGstin) && (
                <div className="mt-1.5 space-y-0.5 text-[10px] text-neutral-700">
                  {customerPhone && <p>Phone: {customerPhone}</p>}
                  {customerEmail && <p>Email: {customerEmail}</p>}
                  {customerWebsite && <p>Web: {customerWebsite}</p>}
                  {customerGstin && <p className="font-mono font-bold text-black">GSTIN: {customerGstin}</p>}
                </div>
              )}
            </div>
            {settings.showClientAddress && customerShippingAddress && (
              <div className="sm:text-right">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1">
                  Ship To
                </h3>
                <p className="text-[11px] text-neutral-700 whitespace-pre-line leading-snug print:text-[10px]">
                  {customerShippingAddress}
                </p>
              </div>
            )}
          </div>

          <table className="w-full text-left border-collapse mb-6 print:mb-2">
            <thead>
              <tr className="border-y-2 border-black text-[10px] font-bold uppercase tracking-widest text-black">
                <th className="py-2.5 print:py-1">Item</th>
                {settings.showQuantity && <th className="py-2.5 text-right w-16 print:py-1">Qty</th>}
                {settings.showRate && <th className="py-2.5 text-right w-28 pl-4 print:py-1">Rate</th>}
                <th className="py-2.5 text-right w-28 pl-4 print:py-1">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-300">
              {invoiceItems.map((item: any, idx: number) => (
                <tr key={item.id || idx} className="avoid-page-break">
                  <td className="py-3 pr-4 print:py-1">
                    <p className="text-xs font-bold text-black">{item.name || item.itemName}</p>
                    {settings.showItemDescription && item.description && (
                      <p className="text-[10px] text-neutral-600 mt-0.5">{item.description}</p>
                    )}
                  </td>
                  {settings.showQuantity && (
                    <td className="py-3 text-right text-xs font-mono text-neutral-800 print:py-1">
                      {item.quantity}
                    </td>
                  )}
                  {settings.showRate && (
                    <td className="py-3 text-right text-xs font-mono text-neutral-800 pl-4 print:py-1">
                      {formatAmount(item.rate)}
                    </td>
                  )}
                  <td className="py-3 text-right text-xs font-mono font-bold text-black pl-4 print:py-1">
                    {formatAmount(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end border-t-2 border-black pt-4 print:pt-2">
            <div className="w-full sm:w-64 space-y-1.5 text-xs print:w-72 print:space-y-1 print:text-[11px]">
              {settings.showSubtotal && (
                <div className="flex justify-between text-neutral-700">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatAmount(subtotal)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-neutral-800">
                  <span>Discount{summary.discountType === "percentage" && summary.discountValue ? ` (${summary.discountValue}%)` : ""}</span>
                  <span className="font-mono">- {formatAmount(discount)}</span>
                </div>
              )}
              {shippingCharges > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>Shipping</span>
                  <span className="font-mono">{formatAmount(shippingCharges)}</span>
                </div>
              )}
              {packagingCharges > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>Packaging</span>
                  <span className="font-mono">{formatAmount(packagingCharges)}</span>
                </div>
              )}
              {otherCharges > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>Other Charges</span>
                  <span className="font-mono">{formatAmount(otherCharges)}</span>
                </div>
              )}
              {settings.showTax && tax > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>Tax {taxPercent > 0 ? `(${taxPercent}%)` : ""}</span>
                  <span className="font-mono">{formatAmount(tax)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>{Math.abs(roundOff) < 5 ? "Round Off" : "Adjustment"}</span>
                  <span className="font-mono">{roundOff > 0 ? "+" : ""}{formatAmount(roundOff, true)}</span>
                </div>
              )}
              {unlistedAdjustment !== 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>Adjustment</span>
                  <span className="font-mono">{unlistedAdjustment > 0 ? "+" : ""}{formatAmount(unlistedAdjustment, true)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-black font-bold text-sm print:pt-1">
                <span className="uppercase tracking-wider text-xs">Total</span>
                <span className="font-mono text-lg text-black print:text-base">{formatAmount(total)}</span>
              </div>
            </div>
          </div>

          {(customerNotes || termsConditionsText) && (
            <div className="mt-6 pt-3 border-t border-black/20 space-y-2 print:mt-2 print:pt-1">
              {customerNotes && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1">Notes</h4>
                  <p className="text-[11px] text-neutral-800 whitespace-pre-line">{customerNotes}</p>
                </div>
              )}
              {termsConditionsText && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-1">Terms &amp; Conditions</h4>
                  <p className="text-[11px] text-neutral-800 whitespace-pre-line">{termsConditionsText}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Free Tier Watermark */}
      {shouldShowWatermark && (
        <div className="mt-8 pt-3 text-center text-xs text-slate-400 font-medium select-none flex items-center justify-center gap-1.5 print:hidden">
          <span>Powered by</span>
          <span className="font-bold tracking-tight text-slate-700">Accountiva</span>
        </div>
      )}
    </div>
  );
}

