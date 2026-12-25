import { describe, expect, it } from "vitest";

import {
  CREDIT_NOTE_STATUSES,
  ESTIMATE_STATUSES,
  INVOICE_STATUSES,
  buildInvoiceFromEstimate,
  calculateDocumentTotals,
  calculateFinancialDocumentSubtotal,
  calculateInvoiceOutstandingAmount,
  computeDueDateFromPaymentTerms,
  computePaymentTermsFromDates,
  getDocumentSummaryDetails,
  getNextDocumentNumber,
  isDuplicateDocumentNumberError,
  validateFinancialDocumentDates,
  validateFinancialLineItems,
  type EstimateConversionSource,
  type FinancialLineItemInput,
} from "./financialDocuments";
import { formatCurrency } from "./formatters";

const validItems: FinancialLineItemInput[] = [
  {
    id: "estimate-line-1",
    itemId: "item-1",
    itemName: "Consulting",
    description: "Architecture workshop",
    quantity: 2,
    rate: 125,
    amount: 250,
  },
];

describe("financial document statuses", () => {
  it("matches the backend status contracts exactly", () => {
    expect(INVOICE_STATUSES).toEqual(["Draft", "Outstanding", "Paid"]);
    expect(ESTIMATE_STATUSES).toEqual([
      "Draft",
      "Sent",
      "Accepted",
      "Declined",
      "Invoiced",
    ]);
    expect(CREDIT_NOTE_STATUSES).toEqual(["Draft", "Open", "Closed", "Void"]);
  });
});

describe("validateFinancialLineItems", () => {
  it("accepts valid line items", () => {
    expect(validateFinancialLineItems(validItems)).toBeNull();
  });

  it.each([
    ["empty items", []],
    ["blank item name", [{ ...validItems[0], itemName: "   " }]],
    ["zero quantity", [{ ...validItems[0], quantity: 0 }]],
    ["negative rate", [{ ...validItems[0], rate: -1 }]],
    ["non-finite rate", [{ ...validItems[0], rate: Number.NaN }]],
  ])("rejects %s", (_label, items) => {
    expect(validateFinancialLineItems(items as FinancialLineItemInput[])).toEqual(
      expect.any(String),
    );
  });
});

describe("calculateFinancialDocumentSubtotal", () => {
  it("uses persisted line amounts instead of inferring a subtotal from the total", () => {
    expect(
      calculateFinancialDocumentSubtotal([
        { quantity: 1, rate: 1000, amount: 1000 },
        { quantity: 2, rate: 125, amount: 250 },
      ]),
    ).toBe(1250);
  });

  it("falls back to quantity times rate when a persisted line amount is unavailable", () => {
    expect(calculateFinancialDocumentSubtotal([{ quantity: 3, rate: 20 }])).toBe(60);
  });
});

describe("calculateInvoiceOutstandingAmount", () => {
  it("subtracts camel-case and backend snake-case credit applications", () => {
    expect(
      calculateInvoiceOutstandingAmount({
        amount: 1180,
        credit_note_applications: [
          { amount_applied: 75 },
          { amountApplied: 25 },
        ],
      }),
    ).toBe(1080);
  });

  it("prefers an explicit server balance and never returns a negative amount", () => {
    expect(calculateInvoiceOutstandingAmount({ amount: 1180, balanceDue: 400 })).toBe(400);
    expect(
      calculateInvoiceOutstandingAmount({
        amount: 100,
        creditNoteApplications: [{ amountApplied: 125 }],
      }),
    ).toBe(0);
  });
});

describe("validateFinancialDocumentDates", () => {
  it("accepts ordered ISO dates", () => {
    expect(validateFinancialDocumentDates("2026-10-22", "2026-11-22", "Due date")).toBeNull();
  });

  it("rejects an invalid issue date", () => {
    expect(validateFinancialDocumentDates("not-a-date", "2026-11-22", "Due date")).toMatch(
      /date/i,
    );
  });

  it("rejects an invalid end date", () => {
    expect(validateFinancialDocumentDates("2026-10-22", "not-a-date", "Expiry date")).toMatch(
      /expiry date/i,
    );
  });

  it("rejects an end date before the issue date", () => {
    expect(validateFinancialDocumentDates("2026-10-22", "2026-10-21", "Due date")).toMatch(
      /due date/i,
    );
  });
});

describe("buildInvoiceFromEstimate", () => {
  const estimate: EstimateConversionSource = {
    estimateNumber: "EST-0042",
    customerId: "customer-1",
    amount: 270,
    items: validItems,
    referenceNumber: "PO-12",
    billingAddress: "1 Market Road",
    shippingAddress: "2 Delivery Lane",
    terms: "Net 30",
    discountType: "percentage",
    discountValue: 10,
    discountAmount: 25,
    shippingCharges: 10,
    adjustment: 5,
    notes: "Customer requested morning delivery.",
    termsConditions: "Payment due within 30 days.",
    taxPercent: 12,
    taxAmount: 30,
    customFields: { purchaseOrder: "PO-12" },
  };

  it("builds a complete draft invoice while preserving financial data", () => {
    const result = buildInvoiceFromEstimate(estimate, {
      invoiceNumber: "INV-0101",
      date: "2026-10-22",
      dueDate: "2026-11-21",
    });

    expect(result).toEqual({
      invoiceNumber: "INV-0101",
      customerId: "customer-1",
      date: "2026-10-22",
      dueDate: "2026-11-21",
      amount: 270,
      status: "Draft",
      items: validItems,
      referenceNumber: "PO-12",
      billingAddress: "1 Market Road",
      shippingAddress: "2 Delivery Lane",
      terms: "Net 30",
      discountType: "percentage",
      discountValue: 10,
      discountAmount: 25,
      shippingCharges: 10,
      adjustment: 5,
      notes:
        "Converted from Estimate EST-0042.\n\nCustomer requested morning delivery.",
      termsConditions: "Payment due within 30 days.",
      taxPercent: 12,
      taxAmount: 30,
      customFields: { purchaseOrder: "PO-12" },
    });
    expect(result.items[0]).not.toBe(validItems[0]);
  });

  it("rejects an estimate without a customer", () => {
    expect(() =>
      buildInvoiceFromEstimate(
        { ...estimate, customerId: "" },
        { invoiceNumber: "INV-0101", date: "2026-10-22", dueDate: "2026-11-21" },
      ),
    ).toThrow(/customer/i);
  });

  it("rejects reversed invoice dates during conversion", () => {
    expect(() =>
      buildInvoiceFromEstimate(estimate, {
        invoiceNumber: "INV-0101",
        date: "2026-11-21",
        dueDate: "2026-10-22",
      }),
    ).toThrow(/due date/i);
  });

  it("rejects invalid estimate line items during conversion", () => {
    expect(() =>
      buildInvoiceFromEstimate(
        { ...estimate, items: [{ ...validItems[0], quantity: 0 }] },
        { invoiceNumber: "INV-0101", date: "2026-10-22", dueDate: "2026-11-21" },
      ),
    ).toThrow(/quantity/i);
  });
});

describe("isDuplicateDocumentNumberError", () => {
  it("recognizes a 409 response", () => {
    expect(isDuplicateDocumentNumberError({ response: { status: 409 } })).toBe(true);
  });

  it("does not treat other responses as number conflicts", () => {
    expect(isDuplicateDocumentNumberError({ response: { status: 400 } })).toBe(false);
    expect(isDuplicateDocumentNumberError(new Error("network unavailable"))).toBe(false);
  });
});

describe("calculateDocumentTotals", () => {
  it("calculates subtotal, percentage discount, GST, shipping, adjustment, and total per standard accounting principles", () => {
    const result = calculateDocumentTotals({
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discountType: "percentage",
      discountValue: 10,
      taxPercent: 18,
      shippingCharges: 1500,
      adjustment: -250,
    });

    // Subtotal = 119,000 + 6,000 = 125,000
    expect(result.subtotal).toBe(125000);
    // Discount = 10% of 125,000 = 12,500
    expect(result.discountAmount).toBe(12500);
    // Taxable = 125,000 - 12,500 = 112,500
    expect(result.taxableAmount).toBe(112500);
    // GST (18%) = 112,500 * 0.18 = 20,250
    expect(result.taxAmount).toBe(20250);
    expect(result.shippingCharges).toBe(1500);
    expect(result.adjustment).toBe(-250);
    // Total = 112,500 + 20,250 + 1,500 - 250 = 134,000
    expect(result.total).toBe(134000);
  });

  it("calculates fixed discount capped at subtotal", () => {
    const result = calculateDocumentTotals({
      items: [{ quantity: 2, rate: 500, amount: 1000 }],
      discountType: "fixed",
      discountValue: 200,
      taxPercent: 18,
      shippingCharges: 50,
    });

    expect(result.subtotal).toBe(1000);
    expect(result.discountAmount).toBe(200);
    expect(result.taxableAmount).toBe(800);
    expect(result.taxAmount).toBe(144);
    expect(result.total).toBe(994);
  });

  it("caps fixed discount to subtotal if discount exceeds subtotal", () => {
    const result = calculateDocumentTotals({
      items: [{ quantity: 1, rate: 100, amount: 100 }],
      discountType: "fixed",
      discountValue: 250,
      taxPercent: 18,
    });

    expect(result.subtotal).toBe(100);
    expect(result.discountAmount).toBe(100);
    expect(result.taxableAmount).toBe(0);
    expect(result.taxAmount).toBe(0);
    expect(result.total).toBe(0);
  });

  it("handles documents without line items using manualAmount", () => {
    const result = calculateDocumentTotals({
      items: [],
      manualAmount: 5000,
      discountType: "fixed",
      discountValue: 500,
      taxPercent: 18,
      shippingCharges: 100,
    });

    expect(result.subtotal).toBe(5000);
    expect(result.discountAmount).toBe(500);
    expect(result.taxableAmount).toBe(4500);
    expect(result.taxAmount).toBe(810);
    expect(result.total).toBe(5410);
  });

  it("calculates GST accurately on basic amount without charges", () => {
    // ProBake Oven: 1 x 119,000 = 119,000
    // Classic Bakeware: 1 x 6,000 = 6,000
    // Subtotal = 125,000
    // Discount = 500
    // Basic taxable amount = 124,500
    // GST (18%) = 124,500 * 0.18 = 22,410
    // Adjustment = 250
    // Total = 124,500 + 22,410 + 250 = 147,160
    const result = calculateDocumentTotals({
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discountType: "fixed",
      discountValue: 500,
      taxPercent: 18,
      adjustment: 250,
    });

    expect(result.subtotal).toBe(125000);
    expect(result.discountAmount).toBe(500);
    expect(result.taxableAmount).toBe(124500);
    expect(result.taxPercent).toBe(18);
    expect(result.taxAmount).toBe(22410);
    expect(result.shippingCharges).toBe(0);
    expect(result.packagingCharges).toBe(0);
    expect(result.adjustment).toBe(250);
    expect(result.total).toBe(147160);
  });

  it("calculates GST on basic amount when charges are added (without taxing charges)", () => {
    // Basic taxable amount = 124,500
    // GST (18%) on basic amount = 22,410
    // Shipping = 1,500, Packaging = 500
    // Total = 124,500 + 22,410 + 1,500 + 500 = 148,910
    const result = calculateDocumentTotals({
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discountType: "fixed",
      discountValue: 500,
      taxPercent: 18,
      shippingCharges: 1500,
      packagingCharges: 500,
      taxOnCharges: false,
    });

    expect(result.subtotal).toBe(125000);
    expect(result.taxableAmount).toBe(124500);
    expect(result.taxAmount).toBe(22410);
    expect(result.shippingCharges).toBe(1500);
    expect(result.packagingCharges).toBe(500);
    expect(result.total).toBe(148910);
  });

  it("calculates GST with charges included when taxOnCharges is enabled", () => {
    // Basic taxable = 124,500, Charges = 1,500 + 500 = 2,000
    // Taxable base with charges = 126,500
    // GST (18%) = 126,500 * 0.18 = 22,770
    // Total = 126,500 + 22,770 = 149,270
    const result = calculateDocumentTotals({
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discountType: "fixed",
      discountValue: 500,
      taxPercent: 18,
      shippingCharges: 1500,
      packagingCharges: 500,
      taxOnCharges: true,
    });

    expect(result.taxableAmount).toBe(124500);
    expect(result.taxAmount).toBe(22770);
    expect(result.total).toBe(149270);
  });

  it("auto-detects GST rate from line items when document-level taxPercent is omitted", () => {
    const result = calculateDocumentTotals({
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 10000, amount: 10000, taxRate: 18 },
      ],
    });

    expect(result.taxPercent).toBe(18);
    expect(result.taxAmount).toBe(1800);
    expect(result.total).toBe(11800);
  });

  it("calculates mixed per-line GST rates accurately with and without proportional discount allocation", () => {
    const withoutDiscount = calculateDocumentTotals({
      items: [
        { itemName: "Food Item", quantity: 1, rate: 1000, amount: 1000, taxRate: 5 },
        { itemName: "Equipment", quantity: 1, rate: 2000, amount: 2000, taxRate: 18 },
      ],
      taxPercent: 0,
    });

    // 1000 * 5% = 50, 2000 * 18% = 360 => tax = 410, effective rate = 13.67%
    expect(withoutDiscount.subtotal).toBe(3000);
    expect(withoutDiscount.taxAmount).toBe(410);
    expect(withoutDiscount.taxPercent).toBe(13.67);
    expect(withoutDiscount.total).toBe(3410);

    const withDiscount = calculateDocumentTotals({
      items: [
        { itemName: "Food Item", quantity: 1, rate: 1000, amount: 1000, taxRate: 5 },
        { itemName: "Equipment", quantity: 1, rate: 2000, amount: 2000, taxRate: 18 },
      ],
      discountType: "percentage",
      discountValue: 10,
      taxPercent: 0,
    });

    // 10% discount => 900 * 5% = 45, 1800 * 18% = 324 => tax = 369, total = 3069
    expect(withDiscount.subtotal).toBe(3000);
    expect(withDiscount.discountAmount).toBe(300);
    expect(withDiscount.taxableAmount).toBe(2700);
    expect(withDiscount.taxAmount).toBe(369);
    expect(withDiscount.taxPercent).toBe(13.67);
    expect(withDiscount.total).toBe(3069);
  });
});

describe("getDocumentSummaryDetails", () => {
  it("normalizes both snake_case and camelCase fields from backend", () => {
    const doc = {
      estimate_items: [
        { name: "Item A", quantity: "2", rate: "1000", amount: "2000" },
      ],
      discount_type: "percentage",
      discount_value: "5",
      tax_percent: "18",
      shipping_charges: "120",
      packaging_charges: "50",
      adjustment: "-10",
    };

    const summary = getDocumentSummaryDetails(doc);
    expect(summary.subtotal).toBe(2000);
    expect(summary.discountAmount).toBe(100);
    expect(summary.taxableAmount).toBe(1900);
    expect(summary.taxAmount).toBe(342);
    expect(summary.shippingCharges).toBe(120);
    expect(summary.packagingCharges).toBe(50);
    expect(summary.adjustment).toBe(-10);
    expect(summary.roundOff).toBe(-10);
    expect(summary.total).toBe(2402);
  });

  it("calculates GST from tax_percent on basic amount even if tax_amount in DB is null or 0", () => {
    const doc = {
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discount_amount: 500,
      tax_percent: "18",
      tax_amount: null,
      adjustment: 250,
    };

    const summary = getDocumentSummaryDetails(doc);
    expect(summary.subtotal).toBe(125000);
    expect(summary.discountAmount).toBe(500);
    expect(summary.taxableAmount).toBe(124500);
    expect(summary.taxPercent).toBe(18);
    expect(summary.taxAmount).toBe(22410);
    expect(summary.total).toBe(147160);
  });

  it("calculates packaging charges and auto round-off accurately", () => {
    // 3 items from screenshot:
    // Icing palette knife: 2 x 150 = 300
    // Bakeware Pan: 1 x 1200 = 1200
    // Classic Bakeware set: 1 x 6000 = 6000
    // Subtotal = 7500
    // GST 18% = 1350
    // Shipping = 125.50
    // Packaging = 45.25
    // Pre-round = 7500 + 1350 + 125.50 + 45.25 = 9020.75
    // Auto round-off should be +0.25 -> Total = 9021.00
    const result = calculateDocumentTotals({
      items: [
        { quantity: 2, rate: 150, amount: 300 },
        { quantity: 1, rate: 1200, amount: 1200 },
        { quantity: 1, rate: 6000, amount: 6000 },
      ],
      taxPercent: 18,
      shippingCharges: 125.50,
      packagingCharges: 45.25,
      autoRoundOff: true,
    });

    expect(result.subtotal).toBe(7500);
    expect(result.taxAmount).toBe(1350);
    expect(result.shippingCharges).toBe(125.50);
    expect(result.packagingCharges).toBe(45.25);
    expect(result.roundOff).toBe(0.25);
    expect(result.total).toBe(9021);
  });

  it("normalizes other_charges and reconciles persisted invoice total difference", () => {
    // ProBake Oven: 119,000 + Classic Bakeware: 6,000 = 125,000
    // Discount = 500
    // Net = 124,500
    // Persisted doc amount in DB = 124,750 (difference +250)
    const doc = {
      items: [
        { itemName: "ProBake Commercial Convection Oven", quantity: 1, rate: 119000, amount: 119000 },
        { itemName: "Classic Bakeware set (6 pc)", quantity: 1, rate: 6000, amount: 6000 },
      ],
      discount_amount: 500,
      tax_percent: 0,
      amount: 124750,
    };

    const summary = getDocumentSummaryDetails(doc);
    expect(summary.subtotal).toBe(125000);
    expect(summary.discountAmount).toBe(500);
    expect(summary.taxableAmount).toBe(124500);
    expect(summary.taxAmount).toBe(0);
    expect(summary.adjustment).toBe(250);
    expect(summary.total).toBe(124750);
  });

  it("calculates with otherCharges provided explicitly", () => {
    const result = calculateDocumentTotals({
      items: [{ quantity: 1, rate: 1000, amount: 1000 }],
      otherCharges: 150,
      shippingCharges: 50,
    });

    expect(result.subtotal).toBe(1000);
    expect(result.otherCharges).toBe(150);
    expect(result.shippingCharges).toBe(50);
    expect(result.total).toBe(1200);
  });

  describe("getNextDocumentNumber", () => {
    it("returns default fallback number when list is empty", () => {
      expect(getNextDocumentNumber([], "INV-")).toBe("INV-0001");
      expect(getNextDocumentNumber([], "EST-")).toBe("EST-0001");
      expect(getNextDocumentNumber([], "CN-")).toBe("CN-0001");
    });

    it("increments sequential numbers correctly", () => {
      expect(getNextDocumentNumber(["INV-0001", "INV-0002", "INV-0003"], "INV-")).toBe("INV-0004");
      expect(getNextDocumentNumber(["INV-0009"], "INV-")).toBe("INV-0010");
      expect(getNextDocumentNumber(["INV-0099"], "INV-")).toBe("INV-0100");
    });

    it("handles gaps and unordered lists by finding largest", () => {
      expect(getNextDocumentNumber(["INV-0010", "INV-0002", "INV-0005"], "INV-")).toBe("INV-0011");
    });

    it("ignores malformed or null values", () => {
      expect(getNextDocumentNumber([null, undefined, "", "custom-abc", "INV-0042"], "INV-")).toBe("INV-0043");
    });
  });

  describe("computeDueDateFromPaymentTerms", () => {
    it("computes due/expiry date from customer payment terms", () => {
      expect(computeDueDateFromPaymentTerms("2026-11-26", "Due on Receipt")).toBe("2026-11-26");
      expect(computeDueDateFromPaymentTerms("2026-11-01", "Net 15")).toBe("2026-11-16");
      expect(computeDueDateFromPaymentTerms("2026-11-01", "Net 30")).toBe("2026-12-01");
      expect(computeDueDateFromPaymentTerms("2026-11-01", "Net 45")).toBe("2026-12-16");
    });
  });

  describe("computePaymentTermsFromDates", () => {
    it("derives payment terms label from issue date and due date", () => {
      expect(computePaymentTermsFromDates("2026-12-05", "2026-12-05")).toBe("Due on Receipt");
      expect(computePaymentTermsFromDates("2026-12-05", "2026-12-20")).toBe("Net 15");
      expect(computePaymentTermsFromDates("2026-12-05", "2027-01-04")).toBe("Net 30");
      expect(computePaymentTermsFromDates("2026-12-05", "2027-01-19")).toBe("Net 45");
      expect(computePaymentTermsFromDates("", "2027-01-19")).toBeNull();
    });
  });

  describe("formatCurrency 2-decimal precision", () => {
    it("shows 2 decimals by default for INR and USD", () => {
      expect(formatCurrency(200.4, "INR")).toContain(".40");
      expect(formatCurrency(4798.87, "INR")).toContain(".87");
      expect(formatCurrency(100, "INR")).toContain(".00");
      expect(formatCurrency(12.5, "USD")).toContain(".50");
    });
  });

  describe("taxOnCharges and round-off tester scenarios", () => {
    it("matches exact GST and round-off for 26460 + 200.40 shipping at 18% GST", () => {
      const result = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 26460, amount: 26460 }],
        taxPercent: 18,
        shippingCharges: 200.4,
        taxOnCharges: true,
        autoRoundOff: true,
      });
      expect(result.taxAmount).toBe(4798.87);
      expect(result.roundOff).toBe(-0.27);
      expect(result.total).toBe(31459);
    });

    it("matches exact GST and round-off for 203000 + 200.36 shipping + 100.14 packaging at 18% GST", () => {
      const result = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 203000, amount: 203000 }],
        taxPercent: 18,
        shippingCharges: 200.36,
        packagingCharges: 100.14,
        taxOnCharges: true,
        autoRoundOff: true,
      });
      expect(result.taxAmount).toBe(36594.09);
      expect(result.roundOff).toBe(0.41);
      expect(result.total).toBe(239895);
      expect(result.taxableValue).toBe(203300.5);
    });

    it("computes Indian GST Section 15(2)(c) taxableValue including incidental charges when taxOnCharges is true", () => {
      const withTaxOnCharges = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 270900, amount: 270900 }],
        discountType: "percentage",
        discountValue: 5,
        packagingCharges: 100,
        taxPercent: 18,
        taxOnCharges: true,
        autoRoundOff: true,
      });
      expect(withTaxOnCharges.discountAmount).toBe(13545);
      expect(withTaxOnCharges.taxableAmount).toBe(257355);
      expect(withTaxOnCharges.taxableValue).toBe(257455);
      expect(withTaxOnCharges.taxOnCharges).toBe(true);
      expect(withTaxOnCharges.taxAmount).toBe(46341.9);
      expect(withTaxOnCharges.roundOff).toBe(0.1);
      expect(withTaxOnCharges.total).toBe(303797);

      const withoutTaxOnCharges = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 270900, amount: 270900 }],
        discountType: "percentage",
        discountValue: 5,
        packagingCharges: 100,
        taxPercent: 18,
        taxOnCharges: false,
        autoRoundOff: true,
      });
      expect(withoutTaxOnCharges.taxableValue).toBe(257355);
      expect(withoutTaxOnCharges.taxOnCharges).toBe(false);
      expect(withoutTaxOnCharges.taxAmount).toBe(46323.9);
      expect(withoutTaxOnCharges.roundOff).toBe(0.1);
      expect(withoutTaxOnCharges.total).toBe(303779);
    });

    it("applies Indian GST Section 170 half-up rounding to the nearest rupee", () => {
      // Exact .50 rounds UP
      const halfUp = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 100.5, amount: 100.5 }],
        taxPercent: 0,
        autoRoundOff: true,
      });
      expect(halfUp.roundOff).toBe(0.5);
      expect(halfUp.total).toBe(101);

      // .49 rounds DOWN
      const roundDown = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 100.49, amount: 100.49 }],
        taxPercent: 0,
        autoRoundOff: true,
      });
      expect(roundDown.roundOff).toBe(-0.49);
      expect(roundDown.total).toBe(100);
    });
  });

  describe("taxOnCharges inference", () => {
    it("infers taxOnCharges when persisted taxAmount includes shipping and packaging", () => {
      const result = calculateDocumentTotals({
        items: [{ itemId: "item-1", quantity: 1, rate: 1000, amount: 1000 }],
        taxPercent: 18,
        shippingCharges: 100,
        packagingCharges: 50,
        taxAmount: 207, // 18% of (1000 + 100 + 50)
      });
      expect(result.taxAmount).toBe(207);
      expect(result.total).toBe(1357);
    });
  });
});
