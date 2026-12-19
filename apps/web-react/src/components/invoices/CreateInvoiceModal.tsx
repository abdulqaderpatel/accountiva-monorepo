import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { CustomFieldRenderer } from "@/components/ui/CustomFieldRenderer";
import { AddCustomerModal } from "@/components/customers/AddCustomerModal";
import { AddItemModal } from "@/components/items/AddItemModal";
import { UpgradePlanModal } from "@/components/ui/UpgradePlanModal";
import { Plus, Trash2, Package, ChevronDown, Mail, Printer } from "lucide-react";
import { SendInvoiceModal } from "./SendInvoiceModal";
import {
  calculateDocumentTotals,
  computeDueDateFromPaymentTerms,
  computePaymentTermsFromDates,
  formatCurrency,
  getCurrencySymbol,
  getNextDocumentNumber,
  isDuplicateDocumentNumberError,
  type InvoicePayload,
} from "@accountiva/shared";
import {
  fetchNextInvoiceNumber,
  useNextInvoiceNumber,
  useCreateInvoice,
  useUpdateInvoice,
  useInvoices,
  useCustomers,
  useItems,
} from "@accountiva/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  getInvoiceEditCalculationState,
  validateInvoiceForm,
  type InvoiceFormErrors,
} from "./invoiceFormValidation";

interface InvoiceItemRow {
  id?: string;
  itemId?: string;
  itemName: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  taxRate?: number;
}

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (invoice?: any) => void;
  onSaveAndPrint?: (invoice: any) => void;
  invoiceToEdit?: any;
  initialCustomerId?: string;
}

const DISCOUNT_TYPE_OPTIONS = [
  { id: "", name: "No Discount" },
  { id: "percentage", name: "Percentage (%)" },
  { id: "fixed", name: "Fixed Amount" },
];

const today = () => new Date().toISOString().split("T")[0];
const defaultDueDate = () =>
  new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

export function CreateInvoiceModal({
  isOpen,
  onClose,
  onSuccess,
  onSaveAndPrint,
  invoiceToEdit,
  initialCustomerId,
}: CreateInvoiceModalProps) {
  const { currentOrganization } = useAuth();
  const currencyCode = currentOrganization?.currency || "INR";
  const currencySymbol = getCurrencySymbol(currencyCode);

  const createInvoiceMutation = useCreateInvoice();
  const updateInvoiceMutation = useUpdateInvoice();
  const { data: apiInvoices } = useInvoices(undefined, {
    enabled: isOpen && !invoiceToEdit,
  });
  const { data: nextInvoiceNumberFromQuery, refetch: refetchNextNumber } =
    useNextInvoiceNumber({
      enabled: isOpen && !invoiceToEdit,
    });
  const { data: apiCustomers } = useCustomers();
  const { data: apiItems } = useItems();

  const calculatedNextNumber = useMemo(() => {
    const list = Array.isArray(apiInvoices)
      ? apiInvoices
      : Array.isArray(apiInvoices?.data)
        ? apiInvoices.data
        : [];
    if (list.length > 0) {
      return getNextDocumentNumber(
        list.map((inv: any) => inv.invoiceNumber || inv.invoice_number),
        "INV-",
      );
    }
    return "INV-0001";
  }, [apiInvoices]);

  const customerList: any[] = useMemo(() => {
    if (Array.isArray(apiCustomers) && apiCustomers.length > 0)
      return apiCustomers;
    if (Array.isArray(apiCustomers?.data) && apiCustomers.data.length > 0)
      return apiCustomers.data;
    return [];
  }, [apiCustomers]);

  const catalogItems: any[] = useMemo(() => {
    if (Array.isArray(apiItems) && apiItems.length > 0) return apiItems;
    if (Array.isArray(apiItems?.data) && apiItems.data.length > 0)
      return apiItems.data;
    return [];
  }, [apiItems]);

  const [isEditing, setIsEditing] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [autoGenerateNumber, setAutoGenerateNumber] = useState(true);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [isNumberLoading, setIsNumberLoading] = useState(false);
  const [numberError, setNumberError] = useState("");
  const [formErrors, setFormErrors] = useState<InvoiceFormErrors>({});
  const numberRequestRef = useRef(0);
  const [manualAmount, setManualAmount] = useState<number | string>(0);
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState(today());
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [items, setItems] = useState<InvoiceItemRow[]>([]);
  const [status, setStatus] = useState<"Draft" | "Outstanding" | "Paid">(
    "Draft",
  );
  const [notes, setNotes] = useState("");
  const [termsConditions, setTermsConditions] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [terms, setTerms] = useState("Net 30");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");

  // Discounts & Taxes
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showTaxesDiscounts, setShowTaxesDiscounts] = useState(false);
  const [discountType, setDiscountType] = useState("");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(18);
  const [shippingCharges, setShippingCharges] = useState<number>(0);
  const [packagingCharges, setPackagingCharges] = useState<number>(0);
  const [taxOnCharges, setTaxOnCharges] = useState<boolean>(true);
  const [autoRoundOff, setAutoRoundOff] = useState<boolean>(true);
  const [roundOff, setRoundOff] = useState<number>(0);
  const [adjustment, setAdjustment] = useState<number>(0);
  const [customFields, setCustomFields] = useState<Record<string, any>>({});

  // Inline Modals
  const [catalogSearch, setCatalogSearch] = useState("");
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isSavingAndSending, setIsSavingAndSending] = useState(false);
  const [invoiceToSend, setInvoiceToSend] = useState<any | null>(null);
  const [isSendInvoiceOpen, setIsSendInvoiceOpen] = useState(false);
  const wasOpenRef = useRef(false);
  const prevInvoiceToEditIdRef = useRef<string | undefined>(undefined);

  const loadNextInvoiceNumber = useCallback(async () => {
    const requestId = ++numberRequestRef.current;
    setIsNumberLoading(true);
    setNumberError("");
    try {
      const res = await refetchNextNumber();
      const nextNumber = res.data || (await fetchNextInvoiceNumber());
      if (numberRequestRef.current === requestId && nextNumber) {
        setInvoiceNumber(nextNumber);
        setFormErrors((current) => ({ ...current, invoiceNumber: undefined }));
      }
      return nextNumber;
    } catch (error: any) {
      if (numberRequestRef.current === requestId) {
        const fallback = calculatedNextNumber || "INV-0001";
        setInvoiceNumber((prev) => prev || fallback);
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
      const isJustOpening = !wasOpenRef.current;
      const currentEditingId = invoiceToEdit?.id;
      const isEditingChanged = currentEditingId !== prevInvoiceToEditIdRef.current;
      wasOpenRef.current = true;
      prevInvoiceToEditIdRef.current = currentEditingId;

      if (!isJustOpening && !isEditingChanged) {
        return;
      }

      setInvoiceToSend(null);
      setIsSendInvoiceOpen(false);
      setIsSavingAndSending(false);
      setFormErrors({});
      if (invoiceToEdit) {
        const hasLineItems =
          Array.isArray(invoiceToEdit.items) && invoiceToEdit.items.length > 0;
        const editCalculationState = getInvoiceEditCalculationState(
          invoiceToEdit,
          hasLineItems,
        );
        numberRequestRef.current += 1;
        setIsNumberLoading(false);
        setNumberError("");
        setIsEditing(true);
        setAutoGenerateNumber(false);
        setInvoiceNumber(invoiceToEdit.invoiceNumber || "");
        setManualAmount(editCalculationState.manualAmount);
        setCustomerId(
          invoiceToEdit.customerId || invoiceToEdit.customers?.id || "",
        );
        setDate(invoiceToEdit.date || invoiceToEdit.issueDate || today());
        setDueDate(invoiceToEdit.dueDate || defaultDueDate());
        setStatus(
          invoiceToEdit.status === "Paid"
            ? "Paid"
            : invoiceToEdit.status === "Draft"
              ? "Draft"
              : "Outstanding",
        );
        setNotes(invoiceToEdit.notes || "");
        setTermsConditions(invoiceToEdit.termsConditions || "");
        setReferenceNumber(invoiceToEdit.referenceNumber || "");
        setTerms(invoiceToEdit.terms || "Net 30");
        setBillingAddress(
          invoiceToEdit.billingAddress ||
            invoiceToEdit.customers?.billingAddress ||
            "",
        );
        setShippingAddress(
          invoiceToEdit.shippingAddress ||
            invoiceToEdit.customers?.shippingAddress ||
            "",
        );
        setDiscountType(invoiceToEdit.discountType || "");
        setDiscountValue(Number(invoiceToEdit.discountValue) || 0);
        setTaxPercent(
          Number(invoiceToEdit.taxPercent ?? invoiceToEdit.tax_percent) || 0,
        );
        setShippingCharges(
          Number(
            invoiceToEdit.shippingCharges ??
              (invoiceToEdit as any).shipping_charges,
          ) || 0,
        );
        setPackagingCharges(
          Number(
            (invoiceToEdit as any).packagingCharges ??
              (invoiceToEdit as any).packaging_charges,
          ) || 0,
        );
        const editTaxOnCharges =
          (invoiceToEdit as any).taxOnCharges ??
          (invoiceToEdit as any).tax_on_charges;
        setTaxOnCharges(
          typeof editTaxOnCharges === "boolean" ? editTaxOnCharges : true,
        );
        setAutoRoundOff(editCalculationState.autoRoundOff);
        setRoundOff(editCalculationState.roundOff);
        setAdjustment(editCalculationState.roundOff);
        setCustomFields(
          invoiceToEdit.customFields || invoiceToEdit.custom_fields || {},
        );

        if (hasLineItems) {
          setItems(
            invoiceToEdit.items.map((it: any) => ({
              id: it.id,
              itemId: it.itemId,
              itemName: it.itemName || it.name || "Item",
              description: it.description || "",
              quantity: Number(it.quantity) || 1,
              rate: Number(it.rate) || Number(it.unitPrice) || 0,
              amount:
                (Number(it.quantity) || 1) *
                (Number(it.rate) || Number(it.unitPrice) || 0),
            })),
          );
        } else {
          setItems([]);
        }
      } else {
        setIsEditing(false);
        setAutoGenerateNumber(true);
        const immediateNumber =
          nextInvoiceNumberFromQuery || calculatedNextNumber || "INV-0001";
        setInvoiceNumber(immediateNumber);
        setNumberError("");
        setManualAmount(0);
        setCustomerId(initialCustomerId || "");
        setDate(today());
        setDueDate(defaultDueDate());
        setItems([]);
        setStatus("Draft");
        setNotes("");
        setTermsConditions("");
        setReferenceNumber("");
        setTerms("Net 30");
        setBillingAddress("");
        setShippingAddress("");
        if (initialCustomerId && customerList.length > 0) {
          const selected = customerList.find((c) => c.id === initialCustomerId);
          if (selected) {
            if (selected.billingAddress || selected.address)
              setBillingAddress(selected.billingAddress || selected.address);
            if (selected.shippingAddress)
              setShippingAddress(selected.shippingAddress);
          }
        }
        setShowAdvanced(false);
        setShowTaxesDiscounts(false);
        setDiscountType("");
        setDiscountValue(0);
        setTaxPercent(18);
        setShippingCharges(0);
        setPackagingCharges(0);
        setTaxOnCharges(true);
        setAutoRoundOff(true);
        setRoundOff(0);
        setAdjustment(0);
        setCustomFields({});
        setCatalogSearch("");
        void loadNextInvoiceNumber();
      }
    } else {
      wasOpenRef.current = false;
      prevInvoiceToEditIdRef.current = undefined;
    }
    return () => {
      numberRequestRef.current += 1;
    };
  }, [
    isOpen,
    invoiceToEdit,
    initialCustomerId,
    customerList,
    loadNextInvoiceNumber,
    nextInvoiceNumberFromQuery,
    calculatedNextNumber,
  ]);

  useEffect(() => {
    if (
      isOpen &&
      !isEditing &&
      autoGenerateNumber &&
      nextInvoiceNumberFromQuery
    ) {
      setInvoiceNumber(nextInvoiceNumberFromQuery);
    }
  }, [isOpen, isEditing, autoGenerateNumber, nextInvoiceNumberFromQuery]);

  // When customer is selected, auto-fill address and due date from payment terms
  const handleCustomerChange = (cId: string) => {
    setCustomerId(cId);
    setFormErrors((current) => ({ ...current, customerId: undefined }));
    const selected = customerList.find((c) => c.id === cId);
    if (selected) {
      if (selected.billingAddress || selected.address) {
        setBillingAddress(selected.billingAddress || selected.address);
      }
      if (selected.shippingAddress) {
        setShippingAddress(selected.shippingAddress);
      }
      if (!isEditing && selected.paymentTerms) {
        setTerms(selected.paymentTerms);
        setDueDate(computeDueDateFromPaymentTerms(date, selected.paymentTerms, 30));
      }
    }
  };

  // Calculations using core accounting engine
  const totals = useMemo(() => {
    return calculateDocumentTotals({
      items,
      manualAmount,
      discountType,
      discountValue,
      taxPercent,
      taxOnCharges,
      shippingCharges,
      packagingCharges,
      roundOff,
      autoRoundOff,
      adjustment,
    });
  }, [
    items,
    manualAmount,
    discountType,
    discountValue,
    taxPercent,
    taxOnCharges,
    shippingCharges,
    packagingCharges,
    roundOff,
    autoRoundOff,
    adjustment,
  ]);

  const {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    total: grandTotal,
  } = totals;

  useEffect(() => {
    if (formErrors.amount && Number.isFinite(grandTotal) && grandTotal > 0) {
      setFormErrors((current) => ({ ...current, amount: undefined }));
    }
  }, [grandTotal, formErrors.amount]);

  // Line Item Helpers
  const addItemToInvoice = (catItem: any) => {
    setFormErrors((current) => ({
      ...current,
      amount: undefined,
      items: undefined,
    }));
    const rate = Number(catItem.sellingPrice) || Number(catItem.unitPrice) || 0;
    const itemTaxRate =
      Number(catItem.salesTaxRate ?? catItem.taxRate ?? catItem.tax_rate) || 0;
    const existingIdx = items.findIndex((it) => it.itemId === catItem.id);
    if (existingIdx >= 0) {
      const updated = [...items];
      updated[existingIdx].quantity += 1;
      updated[existingIdx].amount =
        updated[existingIdx].quantity * updated[existingIdx].rate;
      setItems(updated);
    } else {
      setItems([
        ...items,
        {
          itemId: catItem.id,
          itemName: catItem.name,
          description: catItem.salesDescription || catItem.description || "",
          quantity: 1,
          rate,
          amount: rate,
          taxRate: itemTaxRate,
        },
      ]);
    }
    if ((!taxPercent || taxPercent === 0) && itemTaxRate > 0) {
      setTaxPercent(itemTaxRate);
    }
  };

  const updateItemQuantity = (index: number, newQty: number) => {
    setFormErrors((current) => ({
      ...current,
      amount: undefined,
      items: undefined,
    }));
    const qty = Math.max(1, newQty);
    const updated = [...items];
    updated[index].quantity = qty;
    updated[index].amount = qty * updated[index].rate;
    setItems(updated);
  };

  const updateItemRate = (index: number, newRate: number) => {
    setFormErrors((current) => ({
      ...current,
      amount: undefined,
      items: undefined,
    }));
    const rate = Math.max(0, newRate);
    const updated = [...items];
    updated[index].rate = rate;
    updated[index].amount = updated[index].quantity * rate;
    setItems(updated);
  };

  const updateItemDescription = (index: number, desc: string) => {
    const updated = [...items];
    updated[index].description = desc;
    setItems(updated);
  };

  const removeItem = (index: number) => {
    setFormErrors((current) => ({
      ...current,
      amount: undefined,
      items: undefined,
    }));
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSubmit = async (
    e?: React.FormEvent,
    andSendEmail = false,
    andPrint = false,
  ) => {
    if (e) e.preventDefault();

    let finalInvoiceNumber = invoiceNumber.trim();
    if (!isEditing && autoGenerateNumber && !finalInvoiceNumber) {
      finalInvoiceNumber =
        nextInvoiceNumberFromQuery || calculatedNextNumber || "INV-0001";
      setInvoiceNumber(finalInvoiceNumber);
    }

    const validationErrors = validateInvoiceForm({
      invoiceNumber: finalInvoiceNumber,
      customerId,
      amount: grandTotal,
      date,
      dueDate,
      items,
    });
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      toast.error("Invoice validation failed", {
        description: "Please resolve the highlighted errors in the form.",
      });
      return;
    }

    setFormErrors({});
    if (andSendEmail) {
      setIsSavingAndSending(true);
    }

    if (isEditing && String(invoiceToEdit?.status || "").toLowerCase() === "paid") {
      toast.error("Paid invoices cannot be edited.");
      return;
    }

    const payload: InvoicePayload = {
      customerId,
      invoiceNumber: finalInvoiceNumber,
      amount: grandTotal,
      taxPercent: Number(taxPercent) || 0,
      taxAmount,
      taxOnCharges,
      discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount,
      shippingCharges: Number(shippingCharges) || 0,
      packagingCharges: Number(packagingCharges) || 0,
      roundOff: totals.roundOff,
      adjustment: totals.roundOff,
      date,
      dueDate,
      status,
      notes: notes.trim(),
      termsConditions: termsConditions.trim(),
      referenceNumber: referenceNumber.trim(),
      terms: terms.trim(),
      billingAddress: billingAddress.trim(),
      shippingAddress: shippingAddress.trim(),
      customFields,
      items: items.map((i) => ({
        id: i.id,
        itemId: i.itemId,
        itemName: i.itemName,
        description: i.description,
        quantity: Number(i.quantity),
        rate: Number(i.rate),
        amount: Number(i.amount),
      })),
    };

    try {
      let result;
      if (isEditing && invoiceToEdit?.id) {
        result = await updateInvoiceMutation.mutateAsync({
          id: invoiceToEdit.id,
          payload,
        });
      } else {
        result = await createInvoiceMutation.mutateAsync(payload);
      }

      const selectedCustomer = customerList.find((c: any) => c.id === customerId);
      const savedInvoice = {
        ...result,
        id: result?.id || (isEditing ? invoiceToEdit?.id : undefined),
        invoiceNumber: result?.invoiceNumber || finalInvoiceNumber,
        number: result?.invoiceNumber || finalInvoiceNumber,
        customers: {
          name: selectedCustomer?.name || result?.customerName || "",
          email: selectedCustomer?.email || result?.customerEmail || "",
        },
        customerName: selectedCustomer?.name || result?.customerName || "",
        email: selectedCustomer?.email || result?.customerEmail || selectedCustomer?.email || "",
      };

      if (andPrint) {
        toast.success(isEditing ? "Invoice updated successfully!" : "Invoice created successfully!");
        try {
          onSuccess?.(savedInvoice);
        } catch (onSuccessErr) {
          console.error("onSuccess callback error:", onSuccessErr);
        }
        onClose();
        onSaveAndPrint?.({
          ...savedInvoice,
          ...payload,
          id: savedInvoice.id,
          customers: selectedCustomer || savedInvoice.customers,
        });
      } else if (andSendEmail) {
        toast.success(isEditing ? "Invoice updated successfully!" : "Invoice created successfully!");
        try {
          onSuccess?.(savedInvoice);
        } catch (onSuccessErr) {
          console.error("onSuccess callback error:", onSuccessErr);
        }
        onClose();
        setInvoiceToSend(savedInvoice);
        setIsSendInvoiceOpen(true);
      } else {
        toast.success(
          isEditing ? "Invoice updated successfully!" : "Invoice created successfully!",
          {
            description: `Invoice ${finalInvoiceNumber} has been saved.`,
            action: {
              label: "Send Email",
              onClick: () => {
                setInvoiceToSend(savedInvoice);
                setIsSendInvoiceOpen(true);
              },
            },
          }
        );
        try {
          onSuccess?.(savedInvoice);
        } catch (onSuccessErr) {
          console.error("onSuccess callback error:", onSuccessErr);
        }
        onClose();
      }
    } catch (err: any) {
      console.error("Failed to save invoice error:", err);
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Failed to save invoice";
      if (!isEditing && isDuplicateDocumentNumberError(err)) {
        toast.error(message, {
          description:
            "Your entries were kept and a fresh invoice number is being loaded.",
        });
        if (autoGenerateNumber) {
          await loadNextInvoiceNumber();
        } else {
          setNumberError(message);
        }
        return;
      }
      toast.error(message);
      if (
        !isEditing &&
        (message.toLowerCase().includes("limit") ||
          message.toLowerCase().includes("plan") ||
          message.toLowerCase().includes("upgrade"))
      ) {
        setIsUpgradeModalOpen(true);
      }
    } finally {
      setIsSavingAndSending(false);
    }
  };

  const isSaving =
    isSavingAndSending ||
    createInvoiceMutation.isPending ||
    updateInvoiceMutation.isPending;

  return (
    <>
      <Modal
        open={isOpen}
        onClose={onClose}
        maxWidthClass="max-w-xl"
        bodyClass="p-6 space-y-5 overflow-y-auto custom-scrollbar"
        title={isEditing ? "Edit Invoice" : "New Invoice"}
        description="Fill out invoice details, select items, and calculate taxes."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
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
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => void handleSubmit(undefined, false, true)}
                className="gap-1.5 font-medium cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Save &amp; Print</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={isSavingAndSending}
                disabled={isSaving}
                onClick={() => void handleSubmit(undefined, true, false)}
                className="gap-1.5 font-medium border-primary/30 text-primary hover:bg-primary/5 cursor-pointer"
              >
                <Mail className="size-3.5" />
                <span>Save &amp; Email</span>
              </Button>
              <Button
                type="button"
                size="sm"
                loading={!isSavingAndSending && isSaving}
                disabled={isSaving}
                onClick={(e) => void handleSubmit(e, false, false)}
                className="gap-2 font-bold cursor-pointer"
              >
                <span>Save &amp; Close</span>
              </Button>
            </div>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Top 2-Column Grid: Invoice Number & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="invNumber" className="text-xs font-semibold">
                  Invoice Number <span className="text-destructive">*</span>
                </Label>
                <span className="text-[11px] text-muted-foreground font-normal select-none">
                  Locked (Sequential)
                </span>
              </div>
              <Input
                id="invNumber"
                value={invoiceNumber}
                readOnly
                disabled
                placeholder={
                  !isEditing
                    ? isNumberLoading
                      ? "Loading next number..."
                      : "Auto-generated"
                    : "INV-001"
                }
                className="font-mono text-xs bg-muted/40 cursor-not-allowed"
                error={formErrors.invoiceNumber || numberError}
              />
              {formErrors.invoiceNumber && (
                <p className="text-[11px] font-semibold text-destructive">
                  {formErrors.invoiceNumber}
                </p>
              )}
              {numberError && (
                <div className="flex items-center justify-between gap-3 text-[11px] text-destructive">
                  <span>{numberError}</span>
                  {autoGenerateNumber && !isEditing && (
                    <button
                      type="button"
                      className="font-semibold underline underline-offset-2 cursor-pointer"
                      onClick={() => void loadNextInvoiceNumber()}
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invAmount" className="text-xs font-semibold">
                Total Amount <span className="text-destructive">*</span>
              </Label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-medium text-muted-foreground">
                  {currencySymbol}
                </span>
                <Input
                  id="invAmount"
                  type="number"
                  value={
                    items.length > 0 ? grandTotal.toFixed(2) : manualAmount
                  }
                  onChange={(e) => {
                    setManualAmount(e.target.value);
                    setFormErrors((current) => ({
                      ...current,
                      amount: undefined,
                    }));
                  }}
                  disabled={items.length > 0}
                  placeholder="0.00"
                  className="pl-7 font-mono text-xs"
                  error={formErrors.amount}
                />
              </div>
              {formErrors.amount && (
                <p className="text-[11px] font-semibold text-destructive">
                  {formErrors.amount}
                </p>
              )}
              {items.length > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  Computed dynamically from {items.length} line item(s).
                </p>
              )}
            </div>
          </div>

          {/* Customer Selection */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Customer <span className="text-destructive">*</span>
              </Label>
              <button
                type="button"
                onClick={() => setIsAddCustomerOpen(true)}
                className="text-xs font-medium text-primary flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Plus className="size-3" /> New Customer
              </button>
            </div>
            <Select
              value={customerId}
              onChange={handleCustomerChange}
              placeholder="Select a client..."
              error={formErrors.customerId}
              options={customerList.map((c) => ({
                id: c.id,
                name: `${c.name}${c.company ? ` (${c.company})` : ""}`,
              }))}
            />
            {formErrors.customerId && (
              <p className="text-[11px] font-semibold text-destructive">
                {formErrors.customerId}
              </p>
            )}
          </div>

          {/* Dates 2-Column Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Invoice Date</Label>
              <DatePicker
                value={date}
                error={formErrors.date}
                onChange={(value) => {
                  setDate(value);
                  setFormErrors((current) => ({
                    ...current,
                    date: undefined,
                    dueDate: undefined,
                  }));
                  const derived = computePaymentTermsFromDates(value, dueDate);
                  if (derived) setTerms(derived);
                }}
              />
              {formErrors.date && (
                <p className="text-[11px] font-semibold text-destructive">
                  {formErrors.date}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Due Date</Label>
              <DatePicker
                value={dueDate}
                error={formErrors.dueDate}
                onChange={(value) => {
                  setDueDate(value);
                  setFormErrors((current) => ({
                    ...current,
                    dueDate: undefined,
                  }));
                  const derived = computePaymentTermsFromDates(date, value);
                  if (derived) setTerms(derived);
                }}
              />
              {formErrors.dueDate && (
                <p className="text-[11px] font-semibold text-destructive">
                  {formErrors.dueDate}
                </p>
              )}
            </div>
          </div>

          {/* Selected Items List */}
          {items.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border/60">
              <Label className="text-xs font-semibold">
                Selected Line Items ({items.length})
              </Label>
              <div className="border border-border/80 rounded-xl overflow-hidden divide-y divide-border/60 bg-card">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="font-semibold truncate text-foreground text-xs">
                        {item.itemName}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          Rate {currencySymbol}
                        </span>
                        <Input
                          type="number"
                          value={item.rate}
                          onChange={(e) =>
                            updateItemRate(idx, Number(e.target.value) || 0)
                          }
                          min={0}
                          step="any"
                          className="w-24 h-7 text-xs font-mono"
                        />
                        <span className="text-[11px] text-muted-foreground ml-1">
                          each
                        </span>
                      </div>
                      <Input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updateItemDescription(idx, e.target.value)
                        }
                        placeholder="Description or notes for this line..."
                        className="h-7 text-xs"
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden h-7">
                        <button
                          type="button"
                          onClick={() =>
                            updateItemQuantity(idx, item.quantity - 1)
                          }
                          className="px-2 text-muted-foreground hover:bg-muted text-xs font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItemQuantity(idx, Number(e.target.value) || 1)
                          }
                          min={1}
                          className="w-10 text-center h-full bg-transparent border-none focus:outline-none text-xs font-mono font-medium text-foreground [appearance:textfield] border-x border-border"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateItemQuantity(idx, item.quantity + 1)
                          }
                          className="px-2 text-muted-foreground hover:bg-muted text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <div className="w-20 text-right font-mono font-semibold text-xs text-foreground">
                        {formatCurrency(item.amount, currencyCode)}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Catalog Selector */}
          <div className="space-y-2 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">
                Select from Catalog
              </Label>
              <button
                type="button"
                onClick={() => setIsAddItemOpen(true)}
                className="text-xs font-medium text-primary flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Plus className="size-3" /> New Item
              </button>
            </div>

            {formErrors.items && (
              <p className="text-[11px] font-semibold text-destructive">
                {formErrors.items}
              </p>
            )}

            {catalogItems.length > 0 ? (
              <div className="space-y-2">
                {catalogItems.length > 3 && (
                  <Input
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={`Search all ${catalogItems.length} catalog items...`}
                    className="h-8 text-xs"
                  />
                )}
                <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                  {catalogItems
                    .filter((item) => {
                      const q = catalogSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(item.name || "").toLowerCase().includes(q) ||
                        String(item.sku || "").toLowerCase().includes(q) ||
                        String(item.description || "").toLowerCase().includes(q)
                      );
                    })
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => addItemToInvoice(item)}
                        className="p-2.5 bg-card/60 rounded-xl border border-border/80 flex items-center justify-between hover:bg-muted/50 hover:border-primary/40 transition-all cursor-pointer shadow-2xs group"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                            <Package className="size-4" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-mono">
                              {formatCurrency(
                                Number(item.sellingPrice ?? item.unitPrice ?? 0),
                                currencyCode,
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-xs text-muted-foreground group-hover:text-primary font-medium">
                          <Plus className="size-3.5" />
                          <span>Add</span>
                        </div>
                      </div>
                    ))}
                  {catalogSearch.trim() !== "" &&
                    catalogItems.filter((item) => {
                      const q = catalogSearch.trim().toLowerCase();
                      return (
                        String(item.name || "").toLowerCase().includes(q) ||
                        String(item.sku || "").toLowerCase().includes(q) ||
                        String(item.description || "").toLowerCase().includes(q)
                      );
                    }).length === 0 && (
                      <p className="text-xs text-center text-muted-foreground py-3">
                        No items match "{catalogSearch}"
                      </p>
                    )}
                </div>
              </div>
            ) : (
              <div className="text-center py-5 border-2 border-dashed border-border/60 rounded-xl">
                <Package className="size-7 mx-auto mb-1.5 text-muted-foreground/40" />
                <p className="text-xs font-medium text-muted-foreground">
                  No catalog items found
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddItemOpen(true)}
                  className="text-xs font-medium text-primary mt-1 hover:underline cursor-pointer"
                >
                  Create your first product or service
                </button>
              </div>
            )}
          </div>

          {/* Section 1: Additional Information Collapsible */}
          <div className="border border-border/80 rounded-xl overflow-hidden bg-card/60 shadow-2xs">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors text-xs font-semibold text-foreground cursor-pointer"
            >
              <span>Additional Information (Addresses, PO, Terms)</span>
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-200 text-muted-foreground",
                  showAdvanced && "rotate-180",
                )}
              />
            </button>
            {showAdvanced && (
              <div className="p-4 space-y-4 border-t border-border/80 bg-background/50 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Reference Number / PO
                    </Label>
                    <Input
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="PO-2026-001"
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Payment Terms</Label>
                    <Input
                      value={terms}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTerms(val);
                        if (/^(due on receipt|due_on_receipt|immediate|net\s*\d+)$/i.test(val.trim())) {
                          setDueDate(computeDueDateFromPaymentTerms(date, val, 30));
                        }
                      }}
                      placeholder="Net 30"
                      className="text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Billing Address
                    </Label>
                    <Textarea
                      rows={2}
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      placeholder="Street, City, State, PIN"
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Shipping Address
                    </Label>
                    <Textarea
                      rows={2}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Street, City, State, PIN"
                      className="text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Customer Notes
                    </Label>
                    <Textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Notes visible on the invoice PDF..."
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Terms & Conditions
                    </Label>
                    <Textarea
                      rows={2}
                      value={termsConditions}
                      onChange={(e) => setTermsConditions(e.target.value)}
                      placeholder="Standard legal or bank wire terms..."
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Discounts, Taxes & Charges Collapsible */}
          <div className="border border-border/80 rounded-xl overflow-hidden bg-card/60 shadow-2xs">
            <button
              type="button"
              onClick={() => setShowTaxesDiscounts(!showTaxesDiscounts)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors text-xs font-semibold text-foreground cursor-pointer"
            >
              <span>Discounts, Taxes & Adjustments</span>
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-200 text-muted-foreground",
                  showTaxesDiscounts && "rotate-180",
                )}
              />
            </button>
            {showTaxesDiscounts && (
              <div className="p-4 space-y-4 border-t border-border/80 bg-background/50 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Discount Type</Label>
                    <Select
                      value={discountType}
                      onChange={setDiscountType}
                      options={DISCOUNT_TYPE_OPTIONS}
                    />
                  </div>
                  {Boolean(discountType) && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">
                        Discount Value (
                        {discountType === "percentage" ? "%" : currencySymbol})
                      </Label>
                      <Input
                        type="number"
                        value={discountValue}
                        onChange={(e) =>
                          setDiscountValue(Number(e.target.value) || 0)
                        }
                        placeholder="0"
                        className="text-xs font-mono"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      GST / Tax Percent (%)
                    </Label>
                    <Input
                      type="number"
                      value={taxPercent}
                      onChange={(e) =>
                        setTaxPercent(Number(e.target.value) || 0)
                      }
                      placeholder="18"
                      className="text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Shipping Charges ({currencySymbol})
                    </Label>
                    <Input
                      type="number"
                      value={shippingCharges}
                      onChange={(e) =>
                        setShippingCharges(Number(e.target.value) || 0)
                      }
                      placeholder="0"
                      className="text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      Packaging Charges ({currencySymbol})
                    </Label>
                    <Input
                      type="number"
                      value={packagingCharges}
                      onChange={(e) =>
                        setPackagingCharges(Number(e.target.value) || 0)
                      }
                      placeholder="0"
                      className="text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">
                        Round Off ({currencySymbol})
                      </Label>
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
                      value={autoRoundOff ? totals.roundOff : roundOff}
                      disabled={autoRoundOff}
                      onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                      placeholder="0.00"
                      className="text-xs font-mono"
                    />
                  </div>
                </div>

                {(shippingCharges > 0 || packagingCharges > 0) && (
                  <div className="flex items-center gap-2 pt-1">
                    <Checkbox
                      id="invoice-tax-on-charges"
                      checked={taxOnCharges}
                      onCheckedChange={(checked) => setTaxOnCharges(Boolean(checked))}
                    />
                    <Label
                      htmlFor="invoice-tax-on-charges"
                      className="text-xs font-medium cursor-pointer text-muted-foreground"
                    >
                      Apply GST/Tax on Shipping &amp; Packing charges
                    </Label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Invoice Live Breakdown Card */}
          <div className="rounded-xl border border-border/80 bg-muted/30 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between font-medium text-muted-foreground">
              <span>Line Items Subtotal</span>
              <span className="font-mono text-foreground font-semibold">
                {formatCurrency(subtotal, currencyCode)}
              </span>
            </div>

            {Boolean(discountType && discountAmount > 0) && (
              <div className="flex items-center justify-between font-medium text-emerald-600 dark:text-emerald-400">
                <span>
                  Discount{" "}
                  {discountType === "percentage"
                    ? `(${discountValue}%)`
                    : "(Fixed)"}
                </span>
                <span className="font-mono font-semibold">
                  -{formatCurrency(discountAmount, currencyCode)}
                </span>
              </div>
            )}

            {Number(shippingCharges) > 0 && (
              <div className="flex items-center justify-between font-medium text-muted-foreground">
                <span>Shipping Charges</span>
                <span className="font-mono text-foreground font-semibold">
                  +{formatCurrency(Number(shippingCharges), currencyCode)}
                </span>
              </div>
            )}

            {Number(packagingCharges) > 0 && (
              <div className="flex items-center justify-between font-medium text-muted-foreground">
                <span>Packaging Charges</span>
                <span className="font-mono text-foreground font-semibold">
                  +{formatCurrency(Number(packagingCharges), currencyCode)}
                </span>
              </div>
            )}

            {(Boolean(discountType && discountAmount > 0) ||
              (totals.taxOnCharges && (Number(shippingCharges) > 0 || Number(packagingCharges) > 0))) && (
              <div className="flex items-center justify-between font-medium text-muted-foreground">
                <span>Taxable Value</span>
                <span className="font-mono text-foreground font-semibold">
                  {formatCurrency(totals.taxableValue, currencyCode)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between font-medium text-muted-foreground">
              <span>GST / Tax ({taxPercent || 0}%)</span>
              <span className="font-mono text-foreground font-semibold">
                {formatCurrency(taxAmount, currencyCode)}
              </span>
            </div>

            {totals.roundOff !== 0 && (
              <div className="flex items-center justify-between font-medium text-muted-foreground">
                <span>Round Off</span>
                <span className="font-mono text-foreground font-semibold">
                  {totals.roundOff > 0 ? "+" : ""}
                  {formatCurrency(totals.roundOff, currencyCode, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-border flex items-center justify-between font-bold text-sm text-foreground">
              <span>Total Invoice Amount</span>
              <span className="font-mono text-primary text-base">
                {formatCurrency(grandTotal, currencyCode)}
              </span>
            </div>
          </div>

          {/* Section 3: Custom Fields */}
          <CustomFieldRenderer
            entity="invoice"
            value={customFields}
            onChange={setCustomFields}
          />

          {/* Status Selection */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Invoice Status</Label>
            <div className="flex p-1 bg-muted/60 border border-border/80 rounded-xl text-xs font-medium gap-1">
              {(["Draft", "Outstanding", "Paid"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                    status === s
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s === "Outstanding" ? "Finalize" : s}
                </button>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Inline Customer Creation Modal */}
      {isAddCustomerOpen && (
        <AddCustomerModal
          isOpen={isAddCustomerOpen}
          onClose={() => setIsAddCustomerOpen(false)}
          onSuccess={(newCust) => {
            if (newCust?.id) {
              setCustomerId(newCust.id);
            }
            setIsAddCustomerOpen(false);
          }}
        />
      )}

      {/* Inline Catalog Item Creation Modal */}
      {isAddItemOpen && (
        <AddItemModal
          isOpen={isAddItemOpen}
          onClose={() => setIsAddItemOpen(false)}
          onSuccess={() => setIsAddItemOpen(false)}
        />
      )}

      {/* Upgrade Plan Modal */}
      <UpgradePlanModal
        open={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        feature="invoice"
      />

      {/* Direct Send Invoice Modal */}
      {invoiceToSend && (
        <SendInvoiceModal
          isOpen={isSendInvoiceOpen}
          invoice={invoiceToSend}
          invoiceId={invoiceToSend.id}
          invoiceNumber={invoiceToSend.invoiceNumber}
          customerEmail={invoiceToSend.email || invoiceToSend.customers?.email}
          customerName={invoiceToSend.customerName || invoiceToSend.customers?.name}
          onClose={() => {
            setIsSendInvoiceOpen(false);
            setInvoiceToSend(null);
          }}
          onSuccess={() => {
            setIsSendInvoiceOpen(false);
            setInvoiceToSend(null);
          }}
        />
      )}
    </>
  );
}

export default CreateInvoiceModal;
