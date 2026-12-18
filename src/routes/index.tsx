import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BillCard } from "@/components/bills/BillCard";
import { EmptyState } from "@/components/bills/EmptyState";
import { AppLogoIcon, CalculateIcon } from "@/components/icons/AppIcons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useBillsStore } from "@/stores/bills-store";

const IndexPage = () => {
  const bills = useBillsStore((state) => state.bills);
  const deleteBill = useBillsStore((state) => state.deleteBill);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const hasBills = bills.length > 0;
  const pendingDeleteBill =
    pendingDeleteId === null
      ? undefined
      : bills.find((bill) => bill.id === pendingDeleteId);
  const pendingDeleteTitle = pendingDeleteBill
    ? pendingDeleteBill.occasion.trim() || pendingDeleteBill.paidBy
    : "";

  const handleConfirmDelete = (): void => {
    if (!pendingDeleteBill) {
      return;
    }
    deleteBill(pendingDeleteBill.id);
    setPendingDeleteId(null);
    toast.success("bill deleted");
  };

  return (
    <section className="space-y-6">
      <h1 className="sr-only">bills</h1>

      {hasBills ? (
        <>
          <div className="flex justify-end">
            <Button
              nativeButton={false}
              render={<Link to="/bills/new" />}
              size="default"
            >
              <Plus aria-hidden="true" />
              <span>add bill</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {bills.map((bill) => (
              <BillCard
                bill={bill}
                key={bill.id}
                onDelete={setPendingDeleteId}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          action={
            <Button nativeButton={false} render={<Link to="/bills/new" />}>
              <Plus aria-hidden="true" />
              <span>add bill</span>
            </Button>
          }
          description="Add your first bill to track expenses and split the outing."
          icon={<AppLogoIcon aria-hidden="true" className="size-5" />}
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
            <CalculateIcon aria-hidden="true" />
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
              <CalculateIcon aria-hidden="true" />
              <span>split all</span>
            </Button>
          </div>
        )}
      </div>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) {
            setPendingDeleteId(null);
          }
        }}
        open={pendingDeleteBill !== undefined}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>delete bill?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove &ldquo;{pendingDeleteTitle}&rdquo; from this outing? This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              variant="destructive"
            >
              delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export const Route = createFileRoute("/")({
  component: IndexPage,
});
