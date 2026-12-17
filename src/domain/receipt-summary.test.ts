import { Arbitrary, Effect, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { calculateReceiptSummary } from "@/domain/receipt-summary";
import { Paise, RupeeStringToPaise, SignedPaise } from "@/domain/schemas";

const encodeRupee = Schema.encodeSync(RupeeStringToPaise);

const boundedInt = (minimum: number, maximum: number) =>
  Arbitrary.schema(
    Schema.Int.check(
      Schema.isGreaterThanOrEqualTo(minimum),
      Schema.isLessThanOrEqualTo(maximum)
    )
  );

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

describe("calculateReceiptSummary", () => {
  it("computes subtotal, tax, service, calculated total, and zero delta for exact match", () => {
    const summary = calculateReceiptSummary({
      items: [
        { price: "600", quantity: 1 },
        { price: "200", quantity: 3 },
      ],
      taxRatePercent: "5",
      serviceChargePercent: "0",
      amountPaid: "1260",
    });

    expect(summary).toEqual({
      subtotalPaise: Paise.make(120_000),
      taxPaise: Paise.make(6000),
      servicePaise: Paise.make(0),
      calculatedTotalPaise: Paise.make(126_000),
      amountPaidPaise: Paise.make(126_000),
      deltaPaise: SignedPaise.make(0),
      isOverflow: false,
    });
  });

  it("computes tax and service independently on subtotal (subtotal * (1 + tax + service))", () => {
    const summary = calculateReceiptSummary({
      items: [{ price: "1000", quantity: 1 }],
      taxRatePercent: "18",
      serviceChargePercent: "10",
      amountPaid: "1280",
    });

    expect(summary).toEqual({
      subtotalPaise: Paise.make(100_000),
      taxPaise: Paise.make(18_000),
      servicePaise: Paise.make(10_000),
      calculatedTotalPaise: Paise.make(128_000),
      amountPaidPaise: Paise.make(128_000),
      deltaPaise: SignedPaise.make(0),
      isOverflow: false,
    });
  });

  it("detects implicit discount (negative delta) and tip/surcharge (positive delta)", () => {
    const discounted = calculateReceiptSummary({
      items: [{ price: "500", quantity: 2 }],
      taxRatePercent: "5",
      serviceChargePercent: "",
      amountPaid: "950.50",
    });

    expect(discounted.calculatedTotalPaise).toBe(Paise.make(105_000));
    expect(discounted.amountPaidPaise).toBe(Paise.make(95_050));
    expect(discounted.deltaPaise).toBe(-9950);

    const tipped = calculateReceiptSummary({
      items: [{ price: "500", quantity: 2 }],
      taxRatePercent: "5",
      serviceChargePercent: "",
      amountPaid: "1100",
    });

    expect(tipped.deltaPaise).toBe(5000);
  });

  it("handles blank and in-progress decimal strings gracefully without throwing", () => {
    const summary = calculateReceiptSummary({
      items: [
        { price: "12.", quantity: 2 },
        { price: "19.99", quantity: 3 },
        { price: "abc", quantity: 1 },
        { price: "100", quantity: 0 },
      ],
      taxRatePercent: "invalid",
      serviceChargePercent: "2.5",
      amountPaid: "",
    });

    expect(summary).toEqual({
      subtotalPaise: Paise.make(5997),
      taxPaise: Paise.make(0),
      servicePaise: Paise.make(150),
      calculatedTotalPaise: Paise.make(6147),
      amountPaidPaise: null,
      deltaPaise: null,
      isOverflow: false,
    });
  });

  it("flags overflow explicitly instead of silently clamping totals", () => {
    const summary = calculateReceiptSummary({
      items: [{ price: "50000000000000", quantity: 1 }],
      taxRatePercent: "100",
      serviceChargePercent: "0",
      amountPaid: "50000000000000",
    });

    expect(summary.isOverflow).toBe(true);
    expect(summary.deltaPaise).toBeNull();
    expect(summary.calculatedTotalPaise).toBe(Paise.make(0));
    expect(summary.amountPaidPaise).toBe(Paise.make(5_000_000_000_000_000));
  });

  it("avoids floating-point drift on decimal prices and half-up rounding", () => {
    const summary = calculateReceiptSummary({
      items: [
        { price: "0.10", quantity: 1 },
        { price: "0.20", quantity: 1 },
        { price: "19.99", quantity: 1 },
      ],
      taxRatePercent: "5",
      serviceChargePercent: "0",
      amountPaid: "21.30",
    });

    // subtotal = 10 + 20 + 1999 = 2029 paise
    // tax = round(2029 * 0.05) = round(101.45) = 101 paise
    // total = 2130 paise
    expect(summary.subtotalPaise).toBe(Paise.make(2029));
    expect(summary.taxPaise).toBe(Paise.make(101));
    expect(summary.calculatedTotalPaise).toBe(Paise.make(2130));
    expect(summary.deltaPaise).toBe(0);
  });

  it("property: calculatedTotalPaise === subtotalPaise + taxPaise + servicePaise and all totals are non-negative", () => {
    const arbitraryItem = Arbitrary.all({
      price: boundedInt(0, 500_000).pipe(
        Arbitrary.map((paise) => encodeRupee(Paise.make(paise)))
      ),
      quantity: boundedInt(1, 20),
    });

    const arbitraryPercent = boundedInt(0, 100_000).pipe(
      Arbitrary.map((scaled) => (scaled / 1000).toString())
    );

    const arbitraryInput = Arbitrary.all({
      items: Arbitrary.array(arbitraryItem, { minLength: 0, maxLength: 10 }),
      taxRatePercent: arbitraryPercent,
      serviceChargePercent: arbitraryPercent,
      amountPaid: boundedInt(0, 5_000_000).pipe(
        Arbitrary.map((paise) => encodeRupee(Paise.make(paise)))
      ),
    });

    runProperty(
      arbitraryInput,
      (input) => {
        const summary = calculateReceiptSummary(input);
        return (
          summary.subtotalPaise >= 0 &&
          summary.taxPaise >= 0 &&
          summary.servicePaise >= 0 &&
          summary.calculatedTotalPaise >= 0 &&
          summary.calculatedTotalPaise ===
            summary.subtotalPaise + summary.taxPaise + summary.servicePaise &&
          summary.amountPaidPaise !== null &&
          summary.deltaPaise ===
            summary.amountPaidPaise - summary.calculatedTotalPaise
        );
      },
      20_260_418
    );
  });
});
