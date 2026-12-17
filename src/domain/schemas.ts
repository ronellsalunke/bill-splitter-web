import { Effect, Schema, SchemaIssue, SchemaTransformation } from "effect";

const RUPEE_PATTERN = /^\d+(?:\.\d{1,2})?$/u;
const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);

export const Paise = Schema.Int.pipe(
  Schema.check(Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("Paise")
);
export type Paise = typeof Paise.Type;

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

const NonNegativeFinite = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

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
  taxRate: NonNegativeFinite,
  serviceCharge: NonNegativeFinite,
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
