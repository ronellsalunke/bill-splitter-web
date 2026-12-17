import { Arbitrary, Effect, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { Paise } from "@/domain/schemas";
import type { Bill } from "@/domain/schemas";
import {
  allocateBillShares,
  calculateOutingSplit,
  normalizeName,
} from "@/domain/split-engine";

const makeBill = (
  overrides: Partial<Bill> &
    Pick<Bill, "id" | "paidBy" | "amountPaidPaise" | "items">
): Bill => ({
  occasion: "Outing",
  createdAt: "2026-12-17T12:00:00.000Z",
  participants: [],
  taxRate: 0,
  serviceCharge: 0,
  ...overrides,
});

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

const PARTICIPANT_POOL = [
  "Asha",
  "Ravi",
  "Neha",
  "Vikram",
  "Priya",
  "Karan",
] as const;

const boundedInt = (minimum: number, maximum: number) =>
  Arbitrary.schema(
    Schema.Int.check(
      Schema.isGreaterThanOrEqualTo(minimum),
      Schema.isLessThanOrEqualTo(maximum)
    )
  );

const participantArb = Arbitrary.schema(Schema.Literals(PARTICIPANT_POOL));

const arbitraryBillItem = Arbitrary.all({
  id: boundedInt(1, 9999).pipe(Arbitrary.map((n) => `item-${n}`)),
  name: boundedInt(1, 50).pipe(Arbitrary.map((n) => `Dish ${n}`)),
  unitPricePaise: boundedInt(0, 500_000).pipe(
    Arbitrary.map((n) => Paise.make(n))
  ),
  quantity: boundedInt(1, 10),
  consumedBy: Arbitrary.array(participantArb, { minLength: 1, maxLength: 6 }),
});

const arbitraryBill: Arbitrary.Arbitrary<Bill> = Arbitrary.all({
  id: boundedInt(1, 9999).pipe(Arbitrary.map((n) => `bill-${n}`)),
  occasion: boundedInt(1, 20).pipe(Arbitrary.map((n) => `Occasion ${n}`)),
  createdAt: Arbitrary.Constant("2026-12-17T12:00:00.000Z"),
  participants: Arbitrary.array(participantArb, { minLength: 0, maxLength: 6 }),
  paidBy: participantArb,
  amountPaidPaise: boundedInt(0, 2_000_000).pipe(
    Arbitrary.map((n) => Paise.make(n))
  ),
  taxRate: boundedInt(0, 28).pipe(Arbitrary.map((n) => n / 100)),
  serviceCharge: boundedInt(0, 15).pipe(Arbitrary.map((n) => n / 100)),
  items: Arbitrary.array(arbitraryBillItem, { minLength: 1, maxLength: 8 }),
});

const arbitraryOuting: Arbitrary.Arbitrary<ReadonlyArray<Bill>> =
  Arbitrary.array(arbitraryBill, { minLength: 0, maxLength: 6 });

const applyCaseVariant = (name: string, variant: number): string => {
  switch (variant % 4) {
    case 0: {
      return name.toLowerCase();
    }
    case 1: {
      return name.toUpperCase();
    }
    case 2: {
      return `${name.slice(0, 1).toUpperCase()}${name.slice(1).toLowerCase()}`;
    }
    default: {
      return name
        .split("")
        .map((ch, idx) => (idx % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase()))
        .join("");
    }
  }
};

const toCanonicalTransfers = (plans: ReturnType<typeof calculateOutingSplit>) =>
  plans.map((plan) => ({
    debtor: normalizeName(plan.debtor),
    totalOwedPaise: plan.totalOwedPaise,
    payments: plan.payments.map((payment) => ({
      to: normalizeName(payment.to),
      amountPaise: payment.amountPaise,
    })),
  }));

describe("split-engine required spec vectors (§5.2)", () => {
  it("Vector 1: simple equal split (₹1,180.00, Asha paid, Asha & Ravi)", () => {
    const bill = makeBill({
      id: "bill-1",
      occasion: "Lunch",
      participants: ["Asha", "Ravi"],
      paidBy: "Asha",
      amountPaidPaise: Paise.make(118_000),
      taxRate: 0.18,
      items: [
        {
          id: "i-1",
          name: "Thali Combo",
          unitPricePaise: Paise.make(50_000),
          quantity: 2,
          consumedBy: ["Asha", "Ravi"],
        },
      ],
    });

    const plans = calculateOutingSplit([bill]);
    expect(plans).toEqual([
      {
        debtor: "Ravi",
        totalOwedPaise: Paise.make(59_000),
        payments: [{ to: "Asha", amountPaise: Paise.make(59_000) }],
        breakdown: [
          {
            billId: "bill-1",
            occasion: "Lunch",
            itemName: "Thali Combo",
            paidBy: "Asha",
            sharePaise: Paise.make(59_000),
          },
        ],
      },
    ]);
  });

  it("Vector 2: discounted bill with penny remainder (10000 paise across 3 equal consumers)", () => {
    const bill = makeBill({
      id: "bill-2",
      occasion: "Coffee",
      participants: ["Asha", "Ravi", "Neha"],
      paidBy: "Asha",
      amountPaidPaise: Paise.make(10_000),
      items: [
        {
          id: "i-1",
          name: "Cold Brew Pitcher",
          unitPricePaise: Paise.make(12_000),
          quantity: 1,
          consumedBy: ["Asha", "Ravi", "Neha"],
        },
      ],
    });

    const allocations = allocateBillShares(bill);
    expect(
      allocations.map((a) => ({
        consumer: a.consumer,
        sharePaise: a.sharePaise,
      }))
    ).toEqual([
      { consumer: "Asha", sharePaise: Paise.make(3334) },
      { consumer: "Ravi", sharePaise: Paise.make(3333) },
      { consumer: "Neha", sharePaise: Paise.make(3333) },
    ]);

    const plans = calculateOutingSplit([bill]);
    expect(plans).toHaveLength(2);
    expect(
      plans.map((p) => ({ debtor: p.debtor, totalOwedPaise: p.totalOwedPaise }))
    ).toEqual([
      { debtor: "Neha", totalOwedPaise: Paise.make(3333) },
      { debtor: "Ravi", totalOwedPaise: Paise.make(3333) },
    ]);
    const totalPaymentsToAsha = plans
      .flatMap((p) => p.payments)
      .reduce((sum, payment) => sum + payment.amountPaise, 0);
    expect(totalPaymentsToAsha).toBe(6666);
  });

  it("Vector 3: proportional unequal items + discount (₹200 Asha + ₹100 Ravi, paid ₹250)", () => {
    const bill = makeBill({
      id: "bill-3",
      occasion: "Dinner",
      participants: ["Asha", "Ravi"],
      paidBy: "Asha",
      amountPaidPaise: Paise.make(25_000),
      items: [
        {
          id: "i-a",
          name: "Item A",
          unitPricePaise: Paise.make(20_000),
          quantity: 1,
          consumedBy: ["Asha"],
        },
        {
          id: "i-b",
          name: "Item B",
          unitPricePaise: Paise.make(10_000),
          quantity: 1,
          consumedBy: ["Ravi"],
        },
      ],
    });

    const allocations = allocateBillShares(bill);
    expect(
      allocations.map((a) => ({
        consumer: a.consumer,
        sharePaise: a.sharePaise,
      }))
    ).toEqual([
      { consumer: "Asha", sharePaise: Paise.make(16_667) },
      { consumer: "Ravi", sharePaise: Paise.make(8333) },
    ]);

    const plans = calculateOutingSplit([bill]);
    expect(plans).toEqual([
      {
        debtor: "Ravi",
        totalOwedPaise: Paise.make(8333),
        payments: [{ to: "Asha", amountPaise: Paise.make(8333) }],
        breakdown: [
          {
            billId: "bill-3",
            occasion: "Dinner",
            itemName: "Item B",
            paidBy: "Asha",
            sharePaise: Paise.make(8333),
          },
        ],
      },
    ]);
  });

  it("Vector 4: zero-debt outing (Asha pays ₹500 for only her own items)", () => {
    const bill = makeBill({
      id: "bill-4",
      occasion: "Solo Lunch",
      participants: ["Asha"],
      paidBy: "Asha",
      amountPaidPaise: Paise.make(50_000),
      items: [
        {
          id: "i-1",
          name: "Biryani",
          unitPricePaise: Paise.make(50_000),
          quantity: 1,
          consumedBy: ["Asha"],
        },
      ],
    });

    expect(calculateOutingSplit([bill])).toEqual([]);
  });

  it("Vector 5: multi-bill netting and case insensitivity preserves first display casing", () => {
    const bill1 = makeBill({
      id: "bill-1",
      occasion: "Cab",
      participants: ["Alice", "Bob"],
      paidBy: "Alice",
      amountPaidPaise: Paise.make(40_000),
      items: [
        {
          id: "i-1",
          name: "Airport Cab",
          unitPricePaise: Paise.make(40_000),
          quantity: 1,
          consumedBy: ["Alice", "Bob"],
        },
      ],
    });

    const bill2 = makeBill({
      id: "bill-2",
      occasion: "Snacks",
      participants: ["bob", "alice"],
      paidBy: "bob",
      amountPaidPaise: Paise.make(10_000),
      items: [
        {
          id: "i-2",
          name: "Samosas",
          unitPricePaise: Paise.make(10_000),
          quantity: 1,
          consumedBy: ["alice", "bob"],
        },
      ],
    });

    const plans = calculateOutingSplit([bill1, bill2]);
    // Alice paid 40000, consumed 20000 + 5000 = 25000 => net +15000
    // Bob paid 10000, consumed 20000 + 5000 = 25000 => net -15000
    expect(plans).toHaveLength(1);
    expect(plans[0].debtor).toBe("Bob");
    expect(plans[0].totalOwedPaise).toBe(Paise.make(15_000));
    expect(plans[0].payments).toEqual([
      { to: "Alice", amountPaise: Paise.make(15_000) },
    ]);
    expect(plans[0].breakdown).toEqual([
      {
        billId: "bill-1",
        occasion: "Cab",
        itemName: "Airport Cab",
        paidBy: "Alice",
        sharePaise: Paise.make(20_000),
      },
      {
        billId: "bill-2",
        occasion: "Snacks",
        itemName: "Samosas",
        paidBy: "Bob",
        sharePaise: Paise.make(5000),
      },
    ]);
  });
});

describe("split-engine edge cases", () => {
  it("returns [] for empty bills list", () => {
    expect(calculateOutingSplit([])).toEqual([]);
  });

  it("returns [] when amountPaidPaise is 0", () => {
    const bill = makeBill({
      id: "bill-zero",
      paidBy: "Asha",
      amountPaidPaise: Paise.make(0),
      items: [
        {
          id: "i-1",
          name: "Complimentary Dessert",
          unitPricePaise: Paise.make(5000),
          quantity: 1,
          consumedBy: ["Asha", "Ravi"],
        },
      ],
    });

    expect(calculateOutingSplit([bill])).toEqual([]);
  });

  it("allocates safely with zero drift when all item prices are 0 but amountPaidPaise > 0", () => {
    const bill = makeBill({
      id: "bill-zero-prices",
      paidBy: "Asha",
      amountPaidPaise: Paise.make(1001),
      items: [
        {
          id: "i-1",
          name: "Cover Charge A",
          unitPricePaise: Paise.make(0),
          quantity: 1,
          consumedBy: ["Asha"],
        },
        {
          id: "i-2",
          name: "Cover Charge B",
          unitPricePaise: Paise.make(0),
          quantity: 2,
          consumedBy: ["Ravi"],
        },
      ],
    });

    const allocations = allocateBillShares(bill);
    expect(allocations.map((a) => a.sharePaise)).toEqual([
      Paise.make(501),
      Paise.make(500),
    ]);
    const plans = calculateOutingSplit([bill]);
    expect(plans).toHaveLength(1);
    expect(plans[0].debtor).toBe("Ravi");
    expect(plans[0].totalOwedPaise).toBe(Paise.make(500));
  });

  it("deduplicates repeated consumer names with different casing inside one item", () => {
    const bill = makeBill({
      id: "bill-dup",
      paidBy: "Alice",
      amountPaidPaise: Paise.make(10_000),
      items: [
        {
          id: "i-1",
          name: "Pizza",
          unitPricePaise: Paise.make(10_000),
          quantity: 1,
          consumedBy: ["Alice", "alice", "ALICE", "Bob"],
        },
      ],
    });

    const allocations = allocateBillShares(bill);
    expect(allocations).toHaveLength(2);
    expect(
      allocations.map((a) => ({
        consumer: a.consumer,
        sharePaise: a.sharePaise,
      }))
    ).toEqual([
      { consumer: "Alice", sharePaise: Paise.make(5000) },
      { consumer: "Bob", sharePaise: Paise.make(5000) },
    ]);
  });

  it("throws RangeError when aggregated balances exceed safe Paise integer range", () => {
    const maxBill = makeBill({
      id: "bill-max-1",
      paidBy: "Alice",
      amountPaidPaise: Paise.make(Number.MAX_SAFE_INTEGER),
      items: [
        {
          id: "i-1",
          name: "Item 1",
          unitPricePaise: Paise.make(100),
          quantity: 1,
          consumedBy: ["Bob"],
        },
      ],
    });
    const extraBill = makeBill({
      id: "bill-max-2",
      paidBy: "Alice",
      amountPaidPaise: Paise.make(1),
      items: [
        {
          id: "i-2",
          name: "Item 2",
          unitPricePaise: Paise.make(1),
          quantity: 1,
          consumedBy: ["Bob"],
        },
      ],
    });

    expect(() => calculateOutingSplit([maxBill, extraBill])).toThrow(
      RangeError
    );
  });
});

describe("split-engine formal property-based verification (effect/Arbitrary)", () => {
  it("Property 1 — Conservation of Paise (Zero Drift) across 250 seeded outings", () => {
    runProperty(
      arbitraryOuting,
      (bills) => {
        let totalPaid = 0n;
        let totalAllocated = 0n;

        for (const bill of bills) {
          totalPaid += BigInt(bill.amountPaidPaise);
          for (const alloc of allocateBillShares(bill)) {
            totalAllocated += BigInt(alloc.sharePaise);
          }
        }

        return totalAllocated === totalPaid;
      },
      202_611,
      250
    );
  });

  it("Property 2 — Settlement Balance Closure across 250 seeded outings", () => {
    runProperty(
      arbitraryOuting,
      (bills) => {
        const expectedNet = new Map<string, bigint>();
        for (const bill of bills) {
          const payerKey = normalizeName(bill.paidBy);
          expectedNet.set(
            payerKey,
            (expectedNet.get(payerKey) ?? 0n) + BigInt(bill.amountPaidPaise)
          );
          for (const alloc of allocateBillShares(bill)) {
            expectedNet.set(
              alloc.canonicalConsumer,
              (expectedNet.get(alloc.canonicalConsumer) ?? 0n) -
                BigInt(alloc.sharePaise)
            );
          }
        }

        const plans = calculateOutingSplit(bills);
        const paymentFlow = new Map<string, bigint>();

        for (const plan of plans) {
          const debtorKey = normalizeName(plan.debtor);
          let planSum = 0n;
          for (const payment of plan.payments) {
            const creditorKey = normalizeName(payment.to);
            const amount = BigInt(payment.amountPaise);
            planSum += amount;
            paymentFlow.set(
              debtorKey,
              (paymentFlow.get(debtorKey) ?? 0n) - amount
            );
            paymentFlow.set(
              creditorKey,
              (paymentFlow.get(creditorKey) ?? 0n) + amount
            );
          }

          if (planSum !== BigInt(plan.totalOwedPaise)) {
            return false;
          }
        }

        const allKeys = new Set([...expectedNet.keys(), ...paymentFlow.keys()]);
        for (const key of allKeys) {
          if ((expectedNet.get(key) ?? 0n) !== (paymentFlow.get(key) ?? 0n)) {
            return false;
          }
        }

        return true;
      },
      202_612,
      250
    );
  });

  it("Property 3 — Strict Positivity & No Self-Transfers across 250 seeded outings", () => {
    runProperty(
      arbitraryOuting,
      (bills) => {
        const plans = calculateOutingSplit(bills);
        for (const plan of plans) {
          if (plan.totalOwedPaise <= 0 || plan.payments.length === 0) {
            return false;
          }
          const debtorKey = normalizeName(plan.debtor);
          for (const payment of plan.payments) {
            if (payment.amountPaise <= 0) {
              return false;
            }
            if (normalizeName(payment.to) === debtorKey) {
              return false;
            }
          }
        }
        return true;
      },
      202_613,
      250
    );
  });

  it("Property 4 — Transaction Count Bound (<= max(0, nonZeroParticipants - 1)) across 250 seeded outings", () => {
    runProperty(
      arbitraryOuting,
      (bills) => {
        const balances = new Map<string, bigint>();
        for (const bill of bills) {
          const payerKey = normalizeName(bill.paidBy);
          balances.set(
            payerKey,
            (balances.get(payerKey) ?? 0n) + BigInt(bill.amountPaidPaise)
          );
          for (const alloc of allocateBillShares(bill)) {
            balances.set(
              alloc.canonicalConsumer,
              (balances.get(alloc.canonicalConsumer) ?? 0n) -
                BigInt(alloc.sharePaise)
            );
          }
        }

        let nonZeroCount = 0;
        for (const balance of balances.values()) {
          if (balance !== 0n) {
            nonZeroCount += 1;
          }
        }

        const plans = calculateOutingSplit(bills);
        const transferCount = plans.reduce(
          (sum, plan) => sum + plan.payments.length,
          0
        );
        const upperBound = Math.max(0, nonZeroCount - 1);
        return transferCount <= upperBound;
      },
      202_614,
      250
    );
  });

  it("Property 5 — Determinism & Case-Insensitivity Invariance across 250 seeded outings", () => {
    const outingWithVariant = Arbitrary.all({
      bills: arbitraryOuting,
      variantSeed: boundedInt(1, 10_000),
    });

    runProperty(
      outingWithVariant,
      ({ bills, variantSeed }) => {
        const first = calculateOutingSplit(bills);
        const second = calculateOutingSplit(bills);
        expect(first).toEqual(second);

        let counter = variantSeed;
        const nextCase = (name: string): string => {
          counter += 1;
          return applyCaseVariant(name, counter);
        };

        const recasedBills: Array<Bill> = bills.map((bill) => ({
          ...bill,
          participants: bill.participants.map(nextCase),
          paidBy: nextCase(bill.paidBy),
          items: bill.items.map((item) => ({
            ...item,
            consumedBy: item.consumedBy.map(nextCase),
          })),
        }));

        const recasedPlans = calculateOutingSplit(recasedBills);

        expect(toCanonicalTransfers(recasedPlans)).toEqual(
          toCanonicalTransfers(first)
        );
        return true;
      },
      202_615,
      250
    );
  });

  it("Property 6 — Largest Remainder Fairness Bound ([floor(exact), ceil(exact)]) across 250 seeded bills", () => {
    runProperty(
      arbitraryBill,
      (bill) => {
        const allocations = allocateBillShares(bill);

        const itemMeta = bill.items.map((item) => {
          const uniqueConsumers = new Set<string>();
          for (const raw of item.consumedBy) {
            const key = normalizeName(raw);
            if (key.length > 0) {
              uniqueConsumers.add(key);
            }
          }
          return {
            lineWeight: BigInt(item.unitPricePaise) * BigInt(item.quantity),
            consumerCount: BigInt(uniqueConsumers.size),
          };
        });

        let totalWeight = 0n;
        for (const meta of itemMeta) {
          if (meta.consumerCount > 0n) {
            totalWeight += meta.lineWeight;
          }
        }
        const eligibleItemCount = BigInt(
          itemMeta.filter((meta) => meta.consumerCount > 0n).length
        );
        const useEqualWeights = totalWeight === 0n;
        const effectiveTotalWeight = useEqualWeights
          ? eligibleItemCount
          : totalWeight;
        const amountPaid = BigInt(bill.amountPaidPaise);

        for (const alloc of allocations) {
          const meta = itemMeta[alloc.itemIndex];
          const weight = useEqualWeights ? 1n : meta.lineWeight;
          const num = amountPaid * weight;
          const den = effectiveTotalWeight * meta.consumerCount;
          const share = BigInt(alloc.sharePaise);

          // Exact BigInt check for floor(num/den) <= share <= ceil(num/den)
          const withinUpperBound = share * den <= num + den - 1n;
          const withinLowerBound = (share + 1n) * den > num;
          if (!(withinUpperBound && withinLowerBound)) {
            return false;
          }
        }

        return true;
      },
      202_616,
      250
    );
  });
});
