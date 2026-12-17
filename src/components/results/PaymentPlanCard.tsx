import { ArrowRight, ChevronDown } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { PaymentPlan } from "@/domain/schemas";
import { formatMoney, splitMoneyParts } from "@/lib/format";

export interface PaymentPlanCardProps {
  plan: PaymentPlan;
}

export const PaymentPlanCard = ({ plan }: PaymentPlanCardProps) => {
  const totalParts = splitMoneyParts(plan.totalOwedPaise);
  const itemCountLabel =
    plan.breakdown.length === 1 ? "1 item" : `${plan.breakdown.length} items`;

  const breakdownCounts = new Map<string, number>();
  const breakdownRows = plan.breakdown.map((item) => {
    const baseKey = `${item.billId}-${item.itemName}-${item.paidBy}`;
    const occurrence = (breakdownCounts.get(baseKey) ?? 0) + 1;
    breakdownCounts.set(baseKey, occurrence);
    return { item, key: `${baseKey}-${occurrence}` };
  });

  return (
    <Card className="gap-0 py-0">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
            {plan.debtor} owes
          </p>
          <p className="text-muted-foreground text-xs tabular-nums">
            total{" "}
            <span className="text-foreground font-medium">
              {totalParts.whole}
            </span>
            <span>{totalParts.fraction}</span>
          </p>
        </div>

        <ul className="space-y-2.5">
          {plan.payments.map((payment) => {
            const amountParts = splitMoneyParts(payment.amountPaise);
            return (
              <li
                className="flex items-center justify-between gap-3"
                key={`${plan.debtor}-${payment.to}`}
              >
                <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <span className="text-foreground truncate">
                    {plan.debtor}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="text-muted-foreground size-3.5 shrink-0"
                  />
                  <span className="text-foreground truncate">{payment.to}</span>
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
      </CardContent>

      {plan.breakdown.length > 0 ? (
        <>
          <Separator />
          <details className="group" name="plan">
            <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-medium tracking-wider uppercase transition-colors select-none [&::-webkit-details-marker]:hidden">
              <span>breakdown ({itemCountLabel})</span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 transition-transform duration-200 group-open:rotate-180"
              />
            </summary>

            <div className="border-t px-4 py-3">
              <ul className="space-y-2">
                {breakdownRows.map(({ item, key }) => {
                  const occasionLabel = item.occasion.trim() || item.paidBy;
                  return (
                    <li
                      className="flex items-start justify-between gap-3 text-xs"
                      key={key}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-foreground truncate font-medium">
                          {item.itemName}
                        </p>
                        <p className="text-muted-foreground truncate">
                          {occasionLabel} · paid by {item.paidBy}
                        </p>
                      </div>
                      <span className="text-foreground shrink-0 font-medium tabular-nums">
                        {formatMoney(item.sharePaise)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        </>
      ) : null}
    </Card>
  );
};
