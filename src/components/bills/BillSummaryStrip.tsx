import { CalculatorIcon } from "@phosphor-icons/react";
import { Schema } from "effect";

import type { BillFormApi } from "@/components/bills/use-bill-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { calculateReceiptSummary } from "@/domain/receipt-summary";
import type { ReceiptSummary } from "@/domain/receipt-summary";
import { RupeeStringToPaise } from "@/domain/schemas";
import { formatMoney } from "@/lib/format";

const encodeRupeeSync = Schema.encodeSync(RupeeStringToPaise);

export interface BillSummaryStripProps {
  readonly form: BillFormApi;
}

const renderStatusBadge = (summary: ReceiptSummary) => {
  if (summary.isOverflow) {
    return <Badge variant="destructive">total too large</Badge>;
  }
  if (summary.deltaPaise === null) {
    return null;
  }
  if (summary.deltaPaise < 0) {
    return (
      <Badge className="tabular-nums" variant="secondary">
        discount {formatMoney(Math.abs(summary.deltaPaise))}
      </Badge>
    );
  }
  if (summary.deltaPaise > 0) {
    return (
      <Badge className="tabular-nums" variant="secondary">
        tip / surcharge {formatMoney(summary.deltaPaise)}
      </Badge>
    );
  }
  if (summary.calculatedTotalPaise > 0) {
    return <Badge variant="outline">exact match</Badge>;
  }
  return null;
};

export const BillSummaryStrip = ({ form }: BillSummaryStripProps) => (
  <form.Subscribe
    selector={(state) => ({
      amountPaid: state.values.amountPaid,
      items: state.values.items,
      serviceChargePercent: state.values.serviceChargePercent,
      taxRatePercent: state.values.taxRatePercent,
    })}
  >
    {(values) => {
      const summary = calculateReceiptSummary(values);
      const showUseCalculated =
        !summary.isOverflow &&
        summary.calculatedTotalPaise > 0 &&
        (summary.amountPaidPaise === null ||
          summary.amountPaidPaise !== summary.calculatedTotalPaise);

      return (
        <Card className="gap-3" size="sm">
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
                SUMMARY
              </span>
              {renderStatusBadge(summary)}
            </div>

            {summary.isOverflow ? (
              <p className="text-destructive text-xs" role="alert">
                Calculated total exceeds the maximum supported amount.
              </p>
            ) : (
              <div className="space-y-1.5 text-sm">
                <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                  <span className="tabular-nums">
                    Subtotal {formatMoney(summary.subtotalPaise)} + Tax{" "}
                    {formatMoney(summary.taxPaise)} + Service{" "}
                    {formatMoney(summary.servicePaise)}
                  </span>
                  <span className="text-foreground font-medium tabular-nums">
                    = {formatMoney(summary.calculatedTotalPaise)}
                  </span>
                </div>

                <Separator />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground text-xs">
                    Amount paid
                  </span>
                  <span className="font-semibold tabular-nums">
                    {summary.amountPaidPaise === null
                      ? "—"
                      : formatMoney(summary.amountPaidPaise)}
                  </span>
                </div>
              </div>
            )}

            {showUseCalculated ? (
              <div className="flex justify-end">
                <Button
                  onClick={() => {
                    form.setFieldValue(
                      "amountPaid",
                      encodeRupeeSync(summary.calculatedTotalPaise)
                    );
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <CalculatorIcon aria-hidden="true" />
                  <span>use calculated total</span>
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      );
    }}
  </form.Subscribe>
);
