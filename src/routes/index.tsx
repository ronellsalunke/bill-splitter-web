import { createFileRoute, Link } from "@tanstack/react-router";
import { Calculator, Plus, ReceiptText } from "lucide-react";

import { BillCard } from "@/components/bills/BillCard";
import { EmptyState } from "@/components/bills/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FIXTURE_BILLS } from "@/lib/fixtures";

const IndexPage = () => {
  const bills = FIXTURE_BILLS;
  const hasBills = bills.length > 0;

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">bills</h1>
          <Badge className="tabular-nums" variant="secondary">
            {bills.length}
          </Badge>
        </div>

        <Button size="default" type="button">
          <Plus aria-hidden="true" />
          <span>add bill</span>
        </Button>
      </div>

      {hasBills ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {bills.map((bill) => (
            <BillCard bill={bill} key={bill.id} />
          ))}
        </div>
      ) : (
        <EmptyState
          action={
            <Button type="button">
              <Plus aria-hidden="true" />
              <span>add bill</span>
            </Button>
          }
          description="Add your first bill to track expenses and split the outing."
          icon={<ReceiptText aria-hidden="true" className="size-5" />}
          title="no bills yet"
        />
      )}

      <Separator />

      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
        {hasBills ? (
          <Button
            className="w-full sm:w-auto"
            nativeButton={false}
            render={<Link to="/results" />}
            size="lg"
          >
            <Calculator aria-hidden="true" />
            <span>split all</span>
          </Button>
        ) : (
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
            <p className="text-muted-foreground text-xs">
              Add at least one bill to calculate settlements.
            </p>
            <Button
              className="w-full sm:w-auto"
              disabled
              size="lg"
              type="button"
            >
              <Calculator aria-hidden="true" />
              <span>split all</span>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export const Route = createFileRoute("/")({
  component: IndexPage,
});
