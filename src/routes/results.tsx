import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Share2 } from "lucide-react";

import { PaymentPlanCard } from "@/components/results/PaymentPlanCard";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FIXTURE_PAYMENT_PLANS } from "@/lib/fixtures";
import { splitMoneyParts } from "@/lib/format";

const ResultsPage = () => {
  const plans = FIXTURE_PAYMENT_PLANS;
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
        <h1 className="text-2xl font-semibold tracking-tight">payment plans</h1>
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

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button
          className="w-full sm:flex-1"
          disabled={!hasPlans}
          size="lg"
          type="button"
        >
          <Share2 aria-hidden="true" />
          <span>share</span>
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
    </section>
  );
};

export const Route = createFileRoute("/results")({
  component: ResultsPage,
});
