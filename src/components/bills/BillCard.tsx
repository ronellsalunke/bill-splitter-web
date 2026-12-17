import { Link } from "@tanstack/react-router";
import { Pencil, Split, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import type { Bill } from "@/domain/schemas";
import {
  formatPercent,
  formatRelativeDate,
  splitMoneyParts,
} from "@/lib/format";

export interface BillCardProps {
  bill: Bill;
  onEdit?: (billId: string) => void;
  onDelete?: (billId: string) => void;
}

export const BillCard = ({ bill, onEdit, onDelete }: BillCardProps) => {
  const title = bill.occasion.trim() || bill.paidBy;
  const relativeDate = formatRelativeDate(bill.createdAt);
  const { whole, fraction } = splitMoneyParts(bill.amountPaidPaise);
  const hasRates = bill.taxRate > 0 || bill.serviceCharge > 0;

  return (
    <Card className="@container gap-0 py-0">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-2 @xs:flex-row @xs:items-start @xs:justify-between @xs:gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-foreground truncate text-base font-medium tracking-tight">
              {title}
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

        {hasRates ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {bill.taxRate > 0 ? (
              <Badge className="tabular-nums" variant="secondary">
                tax {formatPercent(bill.taxRate)}
              </Badge>
            ) : null}
            {bill.serviceCharge > 0 ? (
              <Badge className="tabular-nums" variant="secondary">
                service {formatPercent(bill.serviceCharge)}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 px-4 py-2.5">
        <Button
          aria-label={`Split ${title}`}
          nativeButton={false}
          render={<Link search={{ billId: bill.id }} to="/results" />}
          size="sm"
          variant="secondary"
        >
          <Split aria-hidden="true" />
          <span>split</span>
        </Button>

        <div className="flex items-center gap-1">
          <Button
            aria-label={`Edit ${title}`}
            disabled={!onEdit}
            onClick={
              onEdit
                ? () => {
                    onEdit(bill.id);
                  }
                : undefined
            }
            size="icon-sm"
            title={onEdit ? undefined : "Edit bill coming soon"}
            type="button"
            variant="ghost"
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            aria-label={`Delete ${title}`}
            className="text-muted-foreground hover:text-destructive"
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
        </div>
      </CardFooter>
    </Card>
  );
};
