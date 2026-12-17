import { Option, Schema } from "effect";

import {
  Paise,
  PercentStringToRate,
  RupeeStringToPaise,
  SignedPaise,
} from "@/domain/schemas";

const RATE_SCALE = 1_000_000;
const RATE_SCALE_BIGINT = 1_000_000n;
const HALF_RATE_SCALE_BIGINT = 500_000n;
const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);

const decodeRupeeOption = Schema.decodeUnknownOption(RupeeStringToPaise);
const decodePercentOption = Schema.decodeUnknownOption(PercentStringToRate);

export interface ReceiptSummaryItemInput {
  readonly price: string;
  readonly quantity: number;
}

export interface ReceiptSummaryInput {
  readonly items: ReadonlyArray<ReceiptSummaryItemInput>;
  readonly taxRatePercent: string;
  readonly serviceChargePercent: string;
  readonly amountPaid: string;
}

export interface ReceiptSummary {
  readonly subtotalPaise: Paise;
  readonly taxPaise: Paise;
  readonly servicePaise: Paise;
  readonly calculatedTotalPaise: Paise;
  readonly amountPaidPaise: Paise | null;
  readonly deltaPaise: SignedPaise | null;
  readonly isOverflow: boolean;
}

const parseRateScaled = (percentInput: string): bigint => {
  const rateOption = decodePercentOption(percentInput);
  if (Option.isNone(rateOption)) {
    return 0n;
  }
  return BigInt(Math.round(rateOption.value * RATE_SCALE));
};

const multiplyByScaledRateRounded = (
  amount: bigint,
  rateScaled: bigint
): bigint => (amount * rateScaled + HALF_RATE_SCALE_BIGINT) / RATE_SCALE_BIGINT;

export const calculateReceiptSummary = (
  input: ReceiptSummaryInput
): ReceiptSummary => {
  let subtotalBigInt = 0n;

  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      continue;
    }
    const priceOption = decodeRupeeOption(item.price);
    if (Option.isSome(priceOption)) {
      subtotalBigInt += BigInt(priceOption.value) * BigInt(item.quantity);
    }
  }

  const taxRateScaled = parseRateScaled(input.taxRatePercent);
  const serviceRateScaled = parseRateScaled(input.serviceChargePercent);

  const taxBigInt = multiplyByScaledRateRounded(subtotalBigInt, taxRateScaled);
  const serviceBigInt = multiplyByScaledRateRounded(
    subtotalBigInt,
    serviceRateScaled
  );
  const calculatedTotalBigInt = subtotalBigInt + taxBigInt + serviceBigInt;

  const amountPaidOption = decodeRupeeOption(input.amountPaid);
  const amountPaidPaise = Option.isSome(amountPaidOption)
    ? amountPaidOption.value
    : null;

  if (calculatedTotalBigInt > MAX_SAFE_PAISE) {
    return {
      subtotalPaise: Paise.make(0),
      taxPaise: Paise.make(0),
      servicePaise: Paise.make(0),
      calculatedTotalPaise: Paise.make(0),
      amountPaidPaise,
      deltaPaise: null,
      isOverflow: true,
    };
  }

  const deltaPaise =
    amountPaidPaise === null
      ? null
      : SignedPaise.make(
          Number(BigInt(amountPaidPaise) - calculatedTotalBigInt)
        );

  return {
    subtotalPaise: Paise.make(Number(subtotalBigInt)),
    taxPaise: Paise.make(Number(taxBigInt)),
    servicePaise: Paise.make(Number(serviceBigInt)),
    calculatedTotalPaise: Paise.make(Number(calculatedTotalBigInt)),
    amountPaidPaise,
    deltaPaise,
    isOverflow: false,
  };
};
