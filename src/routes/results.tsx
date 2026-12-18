import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Effect, Option, Schema } from "effect";
import { ArrowLeft, ArrowRight, ReceiptText, Share2 } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/bills/EmptyState";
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

const ResultsPage = () => {
  const { billId } = Route.useSearch();
  const bills = useBillsStore((state) => state.bills);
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
  const transfers = plans.flatMap((plan) =>
    plan.payments.map((payment) => ({
      amountPaise: payment.amountPaise,
      debtor: plan.debtor,
      to: payment.to,
    }))
  );
  const hasPlans = transfers.length > 0;

  const handleShare = async (): Promise<void> => {
    setIsSharing(true);

    const summaryText = formatSettlementText(plans, scopedTitle);
    const shareTitle =
      scopedTitle !== undefined && scopedTitle.length > 0
        ? `Bill Splitter — ${scopedTitle}`
        : "Bill Splitter — Payment Plans";

    await Effect.runPromiseExit(shareOrCopySettlement(summaryText, shareTitle));
    setIsSharing(false);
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

      {hasPlans ? (
        <ul className="space-y-4 py-2">
          {transfers.map((transfer) => {
            const amountParts = splitMoneyParts(transfer.amountPaise);
            return (
              <li
                className="flex items-center justify-between gap-4"
                key={JSON.stringify([transfer.debtor, transfer.to])}
              >
                <div className="flex min-w-0 items-center gap-2 text-base font-medium">
                  <span className="text-foreground truncate">
                    {transfer.debtor}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-muted-foreground size-4 shrink-0"
                  />
                  <span className="sr-only">pays</span>
                  <span className="text-foreground truncate">
                    {transfer.to}
                  </span>
                </div>

                <p className="shrink-0 text-base font-semibold tracking-tight tabular-nums">
                  <span className="text-foreground">{amountParts.whole}</span>
                  <span className="text-muted-foreground font-medium">
                    {amountParts.fraction}
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="space-y-1 py-8 text-center">
          <h2 className="text-foreground text-lg font-medium tracking-tight">
            all settled up!
          </h2>
          <p className="text-muted-foreground text-sm">
            Everyone is even. No transfers are needed.
          </p>
        </div>
      )}

      <Separator />

      <Button
        className="w-full"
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
