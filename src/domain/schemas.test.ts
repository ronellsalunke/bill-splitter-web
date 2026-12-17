import { Arbitrary, Effect, Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  BillFormToDomain,
  BillFormValuesSchema,
  BillItemSchema,
  BillSchema,
  createEmptyBillFormValues,
  OCRBillResponseToDraft,
  Paise,
  PercentStringToRate,
  RupeeStringToPaise,
} from "@/domain/schemas";
import type { Bill, BillFormValues } from "@/domain/schemas";

const decodePaise = Schema.decodeUnknownSync(Paise);
const decodeRupeeString = Schema.decodeUnknownSync(RupeeStringToPaise);
const encodeRupeeString = Schema.encodeSync(RupeeStringToPaise);
const decodePercentRate = Schema.decodeUnknownSync(PercentStringToRate);
const encodePercentRate = Schema.encodeSync(PercentStringToRate);
const decodeBillItem = Schema.decodeUnknownSync(BillItemSchema);
const decodeBill = Schema.decodeUnknownSync(BillSchema);
const decodeBillForm = Schema.decodeUnknownSync(BillFormToDomain);
const encodeBillForm = Schema.encodeSync(BillFormToDomain);
const decodeOcrDraft = Schema.decodeUnknownSync(OCRBillResponseToDraft);
const BillFormStandardSchema = Schema.toStandardSchemaV1(BillFormValuesSchema);
const BillJsonSchema = Schema.fromJsonString(BillSchema);
const decodeBillJson = Schema.decodeUnknownSync(BillJsonSchema);
const encodeBillJson = Schema.encodeSync(BillJsonSchema);

const runProperty = <A>(
  arb: Arbitrary.Arbitrary<A>,
  predicate: (value: A) => boolean,
  seed: number,
  runs = 250
): void => {
  const result = Effect.runSync(
    Arbitrary.checkEffect(arb, predicate, { runs, seed })
  );
  expect(result._tag, Arbitrary.formatCheckFailure(result)).toBe("Passed");
};

describe("Paise schema", () => {
  it("accepts non-negative safe integers", () => {
    expect(decodePaise(0)).toBe(0);
    expect(decodePaise(1)).toBe(1);
    expect(decodePaise(12_050)).toBe(12_050);
    expect(decodePaise(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("rejects negative, fractional, non-finite, and non-numeric values", () => {
    for (const invalid of [
      -1,
      -100,
      12.5,
      Number.NaN,
      Infinity,
      -Infinity,
      "100",
      null,
    ]) {
      expect(() => decodePaise(invalid)).toThrow();
    }
  });
});

describe("RupeeStringToPaise schema", () => {
  it("decodes valid rupee strings with exact integer arithmetic", () => {
    expect(decodeRupeeString("120.50")).toBe(12_050);
    expect(decodeRupeeString("120")).toBe(12_000);
    expect(decodeRupeeString("0.05")).toBe(5);
    expect(decodeRupeeString("120.5")).toBe(12_050);
    expect(decodeRupeeString("0")).toBe(0);
    expect(decodeRupeeString("0.00")).toBe(0);
    expect(decodeRupeeString("  42.10  ")).toBe(4210);
  });

  it("avoids IEEE-754 float drift on tricky decimal amounts", () => {
    expect(decodeRupeeString("19.99")).toBe(1999);
    expect(decodeRupeeString("0.29")).toBe(29);
    expect(decodeRupeeString("0.57")).toBe(57);
    expect(decodeRupeeString("1.15")).toBe(115);
    expect(decodeRupeeString("18.99")).toBe(1899);
  });

  it("encodes Paise to canonical two-decimal rupee strings", () => {
    expect(encodeRupeeString(Paise.make(0))).toBe("0.00");
    expect(encodeRupeeString(Paise.make(5))).toBe("0.05");
    expect(encodeRupeeString(Paise.make(12_050))).toBe("120.50");
    expect(encodeRupeeString(Paise.make(1999))).toBe("19.99");
    expect(encodeRupeeString(Paise.make(Number.MAX_SAFE_INTEGER))).toBe(
      "90071992547409.91"
    );
  });

  it("rejects invalid, negative, 3+-decimal, and overflowing strings", () => {
    const invalidInputs = [
      "",
      "   ",
      "-1",
      "-0.01",
      "1.234",
      "0.001",
      "abc",
      "12.",
      ".50",
      "12..34",
      "1e2",
      "+10",
      "NaN",
      "Infinity",
      "99999999999999999999.99",
    ];

    for (const input of invalidInputs) {
      expect(() => decodeRupeeString(input)).toThrow();
    }
  });
});

describe("BillItemSchema and BillSchema", () => {
  const validItem = {
    id: "item-1",
    name: "Masala Dosa",
    unitPricePaise: 15_000,
    quantity: 2,
    consumedBy: ["Asha", "Ravi"],
  };

  const validBill = {
    id: "bill-1",
    occasion: "Dinner",
    createdAt: "2026-12-17T18:00:00.000Z",
    participants: ["Asha", "Ravi"],
    paidBy: "Asha",
    amountPaidPaise: 30_000,
    taxRate: 0.05,
    serviceCharge: 0.1,
    items: [validItem],
  };

  it("decodes valid BillItem and Bill records", () => {
    expect(decodeBillItem(validItem)).toEqual(validItem);
    expect(decodeBill(validBill)).toEqual(validBill);
  });

  it("rejects invalid BillItem constraints", () => {
    expect(() => decodeBillItem({ ...validItem, quantity: 0 })).toThrow();
    expect(() => decodeBillItem({ ...validItem, quantity: 1.5 })).toThrow();
    expect(() =>
      decodeBillItem({ ...validItem, unitPricePaise: -1 })
    ).toThrow();
    expect(() => decodeBillItem({ ...validItem, consumedBy: [] })).toThrow();
    expect(() => decodeBillItem({ ...validItem, consumedBy: [""] })).toThrow();
    expect(() =>
      decodeBillItem({ ...validItem, consumedBy: [" Alice"] })
    ).toThrow();
  });

  it("rejects invalid Bill constraints", () => {
    expect(() => decodeBill({ ...validBill, paidBy: "" })).toThrow();
    expect(() => decodeBill({ ...validBill, paidBy: "   " })).toThrow();
    expect(() => decodeBill({ ...validBill, paidBy: " Asha" })).toThrow();
    expect(() => decodeBill({ ...validBill, items: [] })).toThrow();
    expect(() => decodeBill({ ...validBill, taxRate: -0.01 })).toThrow();
    expect(() => decodeBill({ ...validBill, taxRate: 1.01 })).toThrow();
    expect(() =>
      decodeBill({ ...validBill, serviceCharge: Number.NaN })
    ).toThrow();
    expect(() =>
      decodeBill({ ...validBill, serviceCharge: Infinity })
    ).toThrow();
    expect(() => decodeBill({ ...validBill, serviceCharge: 1.5 })).toThrow();
  });
});

describe("Schema formal property-based tests (effect/Arbitrary)", () => {
  it("satisfies bijective Paise <-> RupeeStringToPaise round-trip across 250 runs", () => {
    const paiseArb = Arbitrary.schema(Paise);
    runProperty(
      paiseArb,
      (paise) => {
        const encoded = encodeRupeeString(paise);
        const decoded = decodeRupeeString(encoded);
        return decoded === paise && /^\d+\.\d{2}$/u.test(encoded);
      },
      202_601,
      250
    );
  });

  it("satisfies lossless Schema.fromJsonString(BillSchema) round-trip across 250 runs", () => {
    const billArb = Arbitrary.schema(BillSchema);
    runProperty(
      billArb,
      (bill) => {
        const json = encodeBillJson(bill);
        const roundTripped = decodeBillJson(json);
        // Normalize -0 to +0 for JSON comparison since JSON does not preserve -0
        const normalizedInput = {
          ...bill,
          taxRate: bill.taxRate === 0 ? 0 : bill.taxRate,
          serviceCharge: bill.serviceCharge === 0 ? 0 : bill.serviceCharge,
        };
        expect(roundTripped).toEqual(normalizedInput);
        return true;
      },
      202_602,
      250
    );
  });

  it("satisfies lossless PercentStringToRate round-trip across 250 runs", () => {
    const rateArb = Arbitrary.map(
      Arbitrary.schema(
        Schema.Int.check(Schema.isBetween({ maximum: 1_000_000, minimum: 0 }))
      ),
      (scaled) => scaled / 1_000_000
    );

    runProperty(
      rateArb,
      (rate) => {
        const encoded = encodePercentRate(rate);
        const decoded = decodePercentRate(encoded);
        return decoded === rate && /^\d+(?:\.\d{1,4})?$/u.test(encoded);
      },
      202_603,
      250
    );
  });

  it("satisfies lossless BillFormToDomain round-trip across 250 runs", () => {
    const TrimmedNonEmpty = Schema.String.check(
      Schema.isTrimmed(),
      Schema.isNonEmpty()
    );
    const TrimmedString = Schema.String.check(Schema.isTrimmed());
    const ScaledRateInt = Schema.Int.check(
      Schema.isBetween({ maximum: 1_000_000, minimum: 0 })
    );

    const FormCompatibleBillArb = Arbitrary.map(
      Arbitrary.schema(
        Schema.Struct({
          amountPaidPaise: Paise,
          createdAt: Schema.String,
          id: Schema.String,
          items: Schema.Array(
            Schema.Struct({
              consumedBy: Schema.Array(TrimmedNonEmpty).check(
                Schema.isMinLength(1)
              ),
              id: Schema.String,
              name: TrimmedNonEmpty,
              quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
              unitPricePaise: Paise,
            })
          ).check(Schema.isMinLength(1)),
          occasion: TrimmedString,
          paidBy: TrimmedNonEmpty,
          participants: Schema.Array(TrimmedNonEmpty),
          serviceChargeScaled: ScaledRateInt,
          taxRateScaled: ScaledRateInt,
        })
      ),
      ({ serviceChargeScaled, taxRateScaled, ...rest }): Bill => ({
        ...rest,
        serviceCharge: serviceChargeScaled / 1_000_000,
        taxRate: taxRateScaled / 1_000_000,
      })
    );

    runProperty(
      FormCompatibleBillArb,
      (bill) => {
        const encoded = encodeBillForm(bill);
        const decoded = decodeBillForm(encoded);
        expect(decoded).toEqual(bill);
        return true;
      },
      202_604,
      250
    );
  });
});

describe("PercentStringToRate schema", () => {
  it("decodes valid percent strings to fractional rates", () => {
    expect(decodePercentRate("")).toBe(0);
    expect(decodePercentRate("   ")).toBe(0);
    expect(decodePercentRate("0")).toBe(0);
    expect(decodePercentRate("5")).toBe(0.05);
    expect(decodePercentRate("12.5")).toBe(0.125);
    expect(decodePercentRate("14")).toBe(0.14);
    expect(decodePercentRate("100")).toBe(1);
    expect(decodePercentRate("100.0000")).toBe(1);
    expect(decodePercentRate("0.0001")).toBe(1e-6);
  });

  it("encodes fractional rates to clean percent strings without float noise", () => {
    expect(encodePercentRate(0)).toBe("0");
    expect(encodePercentRate(0.05)).toBe("5");
    expect(encodePercentRate(0.14)).toBe("14");
    expect(encodePercentRate(0.125)).toBe("12.5");
    expect(encodePercentRate(0.0755)).toBe("7.55");
    expect(encodePercentRate(1e-6)).toBe("0.0001");
    expect(encodePercentRate(1)).toBe("100");
  });

  it("rejects negative, > 100, and malformed percent strings", () => {
    for (const invalid of [
      "-1",
      "-0.5",
      "100.0001",
      "101",
      "12.",
      ".5",
      "abc",
      "12.12345",
      "1e2",
      "+5",
    ]) {
      expect(() => decodePercentRate(invalid)).toThrow();
    }
  });
});

describe("BillFormValuesSchema (Standard Schema V1) and BillFormToDomain", () => {
  const validItemDraft = {
    consumedBy: ["Alice", "Bob"],
    id: "item-1",
    name: "Masala Dosa",
    price: "600",
    quantity: 2,
  };

  const validDraft: BillFormValues = {
    amountPaid: "1260.00",
    createdAt: "2026-12-17T18:00:00.000Z",
    id: "bill-1",
    items: [validItemDraft],
    occasion: "Dinner at Cafe",
    paidBy: "Alice",
    participants: ["Alice", "Bob"],
    serviceChargePercent: "",
    taxRatePercent: "5",
  };

  it("validates valid drafts via Standard Schema V1", () => {
    const result = BillFormStandardSchema["~standard"].validate(validDraft);
    expect("value" in result).toBe(true);
    if ("value" in result) {
      expect(result.value).toEqual(validDraft);
    }
  });

  it("reports issues for invalid drafts via Standard Schema V1", () => {
    const invalidCases: Array<BillFormValues> = [
      { ...validDraft, paidBy: "" },
      { ...validDraft, paidBy: "   " },
      { ...validDraft, amountPaid: "12." },
      { ...validDraft, amountPaid: "-5" },
      { ...validDraft, taxRatePercent: "-5" },
      { ...validDraft, taxRatePercent: "12." },
      { ...validDraft, serviceChargePercent: "101" },
      { ...validDraft, items: [] },
      {
        ...validDraft,
        items: [{ ...validItemDraft, name: "   " }],
      },
      {
        ...validDraft,
        items: [{ ...validItemDraft, price: "12." }],
      },
      {
        ...validDraft,
        items: [{ ...validItemDraft, quantity: 0 }],
      },
      {
        ...validDraft,
        items: [{ ...validItemDraft, consumedBy: [] }],
      },
    ];

    for (const draft of invalidCases) {
      const result = BillFormStandardSchema["~standard"].validate(draft);
      expect("issues" in result && result.issues !== undefined).toBe(true);
    }
  });

  it("decodes BillFormValues to Bill and trims strings while preserving IDs", () => {
    const decoded = decodeBillForm({
      ...validDraft,
      items: [
        {
          ...validItemDraft,
          consumedBy: [" Alice ", " Bob "],
          name: "  Masala Dosa  ",
          price: " 600.50 ",
        },
      ],
      occasion: "  Dinner at Cafe  ",
      paidBy: "  Alice  ",
      participants: [" Alice ", "  ", " Bob "],
      taxRatePercent: "14",
    });

    expect(decoded).toEqual({
      amountPaidPaise: Paise.make(126_000),
      createdAt: "2026-12-17T18:00:00.000Z",
      id: "bill-1",
      items: [
        {
          consumedBy: ["Alice", "Bob"],
          id: "item-1",
          name: "Masala Dosa",
          quantity: 2,
          unitPricePaise: Paise.make(60_050),
        },
      ],
      occasion: "Dinner at Cafe",
      paidBy: "Alice",
      participants: ["Alice", "Bob"],
      serviceCharge: 0,
      taxRate: 0.14,
    });
  });

  it("creates empty bill form values with unique UUIDs and deduplicated participants", () => {
    const first = createEmptyBillFormValues([
      " Alice ",
      "bob",
      "ALICE",
      "  ",
      "Charlie",
    ]);
    const second = createEmptyBillFormValues();

    expect(first.id).not.toBe(second.id);
    expect(first.items[0]?.id).not.toBe(second.items[0]?.id);
    expect(first.participants).toEqual(["Alice", "bob", "Charlie"]);
    expect(first.items[0]?.consumedBy).toEqual(["Alice", "bob", "Charlie"]);
    expect(second.participants).toEqual([]);
    expect(second.paidBy).toBe("");
    expect(second.items).toHaveLength(1);
  });

  it("round-trips an existing multi-item bill losslessly through BillFormToDomain", () => {
    const existingBill: Bill = {
      amountPaidPaise: Paise.make(142_575),
      createdAt: "2026-12-17T18:30:00.000Z",
      id: "bill-edit-1",
      items: [
        {
          consumedBy: ["Alice", "Bob", "Charlie"],
          id: "item-edit-1",
          name: "Margherita Pizza",
          quantity: 2,
          unitPricePaise: Paise.make(45_005),
        },
        {
          consumedBy: ["Bob"],
          id: "item-edit-2",
          name: "Iced Coffee",
          quantity: 1,
          unitPricePaise: Paise.make(18_050),
        },
      ],
      occasion: "Friday Dinner",
      paidBy: "Alice",
      participants: ["Alice", "Bob", "Charlie"],
      serviceCharge: 0.125,
      taxRate: 0.05,
    };

    const formValues = encodeBillForm(existingBill);
    expect(formValues).toEqual({
      amountPaid: "1425.75",
      createdAt: "2026-12-17T18:30:00.000Z",
      id: "bill-edit-1",
      items: [
        {
          consumedBy: ["Alice", "Bob", "Charlie"],
          id: "item-edit-1",
          name: "Margherita Pizza",
          price: "450.05",
          quantity: 2,
        },
        {
          consumedBy: ["Bob"],
          id: "item-edit-2",
          name: "Iced Coffee",
          price: "180.50",
          quantity: 1,
        },
      ],
      occasion: "Friday Dinner",
      paidBy: "Alice",
      participants: ["Alice", "Bob", "Charlie"],
      serviceChargePercent: "12.5",
      taxRatePercent: "5",
    });

    const roundTripped = decodeBillForm(formValues);
    expect(roundTripped).toEqual(existingBill);
  });

  it("preserves paidBy and consumers not listed in participants on edit round-trip", () => {
    const legacyBill: Bill = {
      amountPaidPaise: Paise.make(50_000),
      createdAt: "2026-12-17T19:00:00.000Z",
      id: "bill-edit-edge",
      items: [
        {
          consumedBy: ["Alice", "Guest"],
          id: "item-edge-1",
          name: "Shared Platter",
          quantity: 1,
          unitPricePaise: Paise.make(50_000),
        },
      ],
      occasion: "",
      paidBy: "ExternalPayer",
      participants: ["Alice"],
      serviceCharge: 0,
      taxRate: 0,
    };

    const formValues = encodeBillForm(legacyBill);
    const roundTripped = decodeBillForm(formValues);
    expect(roundTripped).toEqual(legacyBill);
  });
});

describe("OCRBillResponseToDraft schema", () => {
  it("decodes valid snake_case OCR responses into branded camelCase drafts", () => {
    const draft = decodeOcrDraft({
      amount_paid: 189.99,
      items: [
        { name: "  Latte  ", price: 180.5, quantity: 1 },
        { name: "Croissant", price: 95.25, quantity: 2 },
      ],
      service_charge: 0.1,
      tax_rate: 0.05,
    });

    expect(draft).toEqual({
      amountPaidPaise: Paise.make(18_999),
      items: [
        {
          name: "Latte",
          quantity: 1,
          unitPricePaise: Paise.make(18_050),
        },
        {
          name: "Croissant",
          quantity: 2,
          unitPricePaise: Paise.make(9525),
        },
      ],
      serviceCharge: 0.1,
      taxRate: 0.05,
    });
  });

  it("allows empty items and zero amounts permissively", () => {
    const draft = decodeOcrDraft({
      amount_paid: 0,
      items: [],
      service_charge: 0,
      tax_rate: 0,
    });

    expect(draft).toEqual({
      amountPaidPaise: Paise.make(0),
      items: [],
      serviceCharge: 0,
      taxRate: 0,
    });
  });

  it("clamps permissive out-of-range rates (> 1) to 1 and rounds decimal paise safely", () => {
    const draft = decodeOcrDraft({
      amount_paid: 19.995,
      items: [
        { name: "Water", price: 0.29, quantity: 1 },
        { name: "Mint", price: 1.005, quantity: 1 },
        { name: "No double round", price: Number("1.0049999"), quantity: 1 },
        { name: "Tiny", price: 1e-7, quantity: 1 },
      ],
      service_charge: 1.5,
      tax_rate: 2,
    });

    expect(draft).toEqual({
      amountPaidPaise: Paise.make(2000),
      items: [
        {
          name: "Water",
          quantity: 1,
          unitPricePaise: Paise.make(29),
        },
        {
          name: "Mint",
          quantity: 1,
          unitPricePaise: Paise.make(101),
        },
        {
          name: "No double round",
          quantity: 1,
          unitPricePaise: Paise.make(100),
        },
        {
          name: "Tiny",
          quantity: 1,
          unitPricePaise: Paise.make(0),
        },
      ],
      serviceCharge: 1,
      taxRate: 1,
    });
  });

  it("rejects negative amounts, non-finite numbers, invalid quantities, and malformed payloads", () => {
    const invalidPayloads: ReadonlyArray<unknown> = [
      null,
      {},
      { amount_paid: -1, items: [], service_charge: 0, tax_rate: 0 },
      { amount_paid: Number.NaN, items: [], service_charge: 0, tax_rate: 0 },
      { amount_paid: 100, items: [], service_charge: -0.1, tax_rate: 0 },
      { amount_paid: 100, items: [], service_charge: 0, tax_rate: -0.05 },
      {
        amount_paid: 100,
        items: [{ name: "Tea", price: -10, quantity: 1 }],
        service_charge: 0,
        tax_rate: 0,
      },
      {
        amount_paid: 100,
        items: [{ name: "Tea", price: 10, quantity: 0 }],
        service_charge: 0,
        tax_rate: 0,
      },
      {
        amount_paid: 100,
        items: [{ name: "Tea", price: 10, quantity: 1.5 }],
        service_charge: 0,
        tax_rate: 0,
      },
    ];

    for (const payload of invalidPayloads) {
      expect(() => decodeOcrDraft(payload)).toThrow();
    }
  });
});
