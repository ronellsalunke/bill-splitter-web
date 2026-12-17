import { Arbitrary, Effect, Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  BillItemSchema,
  BillSchema,
  Paise,
  RupeeStringToPaise,
} from "@/domain/schemas";

const decodePaise = Schema.decodeUnknownSync(Paise);
const decodeRupeeString = Schema.decodeUnknownSync(RupeeStringToPaise);
const encodeRupeeString = Schema.encodeSync(RupeeStringToPaise);
const decodeBillItem = Schema.decodeUnknownSync(BillItemSchema);
const decodeBill = Schema.decodeUnknownSync(BillSchema);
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
    expect(() =>
      decodeBill({ ...validBill, serviceCharge: Number.NaN })
    ).toThrow();
    expect(() =>
      decodeBill({ ...validBill, serviceCharge: Infinity })
    ).toThrow();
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
});
