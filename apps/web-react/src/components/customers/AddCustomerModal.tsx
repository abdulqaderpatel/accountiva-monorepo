import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Select } from "@/components/ui/Select";
import { GstTreatmentSelect } from "@/components/ui/GstTreatmentSelect";
import { CustomFieldRenderer } from "@/components/ui/CustomFieldRenderer";
import { UpgradePlanModal } from "@/components/ui/UpgradePlanModal";
import { User, Copy, Check, Search, Building2, Globe, Mail, Phone, Hash, CreditCard, X } from "lucide-react";
import { customerSchema, COMMON_CURRENCIES } from "@accountiva/shared";
import { useCreateCustomer, useUpdateCustomer } from "@accountiva/api";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type FormTab = "contact" | "address" | "accounting" | "notes" | "custom-fields";

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (customer?: any) => void;
  customer?: any | null;
}

const PAYMENT_TERMS_OPTIONS = [
  { id: "Due on Receipt", name: "Due on Receipt" },
  { id: "Net 15", name: "Net 15" },
  { id: "Net 30", name: "Net 30" },
  { id: "Net 45", name: "Net 45" },
  { id: "Net 60", name: "Net 60" },
];

export function AddCustomerModal({
  isOpen,
  onClose,
  onSuccess,
  customer,
}: AddCustomerModalProps) {
  const { currentOrganization } = useAuth();
  const orgCurrency = currentOrganization?.currency || "INR";
  const createCustomerMutation = useCreateCustomer();
  const updateCustomerMutation = useUpdateCustomer();

  const [activeTab, setActiveTab] = useState<FormTab>("contact");
  const [name, setName] = useState("");
  const [customerCode, setCustomerCode] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [gstTreatment, setGstTreatment] = useState("Consumer (Unregistered)");
  const [gstNumber, setGstNumber] = useState("");
  const [pan, setPan] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("Due on Receipt");
  const [currency, setCurrency] = useState(orgCurrency);
  const [openingBalance, setOpeningBalance] = useState("0");
  const [notes, setNotes] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isFetchingGst, setIsFetchingGst] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [isPanManuallyEdited, setIsPanManuallyEdited] = useState(false);
  const [lastAutoPan, setLastAutoPan] = useState("");

  const currencies = React.useMemo(() => {
    const list = COMMON_CURRENCIES.map((c: any) => ({ id: c.code, name: c.label }));
    if (orgCurrency && !list.some((c: any) => c.id === orgCurrency)) {
      list.unshift({ id: orgCurrency, name: `${orgCurrency} - Local Currency` });
    }
    return list;
  }, [orgCurrency]);

  const fetchNextCustomerCode = async () => {
    try {
      const res = await api.get(`/organizations/numbering-sequences/customers/next?t=${Date.now()}`);
      if (res.data?.nextCode) {
        setCustomerCode(res.data.nextCode);
      }
    } catch {
      // Fallback silent
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab("contact");
      setErrors({});
      if (customer) {
        const initialPan = customer.pan || "";
        setName(customer.name || "");
        setCustomerCode(customer.customerCode || "");
        setEmail(customer.email || "");
        setPhone(customer.phone || "");
        setCompany(customer.company || "");
        setWebsite(customer.website || "");
        setBillingAddress(customer.billingAddress || customer.address || "");
        setShippingAddress(customer.shippingAddress || "");
        setGstTreatment(customer.gstTreatment || "Consumer (Unregistered)");
        setGstNumber(customer.gstNumber || "");
        setPan(initialPan);
        setIsPanManuallyEdited(Boolean(initialPan));
        setLastAutoPan("");
        setPaymentTerms(customer.paymentTerms || "Due on Receipt");
        setCurrency(customer.currency || orgCurrency);
        setOpeningBalance(String(customer.opening_balance ?? customer.openingBalance ?? 0));
        setNotes(customer.notes || "");
        setCustomFields(customer.customFields || customer.custom_fields || {});
      } else {
        setName("");
        setCustomerCode("");
        setEmail("");
        setPhone("");
        setCompany("");
        setWebsite("");
        setBillingAddress("");
        setShippingAddress("");
        setGstTreatment("Consumer (Unregistered)");
        setGstNumber("");
        setPan("");
        setIsPanManuallyEdited(false);
        setLastAutoPan("");
        setPaymentTerms("Due on Receipt");
        setCurrency(orgCurrency);
        setOpeningBalance("0");
        setNotes("");
        setCustomFields({});
        void fetchNextCustomerCode();
      }
    }
  }, [customer, isOpen, orgCurrency]);

  // Handle GSTIN input and auto-extract PAN
  const handleGstChange = (val: string) => {
    const cleanGst = val.toUpperCase().trim();
    setGstNumber(cleanGst);

    if (cleanGst.length >= 12) {
      const extractedPan = cleanGst.substring(2, 12);
      if (!pan || !isPanManuallyEdited || pan === lastAutoPan) {
        setPan(extractedPan);
        setLastAutoPan(extractedPan);
        setIsPanManuallyEdited(false);
      }
    }
  };

  const handlePanInput = (val: string) => {
    const formatted = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    setPan(formatted);
    if (!formatted) {
      setIsPanManuallyEdited(false);
      setLastAutoPan("");
    } else {
      setIsPanManuallyEdited(true);
    }
  };

  const handleFetchGstin = async () => {
    const gstin = gstNumber.trim().toUpperCase();
    if (!gstin) {
      toast.error("Please enter a valid GSTIN first");
      return;
    }

    try {
      setIsFetchingGst(true);
      const res = await api.get(`/customers/gstin/${gstin}`);
      const data = res.data;

      if (data.name) setName(data.name);
      if (data.company) setCompany(data.company);
      if (data.address) {
        if (!billingAddress || data.source !== "decoded") {
          setBillingAddress(data.address);
        }
      }
      if (gstTreatment === "Consumer (Unregistered)") {
        setGstTreatment("Registered Business - Regular");
      }

      if (data.source === "decoded") {
        toast.info("State & entity type auto-detected!", {
          description: `${data.state} • ${data.entityType}. Trade name can be filled manually.`,
        });
      } else {
        toast.success("Business details verified from GST records!", {
          description: data.company || data.name || `Registered in ${data.state}`,
        });
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || "Invalid GSTIN format or fetch failed";
      toast.error(errorMsg, {
        description: "Please verify the 15-character GSTIN or enter details manually.",
      });
    } finally {
      setIsFetchingGst(false);
    }
  };

  const copyBillingToShipping = () => {
    setShippingAddress(billingAddress);
    toast.success("Billing address copied to Shipping");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const formData = {
      name: name.trim(),
      customerCode: customerCode.trim(),
      email: email.trim(),
      phone: phone.trim(),
      company: company.trim(),
      website: website.trim(),
      address: billingAddress.trim(),
      billingAddress: billingAddress.trim(),
      shippingAddress: shippingAddress.trim(),
      gstTreatment,
      gstNumber: gstNumber.trim(),
      pan: pan.trim(),
      paymentTerms,
      currency,
      opening_balance: Number(openingBalance) || 0,
      notes: notes.trim(),
      customFields,
    };

    const result = customerSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const fieldName = issue.path[0] as string;
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      setErrors(fieldErrors);
      toast.error("Customer details validation failed", {
        description: "Please resolve the highlighted errors in the form.",
      });
      return;
    }

    try {
      let savedResult;
      if (customer?.id) {
        savedResult = await updateCustomerMutation.mutateAsync({
          id: customer.id,
          payload: formData,
        });
        toast.success("Customer updated successfully!");
      } else {
        savedResult = await createCustomerMutation.mutateAsync(formData);
        toast.success("Customer added successfully!");
      }

      onSuccess?.(savedResult);
      onClose();
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.error || err.response?.data?.message || "Failed to save customer";
      toast.error(errorMsg);
      if (
        !customer?.id &&
        (errorMsg.toLowerCase().includes("limit") ||
          errorMsg.toLowerCase().includes("plan") ||
          errorMsg.toLowerCase().includes("upgrade"))
      ) {
        setIsUpgradeModalOpen(true);
      }
    }
  };

  const isSaving = createCustomerMutation.isPending || updateCustomerMutation.isPending;

  return (
    <>
      <Modal
        open={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      bodyClass="p-6 overflow-y-auto flex-1 custom-scrollbar max-h-[52vh]"
      header={
        <div className="shrink-0 border-b border-border bg-background">
          {/* Header Title Bar */}
          <div className="px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold leading-none tracking-tight text-foreground">
                {customer ? "Edit Customer" : "New Customer"}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                {customer ? "Update customer billing details" : "Record a new business or consumer client"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={onClose}
              className="rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:outline-hidden focus:ring-2 focus:ring-ring cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Form Tabs Bar */}
          <div className="px-6 border-t border-border flex gap-4 overflow-x-auto">
            {(
              [
                { id: "contact", label: "Primary Details" },
                { id: "address", label: "Addresses" },
                { id: "accounting", label: "Tax & Accounting" },
                { id: "notes", label: "Notes" },
                { id: "custom-fields", label: "Custom Fields" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer -mb-px",
                  activeTab === tab.id
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      }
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
            size="sm"
            loading={isSaving}
            onClick={handleSubmit}
            className="gap-2 font-bold cursor-pointer"
          >
            <span>{customer ? "Update Customer" : "Save Customer"}</span>
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* TAB 1: Primary Details */}
        {activeTab === "contact" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="custCode">Customer Code</Label>
              <Input
                id="custCode"
                value={customerCode}
                onChange={(e) => setCustomerCode(e.target.value.toUpperCase())}
                placeholder="Auto-generated"
                className="uppercase tabular-nums"
              />
              <p className="text-xs text-muted-foreground">
                Leave blank to use the next configured sequence number.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="custName">
                Customer Name <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  id="custName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Acme Corporation or John Doe"
                  className={cn("pl-9", errors.name && "border-destructive")}
                  required
                />
              </div>
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="custEmail">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="custEmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="billing@company.com"
                    className={cn("pl-9", errors.email && "border-destructive")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custPhone">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="custPhone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="custCompany">Company / Organization</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="custCompany"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Legal trade name"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custWebsite">Website</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="custWebsite"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.com"
                    className="pl-9"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Addresses */}
        {activeTab === "address" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="custBilling">Billing Address</Label>
              <Textarea
                id="custBilling"
                rows={3}
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                placeholder="Street address, building, suite, city, postal code..."
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="custShipping">Shipping Address</Label>
                <button
                  type="button"
                  onClick={copyBillingToShipping}
                  className="text-xs font-medium text-foreground underline-offset-4 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="size-3" />
                  <span>Copy from billing</span>
                </button>
              </div>
              <Textarea
                id="custShipping"
                rows={3}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Delivery address for physical orders and items..."
              />
            </div>
          </div>
        )}

        {/* TAB 3: Tax & Accounting */}
        {activeTab === "accounting" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>GST Treatment</Label>
              <GstTreatmentSelect
                value={gstTreatment}
                onChange={setGstTreatment}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="custGst">GSTIN / Tax ID</Label>
                  {gstNumber.trim().length >= 15 && (
                    <button
                      type="button"
                      onClick={handleFetchGstin}
                      disabled={isFetchingGst}
                      className="text-xs font-medium text-foreground underline-offset-4 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {isFetchingGst ? <Spinner className="size-3" /> : <Search className="size-3" />}
                      <span>Verify &amp; fill</span>
                    </button>
                  )}
                </div>
                <Input
                  id="custGst"
                  value={gstNumber}
                  onChange={(e) => handleGstChange(e.target.value)}
                  placeholder="27AAAAA0000A1Z5"
                  className="uppercase tabular-nums"
                  maxLength={15}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custPan">PAN</Label>
                <Input
                  id="custPan"
                  value={pan}
                  onChange={(e) => handlePanInput(e.target.value)}
                  placeholder="AAAAA0000A"
                  className="uppercase tabular-nums"
                  maxLength={10}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Payment Terms</Label>
                <Select
                  value={paymentTerms}
                  onChange={setPaymentTerms}
                  options={PAYMENT_TERMS_OPTIONS}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select
                  value={currency}
                  onChange={setCurrency}
                  options={currencies}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="custOpeningBalance">Opening Balance ({currency})</Label>
              <Input
                id="custOpeningBalance"
                type="number"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="0.00"
                className="tabular-nums"
              />
            </div>
          </div>
        )}

        {/* TAB 4: Notes */}
        {activeTab === "notes" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="custNotes">Private Internal Notes</Label>
              <Textarea
                id="custNotes"
                rows={6}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Private notes visible only to organization members (payment habits, contact preferences, special terms)..."
              />
            </div>
          </div>
        )}

        {/* TAB 5: Custom Fields */}
        {activeTab === "custom-fields" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <CustomFieldRenderer
              entity="customer"
              value={customFields}
              onChange={setCustomFields}
            />
          </div>
        )}
      </form>
      </Modal>

      <UpgradePlanModal
        open={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        feature="customer"
      />
    </>
  );
}

export default AddCustomerModal;
