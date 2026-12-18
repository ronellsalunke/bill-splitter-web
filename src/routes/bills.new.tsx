import { ArrowLeftIcon } from "@phosphor-icons/react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { BillForm } from "@/components/bills/BillForm";
import { ReceiptUpload } from "@/components/bills/ReceiptUpload";
import { Button } from "@/components/ui/button";
import type { Bill } from "@/domain/schemas";
import { selectOutingParticipants, useBillsStore } from "@/stores/bills-store";

const NewBillPage = () => {
  const navigate = useNavigate();
  const bills = useBillsStore((state) => state.bills);
  const addBill = useBillsStore((state) => state.addBill);
  const outingSuggestions = selectOutingParticipants(bills);

  const handleSubmitBill = (bill: Bill): void => {
    addBill(bill);
    toast.success("bill added");
    void navigate({ to: "/" });
  };

  const handleCancel = (): void => {
    void navigate({ to: "/" });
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
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">new bill</h1>
      </div>

      <BillForm
        onCancel={handleCancel}
        onSubmitBill={handleSubmitBill}
        outingSuggestions={outingSuggestions}
        renderHeader={(applyOcrDraft) => (
          <ReceiptUpload onDraftReady={applyOcrDraft} />
        )}
      />
    </section>
  );
};

export const Route = createFileRoute("/bills/new")({
  component: NewBillPage,
});
