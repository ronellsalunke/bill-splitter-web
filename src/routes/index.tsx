import { MathOperationsIcon, PlusIcon } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { BillCard } from "@/components/bills/BillCard";
import { EmptyState } from "@/components/bills/EmptyState";
import { AppLogoIcon } from "@/components/icons/AppIcons";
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
  };

  return (
    <section className="space-y-6">
      <h1 className="sr-only">bills</h1>

      {hasBills ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {bills.map((bill) => (
              <BillCard
                bill={bill}
                key={bill.id}
                onDelete={setPendingDeleteId}
              />
            ))}
          </div>

          <Separator />

          <div className="flex items-center gap-2.5 sm:justify-end">
            <Button
              className="flex-1 sm:flex-none"
              nativeButton={false}
              render={<Link to="/bills/new" />}
              size="lg"
              variant="outline"
            >
              <PlusIcon aria-hidden="true" />
              <span>add bill</span>
            </Button>
            <Button
              className="flex-1 sm:flex-none"
              nativeButton={false}
              render={<Link to="/results" />}
              size="lg"
            >
              <MathOperationsIcon aria-hidden="true" />
              <span>split all</span>
            </Button>
          </div>
        </>
      ) : (
        <EmptyState
          action={
            <Button nativeButton={false} render={<Link to="/bills/new" />}>
              <PlusIcon aria-hidden="true" />
              <span>add bill</span>
            </Button>
          }
          icon={<AppLogoIcon aria-hidden="true" className="size-12" />}
          message="no bills yet"
        />
      )}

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
