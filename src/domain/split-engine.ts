import { Paise } from "@/domain/schemas";
import type { Bill, ItemShare, Payment, PaymentPlan } from "@/domain/schemas";

export interface BillShareAllocation {
  readonly itemIndex: number;
  readonly itemName: string;
  readonly consumer: string;
  readonly canonicalConsumer: string;
  readonly sharePaise: Paise;
}

interface CanonicalConsumer {
  readonly canonical: string;
  readonly display: string;
}

interface EligibleItem {
  readonly itemIndex: number;
  readonly itemName: string;
  readonly lineWeight: bigint;
  readonly consumers: ReadonlyArray<CanonicalConsumer>;
}

interface RawShareEntry {
  readonly itemIndex: number;
  readonly itemName: string;
  readonly consumer: string;
  readonly canonicalConsumer: string;
  readonly base: bigint;
  readonly remainder: bigint;
  readonly denominator: bigint;
}

interface SettlementParticipant {
  readonly canonical: string;
  readonly display: string;
  readonly total: bigint;
  remaining: bigint;
}

export const normalizeName = (name: string): string =>
  name.trim().toLowerCase();

const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);

const bigintToPaise = (value: bigint): Paise => {
  if (value < 0n || value > MAX_SAFE_PAISE) {
    throw new RangeError(
      `Amount ${value.toString()} exceeds representable Paise range [0, ${MAX_SAFE_PAISE.toString()}]`
    );
  }
  return Paise.make(Number(value));
};

const compareStrings = (a: string, b: string): number => {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
};

const registerDisplayName = (
  displayNames: Map<string, string>,
  rawName: string
): string => {
  const trimmed = rawName.trim();
  const canonical = trimmed.toLowerCase();
  if (trimmed.length > 0 && !displayNames.has(canonical)) {
    displayNames.set(canonical, trimmed);
  }
  return canonical;
};

const deduplicateConsumers = (
  consumers: ReadonlyArray<string>
): ReadonlyArray<CanonicalConsumer> => {
  const seen = new Set<string>();
  const unique: Array<CanonicalConsumer> = [];

  for (const raw of consumers) {
    const trimmed = raw.trim();
    const canonical = trimmed.toLowerCase();
    if (trimmed.length > 0 && !seen.has(canonical)) {
      seen.add(canonical);
      unique.push({ canonical, display: trimmed });
    }
  }

  return unique;
};

export const allocateBillShares = (
  bill: Bill
): ReadonlyArray<BillShareAllocation> => {
  const eligibleItems: Array<EligibleItem> = [];
  let totalWeight = 0n;

  for (const [itemIndex, item] of bill.items.entries()) {
    const consumers = deduplicateConsumers(item.consumedBy);
    if (consumers.length === 0) {
      continue;
    }

    const lineWeight = BigInt(item.unitPricePaise) * BigInt(item.quantity);
    totalWeight += lineWeight;
    eligibleItems.push({
      itemIndex,
      itemName: item.name,
      lineWeight,
      consumers,
    });
  }

  if (eligibleItems.length === 0) {
    return [];
  }

  const useEqualItemWeights = totalWeight === 0n;
  const effectiveTotalWeight = useEqualItemWeights
    ? BigInt(eligibleItems.length)
    : totalWeight;
  const amountPaid = BigInt(bill.amountPaidPaise);

  const entries: Array<RawShareEntry> = [];
  let baseSum = 0n;

  for (const item of eligibleItems) {
    const weight = useEqualItemWeights ? 1n : item.lineWeight;
    const numerator = amountPaid * weight;
    const denominator = effectiveTotalWeight * BigInt(item.consumers.length);
    const base = numerator / denominator;
    const remainder = numerator % denominator;

    for (const consumer of item.consumers) {
      baseSum += base;
      entries.push({
        itemIndex: item.itemIndex,
        itemName: item.itemName,
        consumer: consumer.display,
        canonicalConsumer: consumer.canonical,
        base,
        remainder,
        denominator,
      });
    }
  }

  const leftoverPaise = amountPaid - baseSum;
  const bonuses = new Set<number>();

  if (leftoverPaise > 0n) {
    const rankedIndices = entries.map((_, index) => index);
    rankedIndices.sort((indexA, indexB) => {
      const a = entries[indexA];
      const b = entries[indexB];
      const crossA = a.remainder * b.denominator;
      const crossB = b.remainder * a.denominator;

      if (crossB > crossA) {
        return 1;
      }
      if (crossB < crossA) {
        return -1;
      }

      const nameOrder = compareStrings(
        a.canonicalConsumer,
        b.canonicalConsumer
      );
      if (nameOrder !== 0) {
        return nameOrder;
      }

      return a.itemIndex - b.itemIndex;
    });

    const bonusCount = Number(leftoverPaise);
    for (let i = 0; i < bonusCount; i += 1) {
      bonuses.add(rankedIndices[i]);
    }
  }

  return entries.map((entry, index) => ({
    itemIndex: entry.itemIndex,
    itemName: entry.itemName,
    consumer: entry.consumer,
    canonicalConsumer: entry.canonicalConsumer,
    sharePaise: bigintToPaise(entry.base + (bonuses.has(index) ? 1n : 0n)),
  }));
};

const compareParticipants = (
  a: SettlementParticipant,
  b: SettlementParticipant
): number => {
  if (b.total > a.total) {
    return 1;
  }
  if (b.total < a.total) {
    return -1;
  }
  return compareStrings(a.canonical, b.canonical);
};

const settleBalances = (
  creditors: ReadonlyArray<SettlementParticipant>,
  debtors: ReadonlyArray<SettlementParticipant>
): Map<string, Array<Payment>> => {
  const debtorPayments = new Map<string, Array<Payment>>();
  for (const debtor of debtors) {
    debtorPayments.set(debtor.canonical, []);
  }

  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const settled =
      debtor.remaining < creditor.remaining
        ? debtor.remaining
        : creditor.remaining;

    if (settled > 0n) {
      debtorPayments.get(debtor.canonical)?.push({
        to: creditor.display,
        amountPaise: bigintToPaise(settled),
      });
      debtor.remaining -= settled;
      creditor.remaining -= settled;
    }

    if (debtor.remaining === 0n) {
      debtorIndex += 1;
    }
    if (creditor.remaining === 0n) {
      creditorIndex += 1;
    }
  }

  return debtorPayments;
};

export const calculateOutingSplit = (
  bills: ReadonlyArray<Bill>
): ReadonlyArray<PaymentPlan> => {
  if (bills.length === 0) {
    return [];
  }

  const displayNames = new Map<string, string>();
  const balances = new Map<string, bigint>();
  const breakdowns = new Map<string, Array<ItemShare>>();

  const addBalance = (canonical: string, delta: bigint): void => {
    balances.set(canonical, (balances.get(canonical) ?? 0n) + delta);
  };

  for (const bill of bills) {
    for (const participant of bill.participants) {
      registerDisplayName(displayNames, participant);
    }

    const payerKey = registerDisplayName(displayNames, bill.paidBy);
    for (const item of bill.items) {
      for (const consumer of item.consumedBy) {
        registerDisplayName(displayNames, consumer);
      }
    }

    const allocations = allocateBillShares(bill);
    if (allocations.length === 0) {
      continue;
    }

    const payerDisplay = displayNames.get(payerKey) ?? bill.paidBy.trim();
    addBalance(payerKey, BigInt(bill.amountPaidPaise));

    for (const allocation of allocations) {
      addBalance(allocation.canonicalConsumer, -BigInt(allocation.sharePaise));

      const consumerBreakdown = breakdowns.get(allocation.canonicalConsumer);
      const itemShare: ItemShare = {
        billId: bill.id,
        occasion: bill.occasion,
        itemName: allocation.itemName,
        paidBy: payerDisplay,
        sharePaise: allocation.sharePaise,
      };

      if (consumerBreakdown) {
        consumerBreakdown.push(itemShare);
      } else {
        breakdowns.set(allocation.canonicalConsumer, [itemShare]);
      }
    }
  }

  const creditors: Array<SettlementParticipant> = [];
  const debtors: Array<SettlementParticipant> = [];

  for (const [canonical, balance] of balances.entries()) {
    const display = displayNames.get(canonical) ?? canonical;
    if (balance > 0n) {
      creditors.push({
        canonical,
        display,
        total: balance,
        remaining: balance,
      });
    } else if (balance < 0n) {
      const owed = -balance;
      debtors.push({
        canonical,
        display,
        total: owed,
        remaining: owed,
      });
    }
  }

  creditors.sort(compareParticipants);
  debtors.sort(compareParticipants);

  const debtorPayments = settleBalances(creditors, debtors);

  return debtors.map((debtor) => ({
    debtor: debtor.display,
    totalOwedPaise: bigintToPaise(debtor.total),
    payments: debtorPayments.get(debtor.canonical) ?? [],
    breakdown: breakdowns.get(debtor.canonical) ?? [],
  }));
};
