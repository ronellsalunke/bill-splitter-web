import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Cause, Effect, Exit, Option, Schema } from "effect";
import { ArrowLeft, Check, ReceiptText, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/bills/EmptyState";
import { PaymentPlanCard } from "@/components/results/PaymentPlanCard";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { calculateOutingSplit } from "@/domain/split-engine";
import { formatSettlementText, shareOrCopySettlement } from "@/effect/share";
import { splitMoneyParts } from "@/lib/format";
import { useBillsStore } from "@/stores/bills-store";

const INVALID_BILL_ID = "";

const ResultsSearchSchema = Schema.Struct({
  billId: Schema.optionalKey(
    Schema.UndefinedOr(Schema.String).pipe(
      Schema.catchDecoding(() => Effect.succeed(Option.some(INVALID_BILL_ID)))
    )
  ),
});

interface ShareFeedback {
  readonly kind: "status" | "error";
  readonly message: string;
}

const ResultsPage = () => {
  const { billId } = Route.useSearch();
  const bills = useBillsStore((state) => state.bills);
  const [shareFeedback, setShareFeedback] = useState<ShareFeedback | null>(
    null
  );
  const [isSharing, setIsSharing] = useState(false);

  const scopedBill =
    billId === undefined || billId.length === 0
      ? undefined
      : bills.find((bill) => bill.id === billId);

  let targetBills: ReadonlyArray<(typeof bills)[number]>;
  if (billId === undefined) {
    targetBills = bills;
  } else if (scopedBill === undefined) {
    targetBills = [];
  } else {
    targetBills = [scopedBill];
  }

  if (targetBills.length === 0) {
    return (
      <section className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-2">
          <Button
            aria-label="Back to bills"
            nativeButton={false}
            render={<Link to="/" />}
            size="icon-sm"
            variant="ghost"
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            payment plans
          </h1>
        </div>

        <EmptyState
          action={
            <Button nativeButton={false} render={<Link to="/" />}>
              back to bills
            </Button>
          }
          description="No matching bills are available to settle."
          icon={<ReceiptText aria-hidden="true" className="size-5" />}
          title="no bills to settle"
        />
      </section>
    );
  }

  const scopedTitle = scopedBill
    ? scopedBill.occasion.trim() || scopedBill.paidBy
    : undefined;
  const plans = calculateOutingSplit(targetBills);
  const hasPlans = plans.length > 0;

  let transferCount = 0;
  let totalSettledPaise = 0;
  for (const plan of plans) {
    transferCount += plan.payments.length;
    totalSettledPaise += plan.totalOwedPaise;
  }

  const totalParts = splitMoneyParts(totalSettledPaise);
  const transferLabel =
    transferCount === 1 ? "1 transfer" : `${transferCount} transfers`;

  const handleShare = async (): Promise<void> => {
    setIsSharing(true);
    setShareFeedback(null);

    const summaryText = formatSettlementText(plans, scopedTitle);
    const shareTitle =
      scopedTitle !== undefined && scopedTitle.length > 0
        ? `Bill Splitter — ${scopedTitle}`
        : "Bill Splitter — Payment Plans";

    const exit = await Effect.runPromiseExit(
      shareOrCopySettlement(summaryText, shareTitle)
    );
    setIsSharing(false);

    if (Exit.isSuccess(exit)) {
      if (exit.value === "shared") {
        const message = "Shared settlement summary.";
        setShareFeedback({ kind: "status", message });
        toast.success(message);
      } else if (exit.value === "copied") {
        const message = "Copied settlement summary to clipboard.";
        setShareFeedback({ kind: "status", message });
        toast.success(message);
      }
      return;
    }

    const shareError = Cause.findErrorOption(exit.cause);
    const errorMessage = Option.isSome(shareError)
      ? shareError.value.message
      : "Unable to share or copy settlement summary.";
    setShareFeedback({ kind: "error", message: errorMessage });
    toast.error(errorMessage);
  };

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <Button
          aria-label="Back to bills"
          nativeButton={false}
          render={<Link to="/" />}
          size="icon-sm"
          variant="ghost"
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            payment plans
          </h1>
          {scopedTitle !== undefined && scopedTitle.length > 0 ? (
            <p className="text-muted-foreground truncate text-sm">
              {scopedTitle}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div className="bg-primary text-primary-foreground flex size-14 items-center justify-center rounded-full">
          <Check aria-hidden="true" className="size-7 stroke-[2.5]" />
        </div>

        {hasPlans ? (
          <div className="space-y-1">
            <p className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
              settlement summary
            </p>
            <p className="text-foreground text-sm font-medium tabular-nums">
              {transferLabel} ·{" "}
              <span className="font-semibold">{totalParts.whole}</span>
              <span className="text-muted-foreground">
                {totalParts.fraction}
              </span>{" "}
              total
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <h2 className="text-foreground text-lg font-medium tracking-tight">
              all settled up!
            </h2>
            <p className="text-muted-foreground text-sm">
              Everyone is even. No transfers are needed.
            </p>
          </div>
        )}
      </div>

      {hasPlans ? (
        <div className="space-y-3">
          {plans.map((plan) => (
            <PaymentPlanCard key={plan.debtor} plan={plan} />
          ))}
        </div>
      ) : null}

      <Separator />

      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            className="w-full sm:flex-1"
            disabled={!hasPlans || isSharing}
            onClick={() => {
              void handleShare();
            }}
            size="lg"
            type="button"
          >
            <Share2 aria-hidden="true" />
            <span>{isSharing ? "sharing..." : "share"}</span>
          </Button>
          <Button
            className="w-full sm:w-auto"
            nativeButton={false}
            render={<Link to="/" />}
            size="lg"
            variant="outline"
          >
            back to bills
          </Button>
        </div>

        {shareFeedback ? (
          <p
            aria-live="polite"
            className={
              shareFeedback.kind === "error"
                ? "text-destructive text-center text-xs sm:text-left"
                : "text-muted-foreground text-center text-xs sm:text-left"
            }
            role={shareFeedback.kind === "error" ? "alert" : "status"}
          >
            {shareFeedback.message}
          </p>
        ) : null}
      </div>
    </section>
  );
};

export const Route = createFileRoute("/results")({
  beforeLoad: ({ search }) => {
    const { bills } = useBillsStore.getState();
    if (bills.length === 0) {
      redirect({ throw: true, to: "/" });
    }
    if (
      search.billId !== undefined &&
      (search.billId.length === 0 ||
        !bills.some((bill) => bill.id === search.billId))
    ) {
      redirect({ throw: true, to: "/" });
    }
  },
  component: ResultsPage,
  validateSearch: Schema.toStandardSchemaV1(ResultsSearchSchema),
});
