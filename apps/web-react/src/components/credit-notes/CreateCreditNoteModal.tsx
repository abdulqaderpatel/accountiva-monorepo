import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomFieldRenderer } from "@/components/ui/CustomFieldRenderer";
import { Trash2, Plus } from "lucide-react";
import {
  calculateDocumentTotals,
  formatCurrency,
  getCurrencySymbol,
  getDocumentSummaryDetails,
  getNextDocumentNumber,
  isDuplicateDocumentNumberError,
  validateFinancialDocumentDates,
  validateFinancialLineItems,
  type CreditNotePayload,
  type CreditNoteStatus,
} from "@accountiva/shared";
import {
  fetchNextCreditNoteNumber,
  useNextCreditNoteNumber,
  useCreateCreditNote,
  useUpdateCreditNote,
  useCreditNotes,
  useCustomers,
  useInvoices,
  useItems,
} from "@accountiva/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

interface LineItemRow {
  id?: string;
  itemId: string;
  itemName: string;
  description: string;
  quantity: number;
  rate: number;
}

interface CreateCreditNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (creditNote?: any) => void;
  creditNoteToEdit?: any;
}

const DISCOUNT_TYPE_OPTIONS = [
  { id: "", name: "No Discount" },
  { id: "percentage", name: "Percentage (%)" },
  { id: "fixed", name: "Fixed Amount" },
];

const today = () => new Date().toISOString().split("T")[0];
const emptyLineItem = (): LineItemRow => ({
  itemId: "",
  itemName: "",
  description: "",
  quantity: 1,
  rate: 0,
});

export function CreateCreditNoteModal({
  isOpen,
  onClose,
  onSuccess,
  creditNoteToEdit,
}: CreateCreditNoteModalProps) {
  const { currentOrganization } = useAuth();
  const currencyCode = currentOrganization?.currency || "INR";
  const currencySymbol = getCurrencySymbol(currencyCode);

  const createCreditNoteMutation = useCreateCreditNote();
  const updateCreditNoteMutation = useUpdateCreditNote();
  const { data: apiCreditNotes } = useCreditNotes(undefined, { enabled: isOpen && !creditNoteToEdit });
  const { data: nextCreditNoteNumberFromQuery, refetch: refetchNextNumber } = useNextCreditNoteNumber({
    enabled: isOpen && !creditNoteToEdit,
  });
  const { data: apiCustomers } = useCustomers();
  const { data: apiInvoices } = useInvoices({ limit: 500 });
  const { data: apiItems } = useItems();

  const calculatedNextNumber = useMemo(() => {
    const list = Array.isArray(apiCreditNotes)
      ? apiCreditNotes
      : Array.isArray(apiCreditNotes?.data)
      ? apiCreditNotes.data
      : [];
    if (list.length > 0) {
      return getNextDocumentNumber(
        list.map((cn: any) => cn.creditNoteNumber || cn.credit_note_number || cn.number),
        "CN-"
      );
    }
    return "CN-0001";
  }, [apiCreditNotes]);

  const customerList: any[] = useMemo(() => {
    if (Array.isArray(apiCustomers) && apiCustomers.length > 0) return apiCustomers;
    if (Array.isArray(apiCustomers?.data) && apiCustomers.data.length > 0) return apiCustomers.data;
    return [];
  }, [apiCustomers]);

  const rawInvoices: any[] = useMemo(() => {
    if (Array.isArray(apiInvoices) && apiInvoices.length > 0) return apiInvoices;
    if (Array.isArray(apiInvoices?.data) && apiInvoices.data.length > 0) return apiInvoices.data;
    if (Array.isArray(apiInvoices?.invoices) && apiInvoices.invoices.length > 0) return apiInvoices.invoices;
    return [];
  }, [apiInvoices]);

  const catalogItems: any[] = useMemo(() => {
    if (Array.isArray(apiItems) && apiItems.length > 0) return apiItems;
    if (Array.isArray(apiItems?.data) && apiItems.data.length > 0) return apiItems.data;
    return [];
  }, [apiItems]);

  const [isEditing, setIsEditing] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<"Draft" | "Open" | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [creditNoteNumber, setCreditNoteNumber] = useState("");
  const [isNumberLoading, setIsNumberLoading] = useState(false);
  const [numberError, setNumberError] = useState("");
  const numberRequestRef = useRef(0);
  const [date, setDate] = useState(today());
  const [status, setStatus] = useState<CreditNoteStatus>("Draft");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [referenceInvoiceId, setReferenceInvoiceId] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [termsConditions, setTermsConditions] = useState("");
  const [discountType, setDiscountType] = useState("");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [shippingCharges, setShippingCharges] = useState<number>(0);
  const [packagingCharges, setPackagingCharges] = useState<number>(0);
  const [taxOnCharges, setTaxOnCharges] = useState<boolean>(true);
  const [autoRoundOff, setAutoRoundOff] = useState<boolean>(true);
  const [adjustment, setAdjustment] = useState<number>(0);
  const [customFields, setCustomFields] = useState<Record<string, any>>({});

  const [items, setItems] = useState<LineItemRow[]>([emptyLineItem()]);

  const loadNextCreditNoteNumber = useCallback(async () => {
    const requestId = ++numberRequestRef.current;
    setIsNumberLoading(true);
    setNumberError("");
    try {
      const res = await refetchNextNumber();
      const nextNumber = res.data || (await fetchNextCreditNoteNumber());
      if (numberRequestRef.current === requestId && nextNumber) {
        setCreditNoteNumber(nextNumber);
      }
      return nextNumber;
    } catch (error: any) {
      if (numberRequestRef.current === requestId) {
        const fallback = calculatedNextNumber || "CN-0001";
        setCreditNoteNumber((prev) => prev || fallback);
      }
      return null;
    } finally {
      if (numberRequestRef.current === requestId) {
        setIsNumberLoading(false);
      }
    }
  }, [refetchNextNumber, calculatedNextNumber]);

  useEffect(() => {
    if (isOpen) {
      if (creditNoteToEdit) {
        numberRequestRef.current += 1;
        setIsNumberLoading(false);
        setNumberError("");
        setIsEditing(true);
        setCustomerId(creditNoteToEdit.customerId || "");
        setCreditNoteNumber(creditNoteToEdit.creditNoteNumber || creditNoteToEdit.number || "");
        setDate(creditNoteToEdit.date || today());
        setStatus(creditNoteToEdit.status || "Draft");
        setReferenceNumber(creditNoteToEdit.referenceNumber || "");
        setReferenceInvoiceId(creditNoteToEdit.referenceInvoiceId || creditNoteToEdit.invoiceId || "");
        setBillingAddress(creditNoteToEdit.billingAddress || "");
        setShippingAddress(creditNoteToEdit.shippingAddress || "");
        setNotes(creditNoteToEdit.notes || "");
        setTermsConditions(creditNoteToEdit.termsConditions || "");
        setDiscountType(creditNoteToEdit.discountType || "");
        setDiscountValue(Number(creditNoteToEdit.discountValue) || 0);
        setTaxPercent(Number(creditNoteToEdit.taxPercent) || 0);
        setShippingCharges(
          Number(
            creditNoteToEdit.shippingCharges ??
              creditNoteToEdit.shipping_charges,
          ) || 0,
        );
        setPackagingCharges(
          Number(
            creditNoteToEdit.packagingCharges ??
              creditNoteToEdit.packaging_charges,
          ) || 0,
        );
        const editTaxOnCharges =
          creditNoteToEdit.taxOnCharges ?? creditNoteToEdit.tax_on_charges;
        setTaxOnCharges(
          typeof editTaxOnCharges === "boolean" ? editTaxOnCharges : true,
        );
        const editAdj =
          Number(creditNoteToEdit.roundOff ?? creditNoteToEdit.adjustment) || 0;
        setAdjustment(editAdj);
        setAutoRoundOff(editAdj === 0 || Math.abs(editAdj) <= 1);
        setCustomFields(creditNoteToEdit.customFields || creditNoteToEdit.custom_fields || {});

        if (Array.isArray(creditNoteToEdit.items) && creditNoteToEdit.items.length > 0) {
          setItems(
            creditNoteToEdit.items.map((it: any) => ({
              id: it.id,
              itemId: it.itemId || "",
              itemName: it.itemName || "",
              description: it.description || it.itemName || "",
              quantity: Number(it.quantity) || 1,
              rate: Number(it.rate) || 0,
            }))
          );
        } else {
          setItems([emptyLineItem()]);
        }
      } else {
        setIsEditing(false);
        const immediateNumber = nextCreditNoteNumberFromQuery || calculatedNextNumber || "CN-0001";
        setCreditNoteNumber(immediateNumber);
        setNumberError("");
        setCustomerId("");
        setDate(today());
        setStatus("Draft");
        setReferenceNumber("");
        setReferenceInvoiceId("");
        setBillingAddress("");
        setShippingAddress("");
        setNotes("");
        setTermsConditions("");
        setDiscountType("");
        setDiscountValue(0);
        setTaxPercent(0);
        setShippingCharges(0);
        setPackagingCharges(0);
        setTaxOnCharges(true);
        setAutoRoundOff(true);
        setAdjustment(0);
        setCustomFields({});
        setItems([emptyLineItem()]);
        void loadNextCreditNoteNumber();
      }
    }
    return () => {
      numberRequestRef.current += 1;
    };
  }, [
    isOpen,
    creditNoteToEdit,
    loadNextCreditNoteNumber,
    nextCreditNoteNumberFromQuery,
    calculatedNextNumber,
  ]);

  useEffect(() => {
    if (isOpen && !isEditing && nextCreditNoteNumberFromQuery) {
      setCreditNoteNumber(nextCreditNoteNumberFromQuery);
    }
  }, [isOpen, isEditing, nextCreditNoteNumberFromQuery]);

  // Customer Invoices for dropdown
  const customerInvoices = useMemo(() => {
    if (!customerId) return [];
    return rawInvoices
      .filter((inv) => inv.customerId === customerId)
      .map((inv) => ({
        id: inv.id,
        name: `${inv.invoiceNumber || "INV"} (${currencySymbol}${inv.amount})`,
      }));
  }, [customerId, rawInvoices, currencySymbol]);

  const handleCustomerChange = (cId: string) => {
    setCustomerId(cId);
    setReferenceInvoiceId("");
    const selected = customerList.find((c) => c.id === cId);
    if (selected) {
      setBillingAddress(selected.billingAddress || selected.address || "");
    }
  };

  const handleReferenceInvoiceChange = (invId: string) => {
    setReferenceInvoiceId(invId);
    if (!invId) return;
    const inv = rawInvoices.find((candidate) => candidate.id === invId);
    if (!inv) return;

    const invSummary = getDocumentSummaryDetails(inv);
    if (inv.invoiceNumber) {
      setReferenceNumber(inv.invoiceNumber);
    }
    if (inv.billingAddress || inv.billing_address) {
      setBillingAddress(inv.billingAddress || inv.billing_address);
    }
    if (inv.shippingAddress || inv.shipping_address) {
      setShippingAddress(inv.shippingAddress || inv.shipping_address);
    }
    if (inv.termsConditions || inv.terms_conditions) {
      setTermsConditions(inv.termsConditions || inv.terms_conditions);
    }

    setDiscountType(invSummary.discountType || "");
    setDiscountValue(invSummary.discountValue || 0);
    setTaxPercent(invSummary.taxPercent || 0);
    setShippingCharges(invSummary.shippingCharges || 0);
    setPackagingCharges(invSummary.packagingCharges || 0);
    const invTaxOnCharges = inv.taxOnCharges ?? inv.tax_on_charges;
    setTaxOnCharges(
      typeof invTaxOnCharges === "boolean" ? invTaxOnCharges : true,
    );
    setAdjustment(invSummary.roundOff || 0);
    setAutoRoundOff(invSummary.roundOff === 0 || Math.abs(invSummary.roundOff) <= 1);

    if (Array.isArray(inv.items) && inv.items.length > 0) {
      setItems(
        inv.items.map((it: any) => ({
          itemId: it.itemId || it.item_id || "",
          itemName: it.itemName || it.name || "",
          description: it.description || it.itemName || it.name || "",
          quantity: Number(it.quantity) || 1,
          rate: Number(it.rate) || 0,
        })),
      );
    }
  };

  const handleItemSelect = (idx: number, itId: string) => {
    const found = catalogItems.find((i) => i.id === itId);
    const updated = [...items];
    if (found) {
      updated[idx].itemId = found.id;
      updated[idx].itemName = found.name;
      updated[idx].description = found.name;
      updated[idx].rate = Number(found.sellingPrice ?? found.unitPrice ?? 0);
      const itemTax =
        Number(found.salesTaxRate ?? found.taxRate ?? found.tax_rate) || 0;
      if ((!taxPercent || taxPercent === 0) && itemTax > 0) {
        setTaxPercent(itemTax);
      }
    } else {
      updated[idx].itemId = itId;
    }
    setItems(updated);
  };

  const addLineItem = () => {
    setItems([...items, emptyLineItem()]);
  };

  const removeLineItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  // Calculations using shared accounting engine
  const totals = useMemo(() => {
    return calculateDocumentTotals({
      items: items.map((i) => ({
        quantity: Number(i.quantity) || 0,
        rate: Number(i.rate) || 0,
        amount: (Number(i.quantity) || 0) * (Number(i.rate) || 0),
      })),
      discountType,
      discountValue,
      taxPercent,
      taxOnCharges,
      shippingCharges,
      packagingCharges,
      adjustment,
      roundOff: adjustment,
      autoRoundOff,
    });
  }, [
    items,
    discountType,
    discountValue,
    taxPercent,
    taxOnCharges,
    shippingCharges,
    packagingCharges,
    adjustment,
    autoRoundOff,
  ]);

  const {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    roundOff: effectiveRoundOff,
    total: grandTotal,
  } = totals;

  const handleSubmit = async (nextStatus: "Draft" | "Open") => {

    if (!customerId) {
      toast.error("Please select a customer");
      return;
    }

    let finalCreditNoteNumber = creditNoteNumber.trim();
    if (!isEditing && !finalCreditNoteNumber) {
      finalCreditNoteNumber = nextCreditNoteNumberFromQuery || calculatedNextNumber || "CN-0001";
      setCreditNoteNumber(finalCreditNoteNumber);
    }

    if (!finalCreditNoteNumber) {
      toast.error("Credit Note number is required");
      return;
    }

    const payloadItems = items.map((i) => {
      const found = catalogItems.find((it) => it.id === i.itemId);
      const itemName = found?.name || i.itemName || i.description.trim();
      return {
        id: i.id,
        itemId: i.itemId || undefined,
        itemName,
        description: i.description,
        quantity: Number(i.quantity),
        rate: Number(i.rate),
        amount: Number(i.quantity) * Number(i.rate),
      };
    });

    const itemError = validateFinancialLineItems(payloadItems);
    if (itemError) {
      toast.error(itemError);
      return;
    }

    const dateError = validateFinancialDocumentDates(date);
    if (dateError) {
      toast.error(dateError);
      return;
    }

    if (!Number.isFinite(grandTotal) || grandTotal <= 0) {
      toast.error("Credit note total must be greater than zero");
      return;
    }

    const payload: CreditNotePayload = {
      customerId,
      creditNoteNumber: finalCreditNoteNumber,
      date,
      status: nextStatus,
      referenceNumber: referenceNumber.trim(),
      referenceInvoiceId: referenceInvoiceId || undefined,
      billingAddress: billingAddress.trim(),
      shippingAddress: shippingAddress.trim(),
      notes: notes.trim(),
      termsConditions: termsConditions.trim(),
      amount: grandTotal,
      subtotal,
      discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount,
      shippingCharges: Number(shippingCharges) || 0,
      packagingCharges: Number(packagingCharges) || 0,
      taxPercent: Number(taxPercent) || 0,
      taxAmount,
      taxOnCharges,
      roundOff: effectiveRoundOff,
      adjustment: effectiveRoundOff,
      customFields,
      items: payloadItems,
    };

    setSubmittingAction(nextStatus);
    try {
      let result;
      if (isEditing && creditNoteToEdit?.id) {
        result = await updateCreditNoteMutation.mutateAsync({
          id: creditNoteToEdit.id,
          payload,
        });
        toast.success(`Credit Note updated successfully!`);
      } else {
        result = await createCreditNoteMutation.mutateAsync(payload);
        toast.success(`Credit Note created successfully!`);
      }

      setStatus(nextStatus);
      onSuccess?.(result);
      onClose();
    } catch (err: any) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Failed to save credit note";
      if (!isEditing && isDuplicateDocumentNumberError(err)) {
        toast.error(message, {
          description: "Your entries were kept and a fresh credit note number is being loaded.",
        });
        await loadNextCreditNoteNumber();
        return;
      }
      toast.error(message);
    } finally {
      setSubmittingAction(null);
    }
  };

  const isSaving = createCreditNoteMutation.isPending || updateCreditNoteMutation.isPending;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      bodyClass="p-6 max-h-[78vh] overflow-y-auto custom-scrollbar"
      title={isEditing ? "Edit Credit Note" : "New Credit Note"}
      description="Create a customer credit with the same details and calculations used across sales documents."
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSaving}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isSaving && submittingAction === "Draft"}
            disabled={isSaving}
            onClick={() => void handleSubmit("Draft")}
            className="gap-2 font-bold cursor-pointer"
          >
            <span>Save as Draft</span>
          </Button>
          <Button
            type="button"
            size="sm"
            loading={isSaving && submittingAction === "Open"}
            disabled={isSaving}
            onClick={() => void handleSubmit("Open")}
            className="gap-2 font-bold cursor-pointer"
          >
            <span>{isEditing && status === "Open" ? "Update & Keep Open" : "Save & Open"}</span>
          </Button>
        </div>
      }
    >
      <form onSubmit={(event) => event.preventDefault()} className="space-y-6">
        {/* Header Form Fields (grid of 3) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Customer *</Label>
            <Select
              value={customerId}
              onChange={handleCustomerChange}
              placeholder="Select a customer"
              options={customerList.map((c) => ({ id: c.id, name: c.name }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cnNumber" className="text-xs font-semibold">Credit Note # *</Label>
            <Input
              id="cnNumber"
              value={creditNoteNumber}
              onChange={(e) => setCreditNoteNumber(e.target.value)}
              placeholder="e.g. CN-0001"
              className="text-xs font-mono"
              required
            />
            {!isEditing && isNumberLoading && (
              <p className="text-[10px] text-muted-foreground">Loading the next credit note number...</p>
            )}
            {!isEditing && numberError && (
              <div className="flex items-center justify-between gap-2 text-[10px] text-destructive">
                <span>{numberError}</span>
                <button
                  type="button"
                  onClick={() => void loadNextCreditNoteNumber()}
                  className="font-semibold underline underline-offset-2"
                >
                  Retry
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Date *</Label>
            <DatePicker value={date} onChange={setDate} />
          </div>
        </div>

        {/* Reference Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-border/60 pt-5">
          <div className="space-y-1.5">
            <Label htmlFor="cnRefNumber" className="text-xs font-semibold">Reference Number</Label>
            <Input
              id="cnRefNumber"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Optional reference number"
              className="text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Reference Invoice (Optional)</Label>
            <Select
              value={referenceInvoiceId}
              onChange={handleReferenceInvoiceChange}
              placeholder={customerId ? "Link to customer invoice" : "Select a customer first"}
              disabled={!customerId}
              searchable
              searchPlaceholder="Search invoice number..."
              options={customerInvoices}
            />
          </div>
        </div>

        {/* Line Items Table */}
        <div className="border-t border-border/60 pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
            Line Items
          </h3>
          <div className="overflow-x-auto border border-border/80 rounded-xl bg-card">
            <table className="w-full text-left border-collapse min-w-[650px] text-xs">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30 text-[10px] uppercase font-bold tracking-widest text-muted-foreground">
                  <th className="py-2.5 px-4 w-1/3">Item / Service</th>
                  <th className="py-2.5 px-2 w-20 text-center">Qty</th>
                  <th className="py-2.5 px-2 w-32 text-right">Rate ({currencySymbol})</th>
                  <th className="py-2.5 px-4 w-28 text-right">Row Total</th>
                  <th className="py-2.5 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {items.map((item, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="py-3 px-4">
                      <Select
                        value={item.itemId}
                        onChange={(val) => handleItemSelect(idx, val)}
                        placeholder="Select catalog item..."
                        options={catalogItems.map((i) => ({ id: i.id, name: i.name }))}
                      />
                      <Input
                        value={item.description}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].description = e.target.value;
                          setItems(updated);
                        }}
                        placeholder="Description"
                        className="mt-2 text-xs"
                      />
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].quantity = Math.max(1, Number(e.target.value) || 1);
                          setItems(updated);
                        }}
                        className="text-center w-20 mx-auto text-xs font-mono"
                      />
                    </td>
                    <td className="py-3 px-2">
                      <Input
                        type="number"
                        value={item.rate}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].rate = Math.max(0, Number(e.target.value) || 0);
                          setItems(updated);
                        }}
                        className="text-right w-32 ml-auto text-xs font-mono"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-xs text-foreground align-middle">
                      {formatCurrency(item.quantity * item.rate, currencyCode)}
                    </td>
                    <td className="py-3 px-2 text-center align-middle">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeLineItem(idx)}
                        disabled={items.length <= 1}
                        className="text-destructive hover:bg-destructive/10 rounded-lg size-8 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addLineItem}
            className="mt-3 gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <Plus className="size-3.5" /> Add Line
          </Button>
        </div>

        {/* Calculations and Notes 2-Col Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 border-t border-border/60 pt-5">
          {/* Address, Notes, Custom Fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cnBilling" className="text-xs font-semibold">Billing Address</Label>
              <Textarea
                id="cnBilling"
                rows={2}
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                placeholder="Customer billing details"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cnNotes" className="text-xs font-semibold">Notes</Label>
              <Textarea
                id="cnNotes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter notes visible to the customer"
                className="text-xs"
              />
            </div>

            {/* Custom Fields */}
            <CustomFieldRenderer
              entity="credit_note"
              value={customFields}
              onChange={setCustomFields}
            />
          </div>

          {/* Totals Summary Card */}
          <div className="bg-muted/30 p-5 rounded-2xl border border-border/60 space-y-3.5 text-xs">
            <div className="flex justify-between text-muted-foreground font-semibold">
              <span>Subtotal</span>
              <span className="font-mono text-foreground font-bold">{formatCurrency(subtotal, currencyCode)}</span>
            </div>

            {/* Discount */}
            <div className="space-y-1.5">
              <span className="text-muted-foreground font-semibold block">Discount</span>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
                <Select
                  value={discountType}
                  onChange={setDiscountType}
                  options={DISCOUNT_TYPE_OPTIONS}
                  className="w-full"
                />
                <Input
                  type="number"
                  step="any"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                  disabled={!discountType}
                  placeholder="0"
                  className="w-full text-right font-mono text-xs"
                />
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium text-[11px]">
                  <span>Discount Applied</span>
                  <span className="font-mono">-{formatCurrency(discountAmount, currencyCode)}</span>
                </div>
              )}
            </div>

            {/* Shipping Charges */}
            <div className="flex justify-between items-center gap-4">
              <span className="text-muted-foreground font-semibold">Shipping Charges ({currencySymbol})</span>
              <Input
                type="number"
                step="0.01"
                value={shippingCharges}
                onChange={(e) => setShippingCharges(Number(e.target.value) || 0)}
                placeholder="0.00"
                className="w-28 text-right font-mono text-xs"
              />
            </div>

            {/* Packaging Charges */}
            <div className="flex justify-between items-center gap-4">
              <span className="text-muted-foreground font-semibold">Packaging Charges ({currencySymbol})</span>
              <Input
                type="number"
                step="0.01"
                value={packagingCharges}
                onChange={(e) => setPackagingCharges(Number(e.target.value) || 0)}
                placeholder="0.00"
                className="w-28 text-right font-mono text-xs"
              />
            </div>

            {(shippingCharges > 0 || packagingCharges > 0) && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="cn-tax-on-charges"
                  checked={taxOnCharges}
                  onCheckedChange={(checked) => setTaxOnCharges(Boolean(checked))}
                />
                <Label
                  htmlFor="cn-tax-on-charges"
                  className="text-[11px] font-medium cursor-pointer text-muted-foreground"
                >
                  Apply GST/Tax on Shipping &amp; Packing charges
                </Label>
              </div>
            )}

            {(discountAmount > 0 || (totals.taxOnCharges && (shippingCharges > 0 || packagingCharges > 0))) && (
              <div className="flex justify-between text-muted-foreground font-medium">
                <span>Taxable Value</span>
                <span className="font-mono text-foreground font-semibold">{formatCurrency(totals.taxableValue, currencyCode)}</span>
              </div>
            )}

            {/* Tax */}
            <div className="flex justify-between items-center gap-4">
              <span className="text-muted-foreground font-semibold">Tax / GST (%)</span>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="any"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="w-20 text-right font-mono text-xs"
                />
                <span className="font-mono text-foreground font-semibold text-[11px] min-w-[78px] text-right">
                  {formatCurrency(taxAmount, currencyCode)}
                </span>
              </div>
            </div>

            {/* Round Off / Adjustment */}
            <div className="flex justify-between items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-semibold">Round Off ({currencySymbol})</span>
                <button
                  type="button"
                  onClick={() => setAutoRoundOff((prev) => !prev)}
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                    autoRoundOff
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Auto {autoRoundOff ? "ON" : "OFF"}
                </button>
              </div>
              <Input
                type="number"
                step="0.01"
                value={autoRoundOff ? effectiveRoundOff : adjustment}
                disabled={autoRoundOff}
                onChange={(e) => setAdjustment(Number(e.target.value) || 0)}
                placeholder="0.00"
                className="w-28 text-right font-mono text-xs"
              />
            </div>

            {/* Grand Total */}
            <div className="pt-3 border-t border-border/60 flex justify-between items-center text-sm font-bold text-foreground">
              <span>Total Credit Amount</span>
              <span className="font-mono text-primary text-base">
                {formatCurrency(grandTotal, currencyCode)}
              </span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default CreateCreditNoteModal;
