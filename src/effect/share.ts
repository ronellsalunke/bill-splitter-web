import { Effect } from "effect";

import type { PaymentPlan } from "@/domain/schemas";
import { ShareError } from "@/effect/errors";
import { formatMoney } from "@/lib/format";

export type ShareOutcome = "shared" | "copied" | "cancelled";

const isAbortError = (cause: unknown): boolean => {
  if (typeof DOMException !== "undefined" && cause instanceof DOMException) {
    return cause.name === "AbortError";
  }
  return (
    typeof cause === "object" &&
    cause !== null &&
    "name" in cause &&
    cause.name === "AbortError"
  );
};

export const formatSettlementText = (
  plans: ReadonlyArray<PaymentPlan>,
  occasion?: string
): string => {
  const lines: Array<string> = [];

  for (const plan of plans) {
    for (const payment of plan.payments) {
      lines.push(
        `${plan.debtor} → ${payment.to}: ${formatMoney(payment.amountPaise)}`
      );
    }
  }

  if (lines.length === 0) {
    return "All settled up!";
  }

  const trimmedOccasion = occasion?.trim();
  const header =
    trimmedOccasion !== undefined && trimmedOccasion.length > 0
      ? `Bill Splitter — ${trimmedOccasion}`
      : "Bill Splitter — Outing Settlement";

  return [header, ...lines].join("\n");
};

type ShareAttempt =
  | { readonly outcome: "shared" }
  | { readonly outcome: "cancelled" }
  | { readonly outcome: "fallback"; readonly cause: unknown };

export const shareOrCopySettlement = Effect.fn("shareOrCopySettlement")(
  function* shareOrCopy(
    text: string,
    title?: string
  ): Effect.fn.Return<ShareOutcome, ShareError> {
    let shareFailureCause: unknown;

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      const shareData: ShareData =
        title !== undefined && title.length > 0 ? { text, title } : { text };
      const shareAttempt = yield* Effect.tryPromise<ShareAttempt, unknown>({
        catch: (error) => error,
        try: async () => {
          await navigator.share(shareData);
          return { outcome: "shared" };
        },
      }).pipe(
        Effect.catch((error): Effect.Effect<ShareAttempt> =>
          isAbortError(error)
            ? Effect.succeed({ outcome: "cancelled" })
            : Effect.succeed({ cause: error, outcome: "fallback" })
        )
      );

      if (
        shareAttempt.outcome === "shared" ||
        shareAttempt.outcome === "cancelled"
      ) {
        return shareAttempt.outcome;
      }

      shareFailureCause = shareAttempt.cause;
    }

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.clipboard?.writeText === "function"
    ) {
      return yield* Effect.tryPromise({
        catch: (cause) =>
          new ShareError({
            cause,
            message: "Could not copy settlement summary to clipboard.",
          }),
        try: async () => {
          await navigator.clipboard.writeText(text);
          return "copied" as const;
        },
      });
    }

    return yield* new ShareError({
      cause: shareFailureCause,
      message:
        "Sharing and clipboard access are not available in this browser.",
    });
  }
);
