import React, {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import {
  X,
  Trash,
  Plus,
  Check,
  Search,
  Users,
  Package,
  Wrench,
  ChevronDown,
  CircleAlert,
  Calendar,
  Percent,
  Mail,
} from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import {
  calculateDocumentTotals,
  computeDueDateFromPaymentTerms,
  computePaymentTermsFromDates,
  formatCurrency,
  isDuplicateDocumentNumberError,
  type InvoiceStatus,
} from "@accountiva/shared";
import {
  fetchNextInvoiceNumber,
  useCreateInvoice,
  useUpdateInvoice,
  useCustomers,
  useItems,
} from "@accountiva/api";
import { ScreenType } from "../components/BottomNav";
import { fonts } from "../theme/typography";
import { AddCustomerModal } from "../components/AddCustomerModal";
import { SendInvoiceModal } from "../components/SendInvoiceModal";
import { useKeyboard } from "../hooks/useKeyboard";
import { CustomFieldRenderer } from "../components/ui/CustomFieldRenderer";
import { buildMobileInvoicePayload } from "../documents/payloads";

export interface LineItem {
  id: string;
  itemId?: string;
  name: string;
  description?: string;
  quantity: number;
  rate: number;
}

interface CreateInvoiceScreenProps {
  onNavigate: (screen: ScreenType) => void;
  initialInvoice?: any;
  onDone?: () => void;
}

const formatDateToISO = (d: Date): string => {
  return d.toISOString().split("T")[0];
};

export function CreateInvoiceScreen({
  onNavigate,
  initialInvoice,
  onDone,
}: CreateInvoiceScreenProps) {
  const { colors } = useTheme();
  const { currentOrg } = useAuth();
  const { keyboardHeight, isKeyboardVisible } = useKeyboard();
  const currency = currentOrg?.currency || "INR";

  const createInvoiceMutation = useCreateInvoice();
  const updateInvoiceMutation = useUpdateInvoice();

  const { data: apiCustomers, refetch: refetchCustomers } = useCustomers();
  const { data: apiItems } = useItems();

  const rawCustomers: any[] = useMemo(() => {
    if (Array.isArray(apiCustomers)) return apiCustomers;
    if (Array.isArray(apiCustomers?.data)) return apiCustomers.data;
    return [];
  }, [apiCustomers]);

  const rawItems: any[] = useMemo(() => {
    if (Array.isArray(apiItems)) return apiItems;
    if (Array.isArray(apiItems?.data)) return apiItems.data;
    return [];
  }, [apiItems]);

  // Form State
  const [customer, setCustomer] = useState(
    initialInvoice?.customer ||
      initialInvoice?.customerName ||
      initialInvoice?.customers?.name ||
      "",
  );
  const [customerId, setCustomerId] = useState(
    initialInvoice?.customerId || initialInvoice?.customer_id || "",
  );
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [createCustomerModalOpen, setCreateCustomerModalOpen] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [isSavingAndSending, setIsSavingAndSending] = useState(false);
  const [savedInvoiceToSend, setSavedInvoiceToSend] = useState<any | null>(null);
  const [isSendInvoiceModalVisible, setIsSendInvoiceModalVisible] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState(
    initialInvoice?.number || initialInvoice?.invoiceNumber || "",
  );
  const [isNumberLoading, setIsNumberLoading] = useState(false);
  const [numberError, setNumberError] = useState<string | null>(null);
  const numberRequestRef = useRef(0);

  const [date, setDate] = useState(() => {
    if (initialInvoice?.date) {
      try {
        return formatDateToISO(new Date(initialInvoice.date));
      } catch {
        // fallback
      }
    }
    return formatDateToISO(new Date());
  });

  const [dueDate, setDueDate] = useState(() => {
    if (initialInvoice?.dueDate || initialInvoice?.due_date) {
      try {
        return formatDateToISO(
          new Date(initialInvoice.dueDate || initialInvoice.due_date),
        );
      } catch {
        // fallback
      }
    }
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return formatDateToISO(d);
  });

  const [items, setItems] = useState<LineItem[]>(() => {
    if (
      Array.isArray(initialInvoice?.items) &&
      initialInvoice.items.length > 0
    ) {
      return initialInvoice.items.map((i: any, idx: number) => ({
        id: String(i.id || `init-${idx}`),
        itemId: i.itemId || i.item_id || undefined,
        name: i.name || i.itemName || i.description || "Item",
        description: i.description || "",
        quantity: Number(i.quantity) || 1,
        rate: Number(i.rate) || 0,
      }));
    }
    return [];
  });

  const [discountValue, setDiscountValue] = useState(
    initialInvoice?.discountValue != null
      ? String(initialInvoice.discountValue)
      : "",
  );
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">(
    initialInvoice?.discountType === "fixed" ? "fixed" : "percentage",
  );
  const [taxPercent, setTaxPercent] = useState(() => {
    const existing = initialInvoice?.taxPercent ?? initialInvoice?.tax_percent;
    return existing != null && existing !== "" ? String(existing) : "18";
  });
  const [shippingCharges, setShippingCharges] = useState(() => {
    const existing =
      initialInvoice?.shippingCharges ?? initialInvoice?.shipping_charges;
    return existing != null && existing !== "" ? String(existing) : "";
  });
  const [packagingCharges, setPackagingCharges] = useState(() => {
    const existing =
      initialInvoice?.packagingCharges ?? initialInvoice?.packaging_charges;
    return existing != null && existing !== "" ? String(existing) : "";
  });
  const [taxOnCharges, setTaxOnCharges] = useState(() => {
    const existing =
      initialInvoice?.taxOnCharges ?? initialInvoice?.tax_on_charges;
    return typeof existing === "boolean" ? existing : true;
  });
  const [adjustment, setAdjustment] = useState(
    initialInvoice?.adjustment != null ? String(initialInvoice.adjustment) : "",
  );
  const [autoRoundOff, setAutoRoundOff] = useState(!initialInvoice?.id);
  const [notes, setNotes] = useState(initialInvoice?.notes || "");
  const [terms, setTerms] = useState(initialInvoice?.terms || "Net 15");
  const [termsConditions, setTermsConditions] = useState(
    initialInvoice?.termsConditions || initialInvoice?.terms_conditions || "",
  );
  const [customFields, setCustomFields] = useState<Record<string, any>>(
    initialInvoice?.customFields || initialInvoice?.custom_fields || {},
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const loadNextInvoiceNumber = useCallback(async () => {
    const requestId = ++numberRequestRef.current;
    setIsNumberLoading(true);
    setNumberError(null);
    try {
      const nextNumber = await fetchNextInvoiceNumber();
      if (numberRequestRef.current === requestId) {
        setInvoiceNumber(nextNumber);
      }
      return nextNumber;
    } catch (error: any) {
      if (numberRequestRef.current === requestId) {
        setInvoiceNumber("");
        setNumberError(
          error.response?.data?.error ||
            error.message ||
            "Could not load the next invoice number.",
        );
      }
      return null;
    } finally {
      if (numberRequestRef.current === requestId) {
        setIsNumberLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!initialInvoice?.id) {
      void loadNextInvoiceNumber();
    }
    return () => {
      numberRequestRef.current += 1;
    };
  }, [initialInvoice?.id, loadNextInvoiceNumber]);

  // Calculations
  const totals = useMemo(() => {
    return calculateDocumentTotals({
      items,
      discountType,
      discountValue,
      taxPercent,
      taxOnCharges,
      shippingCharges,
      packagingCharges,
      adjustment,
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

  // Helper date preset updater
  const applyDueDays = (days: number) => {
    const d = new Date(date || new Date());
    d.setDate(d.getDate() + days);
    setDueDate(formatDateToISO(d));
    setTerms(days <= 0 ? "Due on Receipt" : `Net ${days}`);
    if (errors.dueDate) {
      setErrors((prev) => ({ ...prev, dueDate: "" }));
    }
  };

  const addItemFromCatalog = (catalogItem: any) => {
    const rate =
      Number(catalogItem.sellingPrice) || Number(catalogItem.unitPrice) || 0;
    const itemTax =
      Number(
        catalogItem.salesTaxRate ?? catalogItem.taxRate ?? catalogItem.tax_rate,
      ) || 0;
    const existingIndex = items.findIndex((i) => i.itemId === catalogItem.id);

    if (existingIndex > -1) {
      setItems((prev) =>
        prev.map((it, idx) =>
          idx === existingIndex ? { ...it, quantity: it.quantity + 1 } : it,
        ),
      );
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `item-${Date.now()}-${Math.random()}`,
          itemId: catalogItem.id,
          name: catalogItem.name || "Catalog Item",
          description: catalogItem.description || "",
          quantity: 1,
          rate,
          taxRate: itemTax,
        },
      ]);
    }

    if ((!taxPercent || taxPercent === "0") && itemTax > 0) {
      setTaxPercent(String(itemTax));
    }

    if (errors.items) {
      setErrors((prev) => ({ ...prev, items: "" }));
    }
    setItemModalOpen(false);
  };

  const addCustomItem = () => {
    const newItem: LineItem = {
      id: `custom-${Date.now()}`,
      name: "",
      quantity: 1,
      rate: 0,
    };
    setItems((prev) => [...prev, newItem]);
    if (errors.items) {
      setErrors((prev) => ({ ...prev, items: "" }));
    }
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, qty: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: Math.max(1, qty) } : item,
      ),
    );
  };

  const updateRate = (id: string, newRate: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rate: Math.max(0, newRate) } : item,
      ),
    );
  };

  const updateName = (id: string, name: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name } : item)),
    );
  };

  const updateDescription = (id: string, description: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, description } : item)),
    );
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!customer.trim() || !customerId) {
      newErrors.customer = "Please select a customer";
    }

    if (!invoiceNumber.trim()) {
      newErrors.invoiceNumber = "Invoice number is required";
    }

    if (!date.trim() || isNaN(new Date(date).getTime())) {
      newErrors.date = "Valid issue date required (YYYY-MM-DD)";
    }

    if (!dueDate.trim() || isNaN(new Date(dueDate).getTime())) {
      newErrors.dueDate = "Valid due date required (YYYY-MM-DD)";
    } else if (new Date(dueDate) < new Date(date)) {
      newErrors.dueDate = "Due date cannot be before invoice date";
    }

    if (items.length === 0) {
      newErrors.items = "Please add at least one line item";
    } else {
      const hasEmpty = items.some(
        (i) => !i.name.trim() || i.rate < 0 || i.quantity <= 0,
      );
      if (hasEmpty) {
        newErrors.items =
          "Each item must have a name, positive quantity, and non-negative rate";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (andSendEmail = false) => {
    setApiError(null);
    if (!validateForm()) return;

    if (andSendEmail) {
      setIsSavingAndSending(true);
    }

    const rawStatus = String(initialInvoice?.status || "Draft").toLowerCase();
    const status: InvoiceStatus =
      rawStatus === "paid"
        ? "Paid"
        : rawStatus === "outstanding"
          ? "Outstanding"
          : "Draft";

    let payload;
    try {
      payload = buildMobileInvoicePayload({
        invoiceNumber,
        customerId,
        date,
        dueDate,
        status,
        items,
        referenceNumber: initialInvoice?.referenceNumber,
        billingAddress: initialInvoice?.billingAddress,
        shippingAddress: initialInvoice?.shippingAddress,
        terms,
        discountType,
        discountValue,
        shippingCharges,
        packagingCharges,
        adjustment,
        roundOff: totals.roundOff,
        autoRoundOff,
        taxPercent,
        taxOnCharges,
        notes,
        termsConditions,
        customFields,
      });
    } catch (error: any) {
      setApiError(error.message || "Please correct the invoice details.");
      return;
    }

    try {
      let result: any;
      if (initialInvoice?.id) {
        result = await updateInvoiceMutation.mutateAsync({
          id: initialInvoice.id,
          payload,
        });
      } else {
        result = await createInvoiceMutation.mutateAsync(payload);
      }

      const res = result as any;
      const selectedCustomerObj = rawCustomers.find(
        (c: any) => c.id === customerId,
      );
      const resolvedEmail =
        selectedCustomerObj?.email ||
        res?.customer?.email ||
        res?.customers?.email ||
        initialInvoice?.email ||
        "";
      const resolvedCustomerName =
        customer ||
        selectedCustomerObj?.name ||
        res?.customer?.name ||
        res?.customers?.name ||
        "Valued Client";

      const invoiceForSending = {
        ...res,
        id: res?.id || initialInvoice?.id,
        number: res?.invoiceNumber || invoiceNumber,
        invoiceNumber: res?.invoiceNumber || invoiceNumber,
        customer: resolvedCustomerName,
        customerName: resolvedCustomerName,
        email: resolvedEmail,
        customerEmail: resolvedEmail,
      };

      if (andSendEmail) {
        setSavedInvoiceToSend(invoiceForSending);
        setIsSendInvoiceModalVisible(true);
      } else {
        Alert.alert(
          "Invoice Saved",
          resolvedEmail
            ? `Would you like to email this invoice to ${resolvedCustomerName} (${resolvedEmail}) now?`
            : "Would you like to email this invoice to your client now?",
          [
            {
              text: "Not Now",
              style: "cancel",
              onPress: () => handleClose(),
            },
            {
              text: "Send Email",
              onPress: () => {
                setSavedInvoiceToSend(invoiceForSending);
                setIsSendInvoiceModalVisible(true);
              },
            },
          ],
        );
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        "Failed to save invoice. Please check all fields.";
      if (!initialInvoice?.id && isDuplicateDocumentNumberError(err)) {
        setApiError(
          `${msg} Your entries were kept while a fresh number is loaded.`,
        );
        await loadNextInvoiceNumber();
        return;
      }
      setApiError(msg);
    } finally {
      setIsSavingAndSending(false);
    }
  };

  const handleClose = () => {
    if (onDone) {
      onDone();
    } else {
      onNavigate("invoices");
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={handleClose}
          style={styles.closeBtn}
          activeOpacity={0.7}
        >
          <X size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {initialInvoice ? "Edit Invoice" : "Create Invoice"}
        </Text>
        <View style={styles.headerRightActions}>
          <TouchableOpacity
            onPress={() => handleSave(true)}
            disabled={
              isSavingAndSending ||
              createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending ||
              (!initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim()))
            }
            style={[
              styles.saveAndSendHeaderBtn,
              {
                borderColor: colors.primary,
                backgroundColor: colors.primary + "12",
              },
              !initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim())
                ? styles.disabledBtn
                : null,
            ]}
            activeOpacity={0.8}
          >
            {isSavingAndSending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <View style={styles.headerBtnContent}>
                <Mail size={13} color={colors.primary} />
                <Text
                  style={[
                    styles.saveAndSendHeaderText,
                    { color: colors.primary },
                  ]}
                >
                  Save & Send
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleSave(false)}
            disabled={
              isSavingAndSending ||
              createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending ||
              (!initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim()))
            }
            style={[
              styles.saveBtn,
              { backgroundColor: colors.primary },
              !initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim())
                ? styles.disabledBtn
                : null,
            ]}
            activeOpacity={0.8}
          >
            {!isSavingAndSending &&
            (createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending) ? (
              <ActivityIndicator
                size="small"
                color={colors.primaryForeground}
              />
            ) : (
              <Text
                style={[
                  styles.saveBtnText,
                  { color: colors.primaryForeground },
                ]}
              >
                Save
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.formContent,
          { paddingBottom: isKeyboardVisible ? keyboardHeight + 32 : 40 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* API Error Banner */}
        {apiError ? (
          <View
            style={[
              styles.apiErrorBanner,
              {
                backgroundColor: colors.destructive + "15",
                borderColor: colors.destructive,
              },
            ]}
          >
            <CircleAlert
              size={16}
              color={colors.destructive}
              style={{ marginTop: 2 }}
            />
            <Text style={[styles.apiErrorText, { color: colors.destructive }]}>
              {apiError}
            </Text>
          </View>
        ) : null}

        {/* Customer Select Field */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
            Customer *
          </Text>
          <TouchableOpacity
            onPress={() => {
              setCustomerModalOpen(true);
              setErrors((prev) => ({ ...prev, customer: "" }));
            }}
            style={[
              styles.customerSelectBox,
              {
                backgroundColor: colors.card,
                borderColor: errors.customer
                  ? colors.destructive
                  : colors.border,
              },
            ]}
            activeOpacity={0.7}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                flex: 1,
              }}
            >
              <View
                style={[
                  styles.selectIconWrap,
                  { backgroundColor: colors.surfaceSubtle },
                ]}
              >
                <Users size={16} color={colors.foreground} />
              </View>
              <Text
                style={[
                  styles.customerSelectText,
                  {
                    color: customer
                      ? colors.foreground
                      : colors.mutedForeground,
                  },
                ]}
                numberOfLines={1}
              >
                {customer || "Select a customer..."}
              </Text>
            </View>
            <ChevronDown size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          {errors.customer ? (
            <Text style={[styles.inlineError, { color: colors.destructive }]}>
              {errors.customer}
            </Text>
          ) : null}
        </View>

        {/* Invoice Number & Date Row */}
        <View style={styles.rowFields}>
          <View style={styles.halfField}>
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Invoice # *
            </Text>
            <TextInput
              value={invoiceNumber}
              editable={false}
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: errors.invoiceNumber
                    ? colors.destructive
                    : colors.border,
                  color: colors.mutedForeground,
                },
              ]}
              placeholder="Auto-generated"
              placeholderTextColor={colors.mutedForeground}
            />
            {errors.invoiceNumber ? (
              <Text style={[styles.inlineError, { color: colors.destructive }]}>
                {errors.invoiceNumber}
              </Text>
            ) : null}
            {!initialInvoice?.id && isNumberLoading ? (
              <Text
                style={[styles.fieldHint, { color: colors.mutedForeground }]}
              >
                Loading next number...
              </Text>
            ) : null}
            {!initialInvoice?.id && numberError ? (
              <View style={styles.numberErrorRow}>
                <Text
                  style={[
                    styles.inlineError,
                    { color: colors.destructive, flex: 1 },
                  ]}
                >
                  {numberError}
                </Text>
                <TouchableOpacity
                  onPress={() => void loadNextInvoiceNumber()}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.retryText, { color: colors.primary }]}>
                    Retry
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          <View style={styles.halfField}>
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Date (YYYY-MM-DD) *
            </Text>
            <TextInput
              value={date}
              onChangeText={(val) => {
                setDate(val);
                if (errors.date) setErrors((prev) => ({ ...prev, date: "" }));
                const derived = computePaymentTermsFromDates(val, dueDate);
                if (derived) setTerms(derived);
              }}
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.card,
                  borderColor: errors.date ? colors.destructive : colors.border,
                  color: colors.foreground,
                },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
            />
            {errors.date ? (
              <Text style={[styles.inlineError, { color: colors.destructive }]}>
                {errors.date}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Due Date & Presets */}
        <View style={styles.fieldGroup}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Due Date (YYYY-MM-DD) *
            </Text>
            {/* Quick Presets */}
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[
                { label: "Today", days: 0 },
                { label: "+15d", days: 15 },
                { label: "+30d", days: 30 },
              ].map((chip) => (
                <TouchableOpacity
                  key={chip.label}
                  onPress={() => applyDueDays(chip.days)}
                  style={[
                    styles.presetChip,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      { color: colors.foreground },
                    ]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <TextInput
            value={dueDate}
            onChangeText={(val) => {
              setDueDate(val);
              if (errors.dueDate)
                setErrors((prev) => ({ ...prev, dueDate: "" }));
              const derived = computePaymentTermsFromDates(date, val);
              if (derived) setTerms(derived);
            }}
            style={[
              styles.textInput,
              {
                backgroundColor: colors.card,
                borderColor: errors.dueDate
                  ? colors.destructive
                  : colors.border,
                color: colors.foreground,
              },
            ]}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.mutedForeground}
          />
          {errors.dueDate ? (
            <Text style={[styles.inlineError, { color: colors.destructive }]}>
              {errors.dueDate}
            </Text>
          ) : null}
        </View>

        {/* Line Items Section Header */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Line Items ({items.length}) *
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              onPress={() => setItemModalOpen(true)}
              style={[
                styles.itemActionBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                },
              ]}
              activeOpacity={0.7}
            >
              <Package size={13} color={colors.primary} />
              <Text
                style={[styles.itemActionBtnText, { color: colors.primary }]}
              >
                From Catalog
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={addCustomItem}
              style={[
                styles.itemActionBtn,
                { backgroundColor: colors.primary },
              ]}
              activeOpacity={0.7}
            >
              <Plus size={13} color={colors.primaryForeground} />
              <Text
                style={[
                  styles.itemActionBtnText,
                  { color: colors.primaryForeground },
                ]}
              >
                Custom
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {errors.items ? (
          <Text style={[styles.inlineError, { color: colors.destructive }]}>
            {errors.items}
          </Text>
        ) : null}

        {/* Line Items List */}
        {items.length === 0 ? (
          <View
            style={[
              styles.emptyItemsContainer,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
          >
            <Package
              size={32}
              color={colors.mutedForeground}
              style={{ marginBottom: 8 }}
            />
            <Text
              style={[styles.emptyItemsTitle, { color: colors.foreground }]}
            >
              No items added yet
            </Text>
            <Text
              style={[styles.emptyItemsSub, { color: colors.mutedForeground }]}
            >
              Select products from your catalog or enter custom line items.
            </Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                onPress={() => setItemModalOpen(true)}
                style={[
                  styles.emptyAddBtn,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.emptyAddBtnText,
                    { color: colors.primaryForeground },
                  ]}
                >
                  + Add From Catalog
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={addCustomItem}
                style={[
                  styles.emptyAddBtn,
                  {
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.emptyAddBtnText, { color: colors.foreground }]}
                >
                  + Custom Item
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {items.map((item) => (
              <Card key={item.id} style={styles.itemCard}>
                <View style={styles.itemCardHeader}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    {item.itemId ? (
                      <View>
                        <Text
                          style={[
                            styles.itemName,
                            { color: colors.foreground },
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.itemSub,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          Catalog Product
                        </Text>
                      </View>
                    ) : (
                      <TextInput
                        value={item.name}
                        onChangeText={(val) => updateName(item.id, val)}
                        placeholder="Item or service name..."
                        placeholderTextColor={colors.mutedForeground}
                        style={[
                          styles.itemNameInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.border,
                            color: colors.foreground,
                          },
                        ]}
                      />
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => removeItem(item.id)}
                    activeOpacity={0.7}
                    style={styles.deleteBtn}
                  >
                    <Trash size={16} color={colors.destructive} />
                  </TouchableOpacity>
                </View>

                <TextInput
                  value={item.description || ""}
                  onChangeText={(value) => updateDescription(item.id, value)}
                  placeholder="Line-item description..."
                  placeholderTextColor={colors.mutedForeground}
                  multiline
                  style={[
                    styles.itemDescriptionInput,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      color: colors.foreground,
                    },
                  ]}
                />

                <View
                  style={[
                    styles.itemDivider,
                    { backgroundColor: colors.border },
                  ]}
                />

                <View style={styles.itemMathGrid}>
                  <View style={styles.mathCol}>
                    <Text
                      style={[
                        styles.mathLabel,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      Quantity
                    </Text>
                    <View
                      style={[
                        styles.qtyControl,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() =>
                          updateQuantity(item.id, item.quantity - 1)
                        }
                        style={styles.qtyBtn}
                      >
                        <Text
                          style={[
                            styles.qtyBtnText,
                            { color: colors.foreground },
                          ]}
                        >
                          -
                        </Text>
                      </TouchableOpacity>
                      <Text
                        style={[styles.qtyNumber, { color: colors.foreground }]}
                      >
                        {item.quantity}
                      </Text>
                      <TouchableOpacity
                        onPress={() =>
                          updateQuantity(item.id, item.quantity + 1)
                        }
                        style={styles.qtyBtn}
                      >
                        <Text
                          style={[
                            styles.qtyBtnText,
                            { color: colors.foreground },
                          ]}
                        >
                          +
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.mathCol}>
                    <Text
                      style={[
                        styles.mathLabel,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      Rate ({currency})
                    </Text>
                    <TextInput
                      value={String(item.rate || "")}
                      onChangeText={(val) =>
                        updateRate(item.id, parseFloat(val) || 0)
                      }
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      placeholderTextColor={colors.mutedForeground}
                      numberOfLines={1}
                      multiline={false}
                      style={[
                        styles.rateInput,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.border,
                          color: colors.foreground,
                        },
                      ]}
                    />
                  </View>

                  <View style={[styles.mathCol, { alignItems: "flex-end" }]}>
                    <Text
                      style={[
                        styles.mathLabel,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      Amount
                    </Text>
                    <Text
                      style={[
                        styles.mathValueBold,
                        { color: colors.foreground },
                      ]}
                    >
                      {formatCurrency(item.quantity * item.rate, currency)}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Calculation Summary Box */}
        <Card style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text
              style={[styles.summaryLabel, { color: colors.mutedForeground }]}
            >
              Subtotal
            </Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>
              {formatCurrency(totals.subtotal, currency)}
            </Text>
          </View>

          {/* Discount Row */}
          <View style={styles.summaryInputRow}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Text
                style={[styles.summaryLabel, { color: colors.mutedForeground }]}
              >
                Discount
              </Text>
              <View
                style={[
                  styles.discountToggle,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setDiscountType("percentage")}
                  style={[
                    styles.discountToggleBtn,
                    discountType === "percentage" && {
                      backgroundColor: colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.discountToggleText,
                      {
                        color:
                          discountType === "percentage"
                            ? colors.primaryForeground
                            : colors.mutedForeground,
                      },
                    ]}
                  >
                    %
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setDiscountType("fixed")}
                  style={[
                    styles.discountToggleBtn,
                    discountType === "fixed" && {
                      backgroundColor: colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.discountToggleText,
                      {
                        color:
                          discountType === "fixed"
                            ? colors.primaryForeground
                            : colors.mutedForeground,
                      },
                    ]}
                  >
                    ₹
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <TextInput
                value={discountValue}
                onChangeText={setDiscountValue}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.summarySmallInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
              />
              {totals.discountAmount > 0 ? (
                <Text
                  style={[styles.summaryDiscountSub, { color: colors.success }]}
                >
                  -{formatCurrency(totals.discountAmount, currency)}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Shipping Charges */}
          <View style={styles.summaryInputRow}>
            <Text
              style={[styles.summaryLabel, { color: colors.mutedForeground }]}
            >
              Shipping Charges
            </Text>
            <TextInput
              value={shippingCharges}
              onChangeText={setShippingCharges}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.mutedForeground}
              numberOfLines={1}
              multiline={false}
              style={[
                styles.summarySmallInput,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
          </View>

          {/* Packaging / Packing Charges */}
          <View style={styles.summaryInputRow}>
            <Text
              style={[styles.summaryLabel, { color: colors.mutedForeground }]}
            >
              Packaging / Packing
            </Text>
            <TextInput
              value={packagingCharges}
              onChangeText={setPackagingCharges}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.mutedForeground}
              numberOfLines={1}
              multiline={false}
              style={[
                styles.summarySmallInput,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
          </View>

          {(Number(shippingCharges) > 0 || Number(packagingCharges) > 0) && (
            <TouchableOpacity
              onPress={() => setTaxOnCharges((prev) => !prev)}
              activeOpacity={0.7}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 6,
              }}
            >
              <Text style={[styles.summaryLabel, { color: colors.mutedForeground, fontSize: 12 }]}>
                Apply GST/Tax on Shipping &amp; Packing
              </Text>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: taxOnCharges ? colors.primary : colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: taxOnCharges ? colors.primary : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "600",
                    color: taxOnCharges ? "#FFFFFF" : colors.mutedForeground,
                  }}
                >
                  {taxOnCharges ? "ON" : "OFF"}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {totals.discountAmount > 0 || (totals.taxOnCharges && (Number(shippingCharges) > 0 || Number(packagingCharges) > 0)) ? (
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, { color: colors.mutedForeground }]}
              >
                Taxable Value
              </Text>
              <Text style={[styles.summaryValue, { color: colors.foreground }]}>
                {formatCurrency(totals.taxableValue, currency)}
              </Text>
            </View>
          ) : null}

          {/* GST / Tax Row */}
          <View style={styles.summaryInputRow}>
            <Text
              style={[styles.summaryLabel, { color: colors.mutedForeground }]}
            >
              GST ({totals.taxPercent}%)
            </Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <TextInput
                value={taxPercent}
                onChangeText={setTaxPercent}
                keyboardType="decimal-pad"
                placeholder="18"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.summarySmallInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    color: colors.foreground,
                    width: 55,
                  },
                ]}
              />
              <Text style={[styles.summaryValue, { color: colors.foreground }]}>
                {formatCurrency(totals.taxAmount, currency)}
              </Text>
            </View>
          </View>

          {/* Round Off / Adjustment */}
          <View style={styles.summaryInputRow}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Text
                style={[styles.summaryLabel, { color: colors.mutedForeground }]}
              >
                Round Off
              </Text>
              <TouchableOpacity
                onPress={() => setAutoRoundOff(!autoRoundOff)}
                style={[
                  styles.autoRoundChip,
                  {
                    backgroundColor: autoRoundOff
                      ? colors.primary
                      : colors.surfaceSubtle,
                    borderColor: autoRoundOff ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.autoRoundChipText,
                    {
                      color: autoRoundOff
                        ? colors.primaryForeground
                        : colors.mutedForeground,
                    },
                  ]}
                >
                  Auto
                </Text>
              </TouchableOpacity>
            </View>

            {autoRoundOff ? (
              <Text
                style={[
                  styles.summaryValue,
                  {
                    color:
                      totals.roundOff < 0
                        ? colors.destructive
                        : colors.foreground,
                    fontFamily: fonts.medium,
                  },
                ]}
              >
                {totals.roundOff >= 0
                  ? `+${formatCurrency(totals.roundOff, currency)}`
                  : `-${formatCurrency(Math.abs(totals.roundOff), currency)}`}
              </Text>
            ) : (
              <TextInput
                value={adjustment}
                onChangeText={setAdjustment}
                keyboardType="numeric"
                placeholder="0.00"
                placeholderTextColor={colors.mutedForeground}
                numberOfLines={1}
                multiline={false}
                style={[
                  styles.summarySmallInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
              />
            )}
          </View>

          <View
            style={[styles.summaryDivider, { backgroundColor: colors.border }]}
          />

          <View style={styles.summaryRow}>
            <Text
              style={[styles.grandTotalLabel, { color: colors.foreground }]}
            >
              Total Payable
            </Text>
            <Text
              style={[styles.grandTotalValue, { color: colors.foreground }]}
            >
              {formatCurrency(totals.total, currency)}
            </Text>
          </View>
        </Card>

        {/* Notes & Terms */}
        <Card style={styles.notesCard}>
          <View style={styles.fieldGroup}>
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Notes / Customer Remarks
            </Text>
            <TextInput
              placeholder="Thanks for your business! Payment instructions..."
              placeholderTextColor={colors.mutedForeground}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text
              style={[styles.fieldLabel, { color: colors.mutedForeground }]}
            >
              Terms & Conditions
            </Text>
            <TextInput
              placeholder="Payment due within 15 days of issue..."
              placeholderTextColor={colors.mutedForeground}
              value={termsConditions}
              onChangeText={setTermsConditions}
              multiline
              numberOfLines={2}
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
          </View>
        </Card>

        {/* Custom Fields */}
        <CustomFieldRenderer
          entity="invoice"
          values={customFields}
          onChange={setCustomFields}
        />

        {/* Quick Processing Bottom Actions */}
        <View style={styles.bottomActionsCard}>
          <TouchableOpacity
            onPress={() => handleSave(true)}
            disabled={
              isSavingAndSending ||
              createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending ||
              (!initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim()))
            }
            style={[
              styles.bottomSaveAndSendBtn,
              {
                borderColor: colors.primary,
                backgroundColor: colors.primary + "15",
              },
            ]}
            activeOpacity={0.8}
          >
            {isSavingAndSending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <View style={styles.bottomBtnContent}>
                <Mail size={16} color={colors.primary} />
                <Text
                  style={[
                    styles.bottomSaveAndSendText,
                    { color: colors.primary },
                  ]}
                >
                  Save & Send Email
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleSave(false)}
            disabled={
              isSavingAndSending ||
              createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending ||
              (!initialInvoice?.id && (isNumberLoading || !invoiceNumber.trim()))
            }
            style={[
              styles.bottomSaveBtn,
              { backgroundColor: colors.primary },
            ]}
            activeOpacity={0.8}
          >
            {!isSavingAndSending &&
            (createInvoiceMutation.isPending ||
              updateInvoiceMutation.isPending) ? (
              <ActivityIndicator
                size="small"
                color={colors.primaryForeground}
              />
            ) : (
              <Text
                style={[
                  styles.bottomSaveText,
                  { color: colors.primaryForeground },
                ]}
              >
                {initialInvoice ? "Save Changes" : "Save Invoice"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Customer Selection Modal */}
      <Modal
        visible={customerModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCustomerModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[styles.modalHeader, { borderBottomColor: colors.border }]}
            >
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                Select Customer
              </Text>
              <TouchableOpacity onPress={() => setCustomerModalOpen(false)}>
                <X size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {/* Search Box & Quick Create Button */}
            <View style={styles.customerModalTopRow}>
              <View
                style={[
                  styles.modalSearchBox,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    flex: 1,
                  },
                ]}
              >
                <Search
                  size={16}
                  color={colors.mutedForeground}
                  style={{ marginRight: 8 }}
                />
                <TextInput
                  placeholder="Search customers..."
                  placeholderTextColor={colors.mutedForeground}
                  value={customerSearch}
                  onChangeText={setCustomerSearch}
                  style={[
                    styles.modalSearchInput,
                    { color: colors.foreground },
                  ]}
                />
              </View>
              <TouchableOpacity
                onPress={() => setCreateCustomerModalOpen(true)}
                style={[
                  styles.modalAddCustomerBtn,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Plus size={16} color={colors.primaryForeground} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={rawCustomers.filter(
                (c: any) =>
                  (c.name || "")
                    .toLowerCase()
                    .includes(customerSearch.toLowerCase()) ||
                  (c.email || "")
                    .toLowerCase()
                    .includes(customerSearch.toLowerCase()),
              )}
              keyExtractor={(item) => item.id || item.name}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingBottom: 24,
              }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setCustomer(item.name);
                    setCustomerId(item.id);
                    if (!initialInvoice?.id && item.paymentTerms) {
                      setTerms(item.paymentTerms);
                      setDueDate(computeDueDateFromPaymentTerms(date, item.paymentTerms, 30));
                    }
                    setCustomerModalOpen(false);
                    if (errors.customer)
                      setErrors((prev) => ({ ...prev, customer: "" }));
                  }}
                  style={[
                    styles.modalItemRow,
                    { borderBottomColor: colors.border },
                  ]}
                >
                  <View style={styles.modalItemLeft}>
                    <Users
                      size={16}
                      color={colors.foreground}
                      style={{ marginRight: 10 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.modalItemText,
                          { color: colors.foreground },
                        ]}
                      >
                        {item.name}
                      </Text>
                      {item.email ? (
                        <Text
                          style={[
                            styles.modalItemSub,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          {item.email}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {customerId === item.id ? (
                    <Check size={18} color={colors.primary} />
                  ) : null}
                </TouchableOpacity>
              )}
              ListEmptyComponent={() => (
                <View style={{ paddingVertical: 36, alignItems: "center" }}>
                  <Users
                    size={28}
                    color={colors.mutedForeground}
                    style={{ marginBottom: 8 }}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: fonts.semiBold,
                      color: colors.foreground,
                    }}
                  >
                    {customerSearch
                      ? "No matching customers found"
                      : "No customers yet"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setCreateCustomerModalOpen(true)}
                    style={{ marginTop: 10 }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: fonts.bold,
                        color: colors.primary,
                      }}
                    >
                      + Add New Customer
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Catalog Item Modal */}
      <Modal
        visible={itemModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setItemModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[styles.modalHeader, { borderBottomColor: colors.border }]}
            >
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                Add Catalog Item
              </Text>
              <TouchableOpacity onPress={() => setItemModalOpen(false)}>
                <X size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.modalSearchBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  marginHorizontal: 16,
                  marginVertical: 12,
                },
              ]}
            >
              <Search
                size={16}
                color={colors.mutedForeground}
                style={{ marginRight: 8 }}
              />
              <TextInput
                placeholder="Search products & services..."
                placeholderTextColor={colors.mutedForeground}
                value={itemSearch}
                onChangeText={setItemSearch}
                style={[styles.modalSearchInput, { color: colors.foreground }]}
              />
            </View>

            <FlatList
              data={rawItems.filter(
                (i: any) =>
                  (i.name || "")
                    .toLowerCase()
                    .includes(itemSearch.toLowerCase()) ||
                  (i.sku || "")
                    .toLowerCase()
                    .includes(itemSearch.toLowerCase()),
              )}
              keyExtractor={(item) => item.id || item.name}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingBottom: 24,
              }}
              renderItem={({ item }) => {
                const itemRate =
                  Number(item.sellingPrice) || Number(item.unitPrice) || 0;
                return (
                  <TouchableOpacity
                    onPress={() => addItemFromCatalog(item)}
                    style={[
                      styles.modalItemRow,
                      { borderBottomColor: colors.border },
                    ]}
                  >
                    <View style={styles.modalItemLeft}>
                      {item.type === "Service" ? (
                        <Wrench
                          size={16}
                          color={colors.foreground}
                          style={{ marginRight: 10 }}
                        />
                      ) : (
                        <Package
                          size={16}
                          color={colors.foreground}
                          style={{ marginRight: 10 }}
                        />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.modalItemText,
                            { color: colors.foreground },
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.modalItemSub,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          {item.type || "Product"} •{" "}
                          {formatCurrency(itemRate, currency)}
                        </Text>
                      </View>
                    </View>
                    <Plus size={16} color={colors.primary} />
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={() => (
                <View style={{ paddingVertical: 36, alignItems: "center" }}>
                  <Package
                    size={28}
                    color={colors.mutedForeground}
                    style={{ marginBottom: 8 }}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: fonts.semiBold,
                      color: colors.foreground,
                    }}
                  >
                    {itemSearch
                      ? "No matching items found"
                      : "Catalog is empty"}
                  </Text>
                </View>
              )}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Embedded Add Customer Modal */}
      <AddCustomerModal
        visible={createCustomerModalOpen}
        onClose={() => setCreateCustomerModalOpen(false)}
        onSuccess={() => {
          refetchCustomers();
          setCreateCustomerModalOpen(false);
        }}
      />

      {/* Send Invoice by Email Modal */}
      {savedInvoiceToSend && (
        <SendInvoiceModal
          visible={isSendInvoiceModalVisible}
          invoice={savedInvoiceToSend}
          onClose={() => {
            setIsSendInvoiceModalVisible(false);
            setSavedInvoiceToSend(null);
            handleClose();
          }}
          onSuccess={() => {
            setIsSendInvoiceModalVisible(false);
            setSavedInvoiceToSend(null);
            handleClose();
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fonts.display,
  },
  headerRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  saveAndSendHeaderBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saveAndSendHeaderText: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 8,
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  bottomActionsCard: {
    marginTop: 10,
    gap: 10,
  },
  bottomBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bottomSaveAndSendBtn: {
    borderWidth: 1.5,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomSaveAndSendText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  bottomSaveBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomSaveText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  formContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  apiErrorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  apiErrorText: {
    fontSize: 12,
    fontFamily: fonts.medium,
    flex: 1,
    lineHeight: 18,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    fontFamily: fonts.semiBold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  fieldHint: {
    fontSize: 10,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  numberErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  retryText: {
    fontSize: 11,
    fontFamily: fonts.bold,
  },
  customerSelectBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  customerSelectText: {
    fontSize: 13,
    fontWeight: "500",
    fontFamily: fonts.medium,
  },
  selectIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  rowFields: {
    flexDirection: "row",
    gap: 10,
  },
  halfField: {
    flex: 1,
    gap: 6,
  },
  textInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: fonts.regular,
  },
  presetChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 10,
    fontFamily: fonts.medium,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  itemActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  itemActionBtnText: {
    fontSize: 11,
    fontFamily: fonts.bold,
  },
  emptyItemsContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  emptyItemsTitle: {
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  emptyItemsSub: {
    fontSize: 11,
    fontFamily: fonts.regular,
    textAlign: "center",
    marginTop: 4,
    maxWidth: 240,
  },
  emptyAddBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyAddBtnText: {
    fontSize: 12,
    fontFamily: fonts.bold,
  },
  itemsList: {
    gap: 10,
  },
  itemCard: {
    padding: 12,
  },
  itemCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemName: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  itemNameInput: {
    fontSize: 13,
    fontFamily: fonts.medium,
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  itemSub: {
    fontSize: 10,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  itemDescriptionInput: {
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    fontSize: 11,
    fontFamily: fonts.regular,
    textAlignVertical: "top",
  },
  deleteBtn: {
    padding: 4,
  },
  itemDivider: {
    height: 1,
    marginVertical: 10,
  },
  itemMathGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mathCol: {
    gap: 4,
  },
  mathLabel: {
    fontSize: 10,
    fontFamily: fonts.regular,
  },
  qtyControl: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 6,
  },
  qtyBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qtyBtnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  qtyNumber: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: fonts.bold,
    paddingHorizontal: 4,
  },
  rateInput: {
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 12,
    fontFamily: fonts.medium,
    minWidth: 80,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  mathValueBold: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: fonts.bold,
  },
  summaryCard: {
    padding: 14,
    gap: 8,
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: fonts.semiBold,
  },
  summaryDivider: {
    height: 1,
    marginVertical: 4,
  },
  grandTotalLabel: {
    fontSize: 13,
    fontWeight: "800",
    fontFamily: fonts.bold,
  },
  grandTotalValue: {
    fontSize: 15,
    fontWeight: "800",
    fontFamily: fonts.extraBold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    maxHeight: "75%",
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fonts.display,
  },
  customerModalTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 12,
  },
  modalSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
  },
  modalAddCustomerBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  modalItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  modalItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  modalItemText: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: fonts.semiBold,
  },
  modalItemSub: {
    fontSize: 11,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  inlineError: {
    fontSize: 11,
    fontFamily: fonts.medium,
    marginTop: 2,
  },
  summaryInputRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 2,
  },
  discountToggle: {
    flexDirection: "row",
    borderRadius: 6,
    borderWidth: 1,
    overflow: "hidden",
  },
  discountToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  discountToggleText: {
    fontSize: 11,
    fontFamily: fonts.bold,
  },
  summarySmallInput: {
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 12,
    fontFamily: fonts.medium,
    minWidth: 70,
    textAlign: "right",
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  autoRoundChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  autoRoundChipText: {
    fontSize: 10,
    fontFamily: fonts.semiBold,
  },
  summaryDiscountSub: {
    fontSize: 11,
    fontFamily: fonts.semiBold,
  },
  notesCard: {
    padding: 14,
    gap: 12,
    marginTop: 12,
  },
  textArea: {
    height: 64,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    fontFamily: fonts.regular,
    textAlignVertical: "top",
  },
});
