import { FloppyDiskIcon, PlusIcon } from "@phosphor-icons/react";
import { useBlocker } from "@tanstack/react-router";
import { Schema } from "effect";
import { useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { BillSummaryStrip } from "@/components/bills/BillSummaryStrip";
import { ItemFields } from "@/components/bills/ItemFields";
import { ParticipantsBar } from "@/components/bills/ParticipantsBar";
import {
  getFieldErrorMessage,
  useBillForm,
} from "@/components/bills/use-bill-form";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  BillFormToDomain,
  createEmptyBillFormValues,
  PercentStringToRate,
  RupeeStringToPaise,
} from "@/domain/schemas";
import type {
  Bill,
  BillFormValues,
  BillItemFormValues,
  OCRBillDraft,
} from "@/domain/schemas";
import { normalizeName } from "@/domain/split-engine";

const decodeBillFromForm = Schema.decodeUnknownSync(BillFormToDomain);
const encodeRupee = Schema.encodeSync(RupeeStringToPaise);
const encodePercent = Schema.encodeSync(PercentStringToRate);

export interface BillFormProps {
  readonly initialValues?: BillFormValues;
  readonly outingSuggestions: ReadonlyArray<string>;
  readonly onSubmitBill: (
    bill: Bill,
    meta: { readonly isDefaultValue: boolean }
  ) => void;
  readonly onCancel: () => void;
  readonly renderHeader?: (
    applyOcrDraft: (draft: OCRBillDraft) => void
  ) => ReactNode;
  readonly submitLabel?: string;
}

const addUniqueName = (
  list: ReadonlyArray<string>,
  rawName: string
): Array<string> => {
  const trimmed = rawName.trim();
  if (trimmed.length === 0) {
    return [...list];
  }
  const key = normalizeName(trimmed);
  if (list.some((existing) => normalizeName(existing) === key)) {
    return [...list];
  }
  return [...list, trimmed];
};

const resolveCanonicalName = (
  candidates: ReadonlyArray<string>,
  rawName: string
): string => {
  const trimmed = rawName.trim();
  if (trimmed.length === 0) {
    return "";
  }
  const key = normalizeName(trimmed);
  const existing = candidates.find(
    (candidate) => normalizeName(candidate) === key
  );
  return existing ?? trimmed;
};

export const BillForm = ({
  initialValues,
  outingSuggestions,
  onSubmitBill,
  onCancel,
  renderHeader,
  submitLabel = "save bill",
}: BillFormProps) => {
  const formIdPrefix = useId();
  const defaultValues = useMemo<BillFormValues>(
    () => initialValues ?? createEmptyBillFormValues(),
    [initialValues]
  );
  const [useCustomPayer, setUseCustomPayer] = useState(false);
  const isSavingRef = useRef(false);

  const form = useBillForm({
    defaultValues,
    onSubmit: ({ formApi, value }) => {
      const bill = decodeBillFromForm(value);
      isSavingRef.current = true;
      try {
        onSubmitBill(bill, { isDefaultValue: formApi.state.isDefaultValue });
      } catch (error) {
        isSavingRef.current = false;
        throw error;
      }
    },
  });

  const blocker = useBlocker({
    enableBeforeUnload: () => !isSavingRef.current && form.state.isDirty,
    shouldBlockFn: () => !isSavingRef.current && form.state.isDirty,
    withResolver: true,
  });

  const occasionId = `${formIdPrefix}-occasion`;
  const paidById = `${formIdPrefix}-paid-by`;
  const paidByErrorId = `${formIdPrefix}-paid-by-error`;
  const amountPaidId = `${formIdPrefix}-amount-paid`;
  const amountPaidErrorId = `${formIdPrefix}-amount-paid-error`;
  const taxRateId = `${formIdPrefix}-tax-rate`;
  const taxRateErrorId = `${formIdPrefix}-tax-rate-error`;
  const serviceChargeId = `${formIdPrefix}-service-charge`;
  const serviceChargeErrorId = `${formIdPrefix}-service-charge-error`;

  const handleAddParticipant = (name: string): void => {
    const currentParticipants = form.getFieldValue("participants");
    const nextParticipants = addUniqueName(currentParticipants, name);
    form.setFieldValue("participants", nextParticipants);
  };

  const handleRemoveParticipant = (name: string): void => {
    const targetKey = normalizeName(name);
    const currentParticipants = form.getFieldValue("participants");
    const nextParticipants = currentParticipants.filter(
      (participant) => normalizeName(participant) !== targetKey
    );
    form.setFieldValue("participants", nextParticipants);

    const currentPaidBy = form.getFieldValue("paidBy");
    if (normalizeName(currentPaidBy) === targetKey) {
      form.setFieldValue("paidBy", "");
    }

    const currentItems = form.getFieldValue("items");
    const nextItems = currentItems.map((item) => ({
      ...item,
      consumedBy: item.consumedBy.filter(
        (consumer) => normalizeName(consumer) !== targetKey
      ),
    }));
    form.setFieldValue("items", nextItems);
  };

  const handleApplyOcrDraft = (draft: OCRBillDraft): void => {
    const currentParticipants = form.getFieldValue("participants");
    const nextItems: Array<BillItemFormValues> =
      draft.items.length > 0
        ? draft.items.map((item) => ({
            consumedBy: [...currentParticipants],
            id: crypto.randomUUID(),
            name: item.name,
            price: encodeRupee(item.unitPricePaise),
            quantity: item.quantity,
          }))
        : [
            {
              consumedBy: [...currentParticipants],
              id: crypto.randomUUID(),
              name: "",
              price: "",
              quantity: 1,
            },
          ];

    form.setFieldValue("amountPaid", encodeRupee(draft.amountPaidPaise));
    form.setFieldValue("taxRatePercent", encodePercent(draft.taxRate));
    form.setFieldValue(
      "serviceChargePercent",
      encodePercent(draft.serviceCharge)
    );
    form.setFieldValue("items", nextItems);
  };

  return (
    <>
      {renderHeader ? renderHeader(handleApplyOcrDraft) : null}

      <form
        className="space-y-6"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <form.Field name="participants">
          {(field) => (
            <ParticipantsBar
              onAdd={handleAddParticipant}
              onRemove={handleRemoveParticipant}
              participants={field.state.value}
              suggestions={outingSuggestions}
            />
          )}
        </form.Field>

        <Separator />

        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
              PAYMENT
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <form.Field name="occasion">
              {(field) => (
                <div className="space-y-1.5">
                  <Label
                    className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                    htmlFor={occasionId}
                  >
                    OCCASION
                  </Label>
                  <Input
                    id={occasionId}
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                    }}
                    placeholder="Dinner, outing, groceries"
                    type="text"
                    value={field.state.value}
                  />
                </div>
              )}
            </form.Field>

            <form.Subscribe selector={(state) => state.values.participants}>
              {(participants) => (
                <form.Field name="paidBy">
                  {(field) => {
                    const errorMessage = getFieldErrorMessage(
                      field.state.meta.errors
                    );
                    const hasError = errorMessage !== undefined;
                    const resolvedPaidBy = resolveCanonicalName(
                      participants,
                      field.state.value
                    );
                    const payerOptions =
                      resolvedPaidBy.length > 0 &&
                      !participants.some(
                        (participant) =>
                          normalizeName(participant) ===
                          normalizeName(resolvedPaidBy)
                      )
                        ? [...participants, resolvedPaidBy]
                        : participants;
                    const selectPlaceholder =
                      payerOptions.length > 0
                        ? "select person"
                        : "add participants first";

                    const commitCustomPayer = (): void => {
                      const canonical = resolveCanonicalName(
                        participants,
                        field.state.value
                      );
                      if (canonical !== field.state.value) {
                        field.handleChange(canonical);
                      }
                      if (canonical.length > 0) {
                        handleAddParticipant(canonical);
                      }
                    };

                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label
                            className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                            htmlFor={paidById}
                          >
                            PAID BY
                          </Label>
                          <button
                            className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
                            onClick={() => {
                              if (useCustomPayer) {
                                commitCustomPayer();
                              }
                              setUseCustomPayer((prev) => !prev);
                            }}
                            type="button"
                          >
                            {useCustomPayer
                              ? "choose from participants"
                              : "enter custom name"}
                          </button>
                        </div>

                        {useCustomPayer ? (
                          <Input
                            aria-describedby={
                              hasError ? paidByErrorId : undefined
                            }
                            aria-invalid={hasError}
                            autoComplete="off"
                            id={paidById}
                            name={field.name}
                            onBlur={() => {
                              field.handleBlur();
                              commitCustomPayer();
                            }}
                            onChange={(event) => {
                              field.handleChange(event.target.value);
                            }}
                            placeholder="Type payer name..."
                            type="text"
                            value={field.state.value}
                          />
                        ) : (
                          <Select
                            disabled={payerOptions.length === 0}
                            name={field.name}
                            onValueChange={(nextValue) => {
                              if (typeof nextValue === "string") {
                                field.handleChange(nextValue);
                              }
                            }}
                            value={resolvedPaidBy || null}
                          >
                            <SelectTrigger
                              aria-describedby={
                                hasError ? paidByErrorId : undefined
                              }
                              aria-invalid={hasError}
                              className="w-full"
                              id={paidById}
                            >
                              <SelectValue placeholder={selectPlaceholder} />
                            </SelectTrigger>
                            <SelectContent>
                              {payerOptions.map((participant) => (
                                <SelectItem
                                  key={normalizeName(participant)}
                                  value={participant}
                                >
                                  {participant}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}

                        {hasError ? (
                          <p
                            className="text-destructive text-xs"
                            id={paidByErrorId}
                            role="alert"
                          >
                            {errorMessage}
                          </p>
                        ) : null}
                      </div>
                    );
                  }}
                </form.Field>
              )}
            </form.Subscribe>

            <form.Field name="amountPaid">
              {(field) => {
                const errorMessage = getFieldErrorMessage(
                  field.state.meta.errors
                );
                const hasError = errorMessage !== undefined;
                return (
                  <div className="space-y-1.5">
                    <Label
                      className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                      htmlFor={amountPaidId}
                    >
                      AMOUNT PAID
                    </Label>
                    <Input
                      aria-describedby={
                        hasError ? amountPaidErrorId : undefined
                      }
                      aria-invalid={hasError}
                      autoComplete="off"
                      className="tabular-nums"
                      id={amountPaidId}
                      inputMode="decimal"
                      name={field.name}
                      onBlur={field.handleBlur}
                      onChange={(event) => {
                        field.handleChange(event.target.value);
                      }}
                      placeholder="0.00"
                      type="text"
                      value={field.state.value}
                    />
                    {hasError ? (
                      <p
                        className="text-destructive text-xs"
                        id={amountPaidErrorId}
                        role="alert"
                      >
                        {errorMessage}
                      </p>
                    ) : null}
                  </div>
                );
              }}
            </form.Field>

            <div className="grid grid-cols-2 gap-4">
              <form.Field name="taxRatePercent">
                {(field) => {
                  const errorMessage = getFieldErrorMessage(
                    field.state.meta.errors
                  );
                  const hasError = errorMessage !== undefined;
                  return (
                    <div className="space-y-1.5">
                      <Label
                        className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                        htmlFor={taxRateId}
                      >
                        TAX (%)
                      </Label>
                      <Input
                        aria-describedby={hasError ? taxRateErrorId : undefined}
                        aria-invalid={hasError}
                        autoComplete="off"
                        className="tabular-nums"
                        id={taxRateId}
                        inputMode="decimal"
                        name={field.name}
                        onBlur={field.handleBlur}
                        onChange={(event) => {
                          field.handleChange(event.target.value);
                        }}
                        placeholder="0"
                        type="text"
                        value={field.state.value}
                      />
                      {hasError ? (
                        <p
                          className="text-destructive text-xs"
                          id={taxRateErrorId}
                          role="alert"
                        >
                          {errorMessage}
                        </p>
                      ) : null}
                    </div>
                  );
                }}
              </form.Field>

              <form.Field name="serviceChargePercent">
                {(field) => {
                  const errorMessage = getFieldErrorMessage(
                    field.state.meta.errors
                  );
                  const hasError = errorMessage !== undefined;
                  return (
                    <div className="space-y-1.5">
                      <Label
                        className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                        htmlFor={serviceChargeId}
                      >
                        SERVICE (%)
                      </Label>
                      <Input
                        aria-describedby={
                          hasError ? serviceChargeErrorId : undefined
                        }
                        aria-invalid={hasError}
                        autoComplete="off"
                        className="tabular-nums"
                        id={serviceChargeId}
                        inputMode="decimal"
                        name={field.name}
                        onBlur={field.handleBlur}
                        onChange={(event) => {
                          field.handleChange(event.target.value);
                        }}
                        placeholder="0"
                        type="text"
                        value={field.state.value}
                      />
                      {hasError ? (
                        <p
                          className="text-destructive text-xs"
                          id={serviceChargeErrorId}
                          role="alert"
                        >
                          {errorMessage}
                        </p>
                      ) : null}
                    </div>
                  );
                }}
              </form.Field>
            </div>
          </CardContent>
        </Card>

        <Separator />

        <form.Subscribe selector={(state) => state.values.participants}>
          {(participants) => (
            <form.Field mode="array" name="items">
              {(itemsField) => {
                const itemsError = getFieldErrorMessage(
                  itemsField.state.meta.errors
                );
                const canRemove = itemsField.state.value.length > 1;

                return (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
                        ITEMS
                      </h2>
                      <Badge className="tabular-nums" variant="secondary">
                        {itemsField.state.value.length}
                      </Badge>
                    </div>

                    {itemsError === undefined ? null : (
                      <p className="text-destructive text-xs" role="alert">
                        {itemsError}
                      </p>
                    )}

                    <div className="space-y-3">
                      {itemsField.state.value.map((item, index) => (
                        <ItemFields
                          canRemove={canRemove}
                          form={form}
                          index={index}
                          itemId={item.id}
                          key={item.id}
                          onRemove={() => {
                            if (itemsField.state.value.length > 1) {
                              itemsField.removeValue(index);
                            }
                          }}
                          participants={participants}
                        />
                      ))}
                    </div>

                    <Button
                      className="w-full"
                      onClick={() => {
                        itemsField.pushValue({
                          id: crypto.randomUUID(),
                          name: "",
                          price: "",
                          quantity: 1,
                          consumedBy: [...participants],
                        });
                      }}
                      size="default"
                      type="button"
                      variant="outline"
                    >
                      <PlusIcon aria-hidden="true" />
                      <span>add item</span>
                    </Button>
                  </section>
                );
              }}
            </form.Field>
          )}
        </form.Subscribe>

        <BillSummaryStrip form={form} />

        <Separator />

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button className="w-full sm:flex-1" size="lg" type="submit">
            <FloppyDiskIcon aria-hidden="true" />
            <span>{submitLabel}</span>
          </Button>
          <Button
            className="w-full sm:w-auto"
            onClick={onCancel}
            size="lg"
            type="button"
            variant="outline"
          >
            cancel
          </Button>
        </div>
      </form>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && blocker.status === "blocked") {
            blocker.reset();
          }
        }}
        open={blocker.status === "blocked"}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>discard changes?</AlertDialogTitle>
            <AlertDialogDescription>
              you have unsaved changes. discard them and leave this page?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                if (blocker.status === "blocked") {
                  blocker.reset();
                }
              }}
            >
              keep editing
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (blocker.status === "blocked") {
                  blocker.proceed();
                }
              }}
              variant="destructive"
            >
              discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
