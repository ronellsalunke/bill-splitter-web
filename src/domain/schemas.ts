import {
  Effect,
  Option,
  Schema,
  SchemaIssue,
  SchemaTransformation,
} from "effect";

const RUPEE_PATTERN = /^\d+(?:\.\d{1,2})?$/u;
const PERCENT_PATTERN = /^\d+(?:\.\d{1,4})?$/u;
const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);
const PERCENT_SCALE = 10_000n;
const MAX_PERCENT_SCALED = 1_000_000n;
const RATE_SCALE_NUMBER = 1_000_000;
const PERCENT_FRACTION_DIVISOR = 10_000;

export const Paise = Schema.Int.pipe(
  Schema.check(Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("Paise")
);
export type Paise = typeof Paise.Type;

export const SignedPaise = Schema.Int.pipe(Schema.brand("SignedPaise"));
export type SignedPaise = typeof SignedPaise.Type;

export const RupeeStringToPaise = Schema.String.pipe(
  Schema.decodeTo(
    Paise,
    SchemaTransformation.transformEffect({
      decode: (input, options) => {
        const trimmed = input.trim();
        if (!RUPEE_PATTERN.test(trimmed)) {
          return Effect.fail(
            new SchemaIssue.InvalidValue(
              {
                expected:
                  "a non-negative rupee amount with at most 2 decimal places",
              },
              input,
              options
            )
          );
        }

        const [wholePart = "0", fracPart = ""] = trimmed.split(".");
        const paiseBigInt =
          BigInt(wholePart) * 100n + BigInt(fracPart.padEnd(2, "0"));

        if (paiseBigInt > MAX_SAFE_PAISE) {
          return Effect.fail(
            new SchemaIssue.InvalidValue(
              { expected: "a rupee amount within safe integer paise range" },
              input,
              options
            )
          );
        }

        return Effect.succeed(Number(paiseBigInt));
      },
      encode: (paise) => {
        const value = BigInt(paise);
        const whole = value / 100n;
        const frac = value % 100n;
        return Effect.succeed(`${whole}.${frac.toString().padStart(2, "0")}`);
      },
    })
  )
);

const NonEmptyTrimmedString = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty()
);

const PercentRate = Schema.Finite.check(
  Schema.isBetween({ maximum: 1, minimum: 0 })
);

const NonNegativeFinite = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));
const MAX_SAFE_RUPEES = Number.MAX_SAFE_INTEGER / 100;

const parseExactDecimal = (
  value: number
): { readonly digits: string; readonly exponent: number } => {
  const raw = value.toString().toLowerCase();
  const [mantissa = "0", expPart] = raw.split("e");
  const exp = expPart === undefined ? 0 : Math.trunc(Number(expPart));
  const [whole = "0", frac = ""] = mantissa.split(".");
  return {
    digits: `${whole}${frac}`,
    exponent: exp - frac.length,
  };
};

const rupeesNumberToPaise = (rupees: number): number => {
  if (rupees <= 0) {
    return 0;
  }
  if (rupees >= MAX_SAFE_RUPEES) {
    return Number.MAX_SAFE_INTEGER;
  }

  const { digits, exponent } = parseExactDecimal(rupees);
  const paiseExponent = exponent + 2;

  let paiseBigInt: bigint;
  if (paiseExponent >= 0) {
    paiseBigInt = BigInt(digits) * 10n ** BigInt(paiseExponent);
  } else {
    const shift = -paiseExponent;
    const padded = digits.padStart(shift + 1, "0");
    const splitIndex = padded.length - shift;
    const integerPart = padded.slice(0, splitIndex);
    const firstFractionalDigit = Number(padded[splitIndex] ?? "0");
    paiseBigInt = BigInt(integerPart) + (firstFractionalDigit >= 5 ? 1n : 0n);
  }

  return paiseBigInt > MAX_SAFE_PAISE
    ? Number.MAX_SAFE_INTEGER
    : Number(paiseBigInt);
};

const clampPercentRate = (rate: number): number =>
  Math.min(1, Math.max(0, rate));

export const OCRBillItemWireSchema = Schema.Struct({
  name: Schema.String,
  price: NonNegativeFinite,
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
});
export type OCRBillItemWire = typeof OCRBillItemWireSchema.Type;

export const OCRBillResponseSchema = Schema.Struct({
  items: Schema.Array(OCRBillItemWireSchema),
  tax_rate: NonNegativeFinite,
  service_charge: NonNegativeFinite,
  amount_paid: NonNegativeFinite,
});
export type OCRBillResponse = typeof OCRBillResponseSchema.Type;

export const OCRBillDraftItemSchema = Schema.Struct({
  name: Schema.String,
  unitPricePaise: Paise,
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
});
export type OCRBillDraftItem = typeof OCRBillDraftItemSchema.Type;

export const OCRBillDraftSchema = Schema.Struct({
  items: Schema.Array(OCRBillDraftItemSchema),
  taxRate: PercentRate,
  serviceCharge: PercentRate,
  amountPaidPaise: Paise,
});
export type OCRBillDraft = typeof OCRBillDraftSchema.Type;

export const OCRBillResponseToDraft = OCRBillResponseSchema.pipe(
  Schema.decodeTo(
    OCRBillDraftSchema,
    SchemaTransformation.transform<
      typeof OCRBillDraftSchema.Encoded,
      OCRBillResponse
    >({
      decode: (wire) => ({
        items: wire.items.map((item) => ({
          name: item.name.trim(),
          unitPricePaise: rupeesNumberToPaise(item.price),
          quantity: item.quantity,
        })),
        taxRate: clampPercentRate(wire.tax_rate),
        serviceCharge: clampPercentRate(wire.service_charge),
        amountPaidPaise: rupeesNumberToPaise(wire.amount_paid),
      }),
      encode: (draft) => ({
        items: draft.items.map((item) => ({
          name: item.name,
          price: item.unitPricePaise / 100,
          quantity: item.quantity,
        })),
        tax_rate: draft.taxRate,
        service_charge: draft.serviceCharge,
        amount_paid: draft.amountPaidPaise / 100,
      }),
    })
  )
);

export const BillItemSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  unitPricePaise: Paise,
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  consumedBy: Schema.Array(NonEmptyTrimmedString).check(Schema.isMinLength(1)),
});
export type BillItem = typeof BillItemSchema.Type;

export const BillSchema = Schema.Struct({
  id: Schema.String,
  occasion: Schema.String,
  createdAt: Schema.String,
  participants: Schema.Array(Schema.String),
  paidBy: NonEmptyTrimmedString,
  amountPaidPaise: Paise,
  taxRate: PercentRate,
  serviceCharge: PercentRate,
  items: Schema.Array(BillItemSchema).check(Schema.isMinLength(1)),
});
export type Bill = typeof BillSchema.Type;

export const ItemShareSchema = Schema.Struct({
  billId: Schema.String,
  occasion: Schema.String,
  itemName: Schema.String,
  paidBy: Schema.String,
  sharePaise: Paise,
});
export type ItemShare = typeof ItemShareSchema.Type;

export const PaymentSchema = Schema.Struct({
  to: Schema.String,
  amountPaise: Paise,
});
export type Payment = typeof PaymentSchema.Type;

export const PaymentPlanSchema = Schema.Struct({
  debtor: Schema.String,
  totalOwedPaise: Paise,
  payments: Schema.Array(PaymentSchema),
  breakdown: Schema.Array(ItemShareSchema),
});
export type PaymentPlan = typeof PaymentPlanSchema.Type;

export const PercentStringToRate = Schema.String.pipe(
  Schema.decodeTo(
    PercentRate,
    SchemaTransformation.transformEffect({
      decode: (input, options) => {
        const trimmed = input.trim();
        if (trimmed.length === 0) {
          return Effect.succeed(0);
        }

        if (!PERCENT_PATTERN.test(trimmed)) {
          return Effect.fail(
            new SchemaIssue.InvalidValue(
              {
                expected:
                  "a percentage between 0 and 100 with at most 4 decimal places",
              },
              input,
              options
            )
          );
        }

        const [wholePart = "0", fracPart = ""] = trimmed.split(".");
        const scaledPercent =
          BigInt(wholePart) * PERCENT_SCALE + BigInt(fracPart.padEnd(4, "0"));

        if (scaledPercent > MAX_PERCENT_SCALED) {
          return Effect.fail(
            new SchemaIssue.InvalidValue(
              { expected: "a percentage between 0 and 100" },
              input,
              options
            )
          );
        }

        return Effect.succeed(Number(scaledPercent) / RATE_SCALE_NUMBER);
      },
      encode: (rate, options) => {
        if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
          return Effect.fail(
            new SchemaIssue.InvalidValue(
              { expected: "a fractional rate between 0 and 1" },
              rate,
              options
            )
          );
        }

        const scaled = Math.round(rate * RATE_SCALE_NUMBER);
        const whole = Math.floor(scaled / PERCENT_FRACTION_DIVISOR);
        const frac = scaled % PERCENT_FRACTION_DIVISOR;
        if (frac === 0) {
          return Effect.succeed(String(whole));
        }
        const fracStr = frac.toString().padStart(4, "0").replace(/0+$/u, "");
        return Effect.succeed(`${whole}.${fracStr}`);
      },
    })
  )
);

const decodeRupeeOption = Schema.decodeUnknownOption(RupeeStringToPaise);
const decodePercentOption = Schema.decodeUnknownOption(PercentStringToRate);
const decodeRupeeEffect = Schema.decodeUnknownEffect(RupeeStringToPaise);
const encodeRupeeEffect = Schema.encodeEffect(RupeeStringToPaise);
const decodePercentEffect = Schema.decodeUnknownEffect(PercentStringToRate);
const encodePercentEffect = Schema.encodeEffect(PercentStringToRate);

const nonBlankString = (message: string) =>
  Schema.String.check(
    Schema.makeFilter((value) => value.trim().length > 0 || message)
  );

const ValidRupeeString = Schema.String.check(
  Schema.makeFilter(
    (value) =>
      Option.isSome(decodeRupeeOption(value)) ||
      "Enter a valid amount (e.g. 120 or 120.50)"
  )
);

const ValidPercentString = Schema.String.check(
  Schema.makeFilter(
    (value) =>
      Option.isSome(decodePercentOption(value)) ||
      "Enter a percentage between 0 and 100"
  )
);

export const BillItemFormValuesSchema = Schema.Struct({
  id: Schema.String,
  name: nonBlankString("Item name is required"),
  price: ValidRupeeString,
  quantity: Schema.Int.check(
    Schema.isGreaterThanOrEqualTo(1, {
      message: "Quantity must be at least 1",
    })
  ),
  consumedBy: Schema.mutable(
    Schema.Array(nonBlankString("Consumer name is required")).check(
      Schema.isMinLength(1, { message: "Select at least one consumer" })
    )
  ),
});
export type BillItemFormValues = typeof BillItemFormValuesSchema.Type;

export const BillFormValuesSchema = Schema.Struct({
  id: Schema.String,
  createdAt: Schema.String,
  occasion: Schema.String,
  participants: Schema.mutable(Schema.Array(Schema.String)),
  paidBy: nonBlankString("Paid by is required"),
  amountPaid: ValidRupeeString,
  taxRatePercent: ValidPercentString,
  serviceChargePercent: ValidPercentString,
  items: Schema.mutable(
    Schema.Array(BillItemFormValuesSchema).check(
      Schema.isMinLength(1, { message: "Add at least one item" })
    )
  ),
});
export type BillFormValues = typeof BillFormValuesSchema.Type;

export const BillFormToDomain = BillFormValuesSchema.pipe(
  Schema.decodeTo(
    BillSchema,
    SchemaTransformation.transformEffect<
      typeof BillSchema.Encoded,
      BillFormValues
    >({
      decode: (formValues) =>
        Effect.gen(function* decodeBillForm() {
          const amountPaidPaise = yield* decodeRupeeEffect(
            formValues.amountPaid
          ).pipe(Effect.mapError((error) => error.issue));
          const taxRate = yield* decodePercentEffect(
            formValues.taxRatePercent
          ).pipe(Effect.mapError((error) => error.issue));
          const serviceCharge = yield* decodePercentEffect(
            formValues.serviceChargePercent
          ).pipe(Effect.mapError((error) => error.issue));

          const items: Array<{
            readonly id: string;
            readonly name: string;
            readonly unitPricePaise: number;
            readonly quantity: number;
            readonly consumedBy: ReadonlyArray<string>;
          }> = [];
          for (const item of formValues.items) {
            const unitPricePaise = yield* decodeRupeeEffect(item.price).pipe(
              Effect.mapError((error) => error.issue)
            );
            items.push({
              id: item.id,
              name: item.name.trim(),
              unitPricePaise,
              quantity: item.quantity,
              consumedBy: item.consumedBy
                .map((consumer) => consumer.trim())
                .filter((consumer) => consumer.length > 0),
            });
          }

          return {
            id: formValues.id,
            occasion: formValues.occasion.trim(),
            createdAt: formValues.createdAt,
            participants: formValues.participants
              .map((participant) => participant.trim())
              .filter((participant) => participant.length > 0),
            paidBy: formValues.paidBy.trim(),
            amountPaidPaise: Number(amountPaidPaise),
            taxRate,
            serviceCharge,
            items,
          };
        }),
      encode: (bill) =>
        Effect.gen(function* encodeBillForm() {
          const amountPaid = yield* encodeRupeeEffect(
            Paise.make(bill.amountPaidPaise)
          ).pipe(Effect.mapError((error) => error.issue));
          const taxRatePercent = yield* encodePercentEffect(bill.taxRate).pipe(
            Effect.mapError((error) => error.issue)
          );
          const serviceChargePercent = yield* encodePercentEffect(
            bill.serviceCharge
          ).pipe(Effect.mapError((error) => error.issue));

          const items: Array<BillItemFormValues> = [];
          for (const item of bill.items) {
            const price = yield* encodeRupeeEffect(
              Paise.make(item.unitPricePaise)
            ).pipe(Effect.mapError((error) => error.issue));
            items.push({
              id: item.id,
              name: item.name,
              price,
              quantity: item.quantity,
              consumedBy: [...item.consumedBy],
            });
          }

          return {
            id: bill.id,
            createdAt: bill.createdAt,
            occasion: bill.occasion,
            participants: [...bill.participants],
            paidBy: bill.paidBy,
            amountPaid,
            taxRatePercent,
            serviceChargePercent,
            items,
          };
        }),
    })
  )
);

export const createEmptyBillFormValues = (
  initialParticipants?: ReadonlyArray<string>
): BillFormValues => {
  const seen = new Set<string>();
  const participants: Array<string> = [];

  if (initialParticipants !== undefined) {
    for (const rawName of initialParticipants) {
      const trimmed = rawName.trim();
      if (trimmed.length === 0) {
        continue;
      }
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        participants.push(trimmed);
      }
    }
  }

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    occasion: "",
    participants,
    paidBy: "",
    amountPaid: "",
    taxRatePercent: "",
    serviceChargePercent: "",
    items: [
      {
        id: crypto.randomUUID(),
        name: "",
        price: "",
        quantity: 1,
        consumedBy: [...participants],
      },
    ],
  };
};
