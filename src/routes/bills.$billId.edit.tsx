import { ArrowLeftIcon } from "@phosphor-icons/react";
import {
  createFileRoute,
  Link,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { useMemo } from "react";
import { toast } from "sonner";

import { BillForm } from "@/components/bills/BillForm";
import { Button } from "@/components/ui/button";
import {
  BillFormToDomain,
  PercentStringToRate,
  RupeeStringToPaise,
} from "@/domain/schemas";
import type { Bill, BillFormValues } from "@/domain/schemas";
import { selectOutingParticipants, useBillsStore } from "@/stores/bills-store";

const encodeBillToFormOption = Schema.encodeOption(BillFormToDomain);
const encodePaiseToRupee = Schema.encodeSync(RupeeStringToPaise);
const encodeRateToPercent = Schema.encodeSync(PercentStringToRate);

const toEditableBillFormValues = (bill: Bill): BillFormValues => {
  const encoded = encodeBillToFormOption(bill);
  if (Option.isSome(encoded)) {
    return encoded.value;
  }

  return {
    amountPaid: encodePaiseToRupee(bill.amountPaidPaise),
    createdAt: bill.createdAt,
    id: bill.id,
    items: bill.items.map((item) => ({
      consumedBy: [...item.consumedBy],
      id: item.id,
      name: item.name,
      price: encodePaiseToRupee(item.unitPricePaise),
      quantity: item.quantity,
    })),
    occasion: bill.occasion,
    paidBy: bill.paidBy,
    participants: [...bill.participants],
    serviceChargePercent: encodeRateToPercent(bill.serviceCharge),
    taxRatePercent: encodeRateToPercent(bill.taxRate),
  };
};

const EditBillPage = () => {
  const { billId } = Route.useParams();
  const navigate = useNavigate();
  const bill = useBillsStore((state) =>
    state.bills.find((entry) => entry.id === billId)
  );
  const bills = useBillsStore((state) => state.bills);
  const updateBill = useBillsStore((state) => state.updateBill);

  const initialValues = useMemo(
    () => (bill === undefined ? undefined : toEditableBillFormValues(bill)),
    [bill]
  );

  if (bill === undefined || initialValues === undefined) {
    return null;
  }

  const outingSuggestions = selectOutingParticipants(bills);

  const handleSubmitBill = (
    updatedBill: Bill,
    meta: { readonly isDefaultValue: boolean }
  ): void => {
    if (!meta.isDefaultValue) {
      updateBill(updatedBill);
    }
    toast.success("bill updated");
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
        <h1 className="text-2xl font-semibold tracking-tight">edit bill</h1>
      </div>

      <BillForm
        initialValues={initialValues}
        key={bill.id}
        onCancel={handleCancel}
        onSubmitBill={handleSubmitBill}
        outingSuggestions={outingSuggestions}
        submitLabel="save bill"
      />
    </section>
  );
};

export const Route = createFileRoute("/bills/$billId/edit")({
  beforeLoad: ({ params }) => {
    const { bills } = useBillsStore.getState();
    if (!bills.some((bill) => bill.id === params.billId)) {
      redirect({ throw: true, to: "/" });
    }
  },
  component: EditBillPage,
});
