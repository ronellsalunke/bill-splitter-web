import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";

import { CalculateIcon } from "@/components/icons/AppIcons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import type { Bill } from "@/domain/schemas";
import { formatRelativeDate, splitMoneyParts } from "@/lib/format";

export interface BillCardProps {
  bill: Bill;
  onDelete?: (billId: string) => void;
}

export const BillCard = ({ bill, onDelete }: BillCardProps) => {
  const title = bill.occasion.trim() || bill.paidBy;
  const relativeDate = formatRelativeDate(bill.createdAt);
  const { whole, fraction } = splitMoneyParts(bill.amountPaidPaise);

  return (
    <Card className="hover:bg-muted/40 @container relative gap-0 py-0 transition-colors">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-2 @xs:flex-row @xs:items-start @xs:justify-between @xs:gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-foreground truncate text-base font-medium tracking-tight">
              <Link
                aria-label={`Edit ${title}`}
                className="focus-visible:after:ring-ring after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset"
                params={{ billId: bill.id }}
                to="/bills/$billId/edit"
              >
                {title}
              </Link>
            </h2>
            <p className="text-muted-foreground truncate text-xs">
              {bill.paidBy} paid
              {relativeDate ? ` · ${relativeDate}` : ""}
            </p>
          </div>

          <p className="shrink-0 text-lg font-semibold tracking-tight tabular-nums @xs:text-right">
            <span className="text-foreground">{whole}</span>
            <span className="text-muted-foreground font-medium">
              {fraction}
            </span>
          </p>
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 px-4 py-2.5">
        <Button
          aria-label={`Split ${title}`}
          className="relative z-10 hover:bg-emerald-600/15 hover:text-emerald-700 dark:hover:bg-emerald-400/15 dark:hover:text-emerald-300"
          nativeButton={false}
          render={<Link search={{ billId: bill.id }} to="/results" />}
          size="sm"
          variant="secondary"
        >
          <CalculateIcon aria-hidden="true" />
          <span>split</span>
        </Button>

        <Button
          aria-label={`Delete ${title}`}
          className="text-foreground hover:bg-destructive/10 hover:text-destructive relative z-10 disabled:pointer-events-auto"
          disabled={!onDelete}
          onClick={
            onDelete
              ? () => {
                  onDelete(bill.id);
                }
              : undefined
          }
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  );
};
