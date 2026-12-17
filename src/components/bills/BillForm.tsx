import { useForm } from "@tanstack/react-form";
import { Schema } from "effect";
import { Save } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { ParticipantsBar } from "@/components/bills/ParticipantsBar";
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
  BillFormValuesSchema,
  createEmptyBillFormValues,
} from "@/domain/schemas";
import type { Bill, BillFormValues } from "@/domain/schemas";
import { normalizeName } from "@/domain/split-engine";

const BillFormValidator = Schema.toStandardSchemaV1(BillFormValuesSchema);
const decodeBillFromForm = Schema.decodeUnknownSync(BillFormToDomain);

export interface BillFormProps {
  readonly initialValues?: BillFormValues;
  readonly outingSuggestions: ReadonlyArray<string>;
  readonly onSubmitBill: (bill: Bill) => void;
  readonly onCancel: () => void;
  readonly submitLabel?: string;
}

const getFieldErrorMessage = (
  errors: ReadonlyArray<unknown>
): string | undefined => {
  for (const error of errors) {
    if (typeof error === "string" && error.length > 0) {
      return error;
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string" &&
      error.message.length > 0
    ) {
      return error.message;
    }
  }
  return undefined;
};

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

const mergeUniqueNames = (
  primary: ReadonlyArray<string>,
  secondary: ReadonlyArray<string>
): Array<string> => {
  const seen = new Set<string>();
  const merged: Array<string> = [];
  for (const list of [primary, secondary]) {
    for (const rawName of list) {
      const trimmed = rawName.trim();
      if (trimmed.length === 0) {
        continue;
      }
      const key = normalizeName(trimmed);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(trimmed);
      }
    }
  }
  return merged;
};

export const BillForm = ({
  initialValues,
  outingSuggestions,
  onSubmitBill,
  onCancel,
  submitLabel = "save bill",
}: BillFormProps) => {
  const formIdPrefix = useId();
  const defaultValues = useMemo<BillFormValues>(
    () => initialValues ?? createEmptyBillFormValues(),
    [initialValues]
  );
  const [useCustomPayer, setUseCustomPayer] = useState(false);

  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => {
      const bill = decodeBillFromForm(value);
      onSubmitBill(bill);
    },
    validators: {
      onSubmit: BillFormValidator,
    },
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

  return (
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
                    aria-describedby={hasError ? amountPaidErrorId : undefined}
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
                    {itemsField.state.value.map((item, index) => {
                      const itemNameId = `${formIdPrefix}-item-${item.id}-name`;
                      const itemNameErrorId = `${itemNameId}-error`;
                      const itemPriceId = `${formIdPrefix}-item-${item.id}-price`;
                      const itemPriceErrorId = `${itemPriceId}-error`;
                      const itemQtyId = `${formIdPrefix}-item-${item.id}-qty`;
                      const itemQtyErrorId = `${itemQtyId}-error`;
                      const itemConsumersErrorId = `${formIdPrefix}-item-${item.id}-consumers-error`;

                      return (
                        <Card className="gap-3" key={item.id} size="sm">
                          <CardContent className="space-y-3">
                            <form.Field name={`items[${index}].name`}>
                              {(nameField) => {
                                const errorMessage = getFieldErrorMessage(
                                  nameField.state.meta.errors
                                );
                                const hasError = errorMessage !== undefined;
                                return (
                                  <div className="space-y-1.5">
                                    <Label
                                      className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                                      htmlFor={itemNameId}
                                    >
                                      ITEM NAME
                                    </Label>
                                    <Input
                                      aria-describedby={
                                        hasError ? itemNameErrorId : undefined
                                      }
                                      aria-invalid={hasError}
                                      id={itemNameId}
                                      name={nameField.name}
                                      onBlur={nameField.handleBlur}
                                      onChange={(event) => {
                                        nameField.handleChange(
                                          event.target.value
                                        );
                                      }}
                                      placeholder="e.g. Masala Dosa"
                                      type="text"
                                      value={nameField.state.value}
                                    />
                                    {hasError ? (
                                      <p
                                        className="text-destructive text-xs"
                                        id={itemNameErrorId}
                                        role="alert"
                                      >
                                        {errorMessage}
                                      </p>
                                    ) : null}
                                  </div>
                                );
                              }}
                            </form.Field>

                            <div className="grid grid-cols-2 gap-3">
                              <form.Field name={`items[${index}].price`}>
                                {(priceField) => {
                                  const errorMessage = getFieldErrorMessage(
                                    priceField.state.meta.errors
                                  );
                                  const hasError = errorMessage !== undefined;
                                  return (
                                    <div className="space-y-1.5">
                                      <Label
                                        className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                                        htmlFor={itemPriceId}
                                      >
                                        UNIT PRICE
                                      </Label>
                                      <Input
                                        aria-describedby={
                                          hasError
                                            ? itemPriceErrorId
                                            : undefined
                                        }
                                        aria-invalid={hasError}
                                        autoComplete="off"
                                        className="tabular-nums"
                                        id={itemPriceId}
                                        inputMode="decimal"
                                        name={priceField.name}
                                        onBlur={priceField.handleBlur}
                                        onChange={(event) => {
                                          priceField.handleChange(
                                            event.target.value
                                          );
                                        }}
                                        placeholder="0.00"
                                        type="text"
                                        value={priceField.state.value}
                                      />
                                      {hasError ? (
                                        <p
                                          className="text-destructive text-xs"
                                          id={itemPriceErrorId}
                                          role="alert"
                                        >
                                          {errorMessage}
                                        </p>
                                      ) : null}
                                    </div>
                                  );
                                }}
                              </form.Field>

                              <form.Field name={`items[${index}].quantity`}>
                                {(qtyField) => {
                                  const errorMessage = getFieldErrorMessage(
                                    qtyField.state.meta.errors
                                  );
                                  const hasError = errorMessage !== undefined;
                                  return (
                                    <div className="space-y-1.5">
                                      <Label
                                        className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                                        htmlFor={itemQtyId}
                                      >
                                        QTY
                                      </Label>
                                      <Input
                                        aria-describedby={
                                          hasError ? itemQtyErrorId : undefined
                                        }
                                        aria-invalid={hasError}
                                        className="tabular-nums"
                                        id={itemQtyId}
                                        inputMode="numeric"
                                        min={1}
                                        name={qtyField.name}
                                        onBlur={qtyField.handleBlur}
                                        onChange={(event) => {
                                          const raw = event.target.value.trim();
                                          const parsed =
                                            raw.length === 0 ? 0 : Number(raw);
                                          qtyField.handleChange(
                                            Number.isNaN(parsed) ? 0 : parsed
                                          );
                                        }}
                                        step={1}
                                        type="number"
                                        value={
                                          qtyField.state.value > 0
                                            ? qtyField.state.value
                                            : ""
                                        }
                                      />
                                      {hasError ? (
                                        <p
                                          className="text-destructive text-xs"
                                          id={itemQtyErrorId}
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

                            <form.Field name={`items[${index}].consumedBy`}>
                              {(consumersField) => {
                                const errorMessage = getFieldErrorMessage(
                                  consumersField.state.meta.errors
                                );
                                const hasError = errorMessage !== undefined;
                                const consumerOptions = mergeUniqueNames(
                                  participants,
                                  consumersField.state.value
                                );
                                const selectedKeys = new Set(
                                  consumersField.state.value.map((consumer) =>
                                    normalizeName(consumer)
                                  )
                                );
                                const allSelected =
                                  consumerOptions.length > 0 &&
                                  consumerOptions.every((option) =>
                                    selectedKeys.has(normalizeName(option))
                                  );

                                return (
                                  <fieldset
                                    aria-describedby={
                                      hasError
                                        ? itemConsumersErrorId
                                        : undefined
                                    }
                                    aria-invalid={hasError}
                                    className="space-y-1.5"
                                  >
                                    <legend className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
                                      CONSUMED BY
                                    </legend>

                                    {consumerOptions.length > 0 ? (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <Button
                                          aria-pressed={allSelected}
                                          className="rounded-full"
                                          onClick={() => {
                                            consumersField.handleChange(
                                              allSelected
                                                ? []
                                                : [...consumerOptions]
                                            );
                                          }}
                                          size="xs"
                                          type="button"
                                          variant={
                                            allSelected ? "default" : "outline"
                                          }
                                        >
                                          Everyone
                                        </Button>
                                        {consumerOptions.map((option) => {
                                          const optionKey =
                                            normalizeName(option);
                                          const isSelected =
                                            selectedKeys.has(optionKey);
                                          return (
                                            <Button
                                              aria-pressed={isSelected}
                                              className="rounded-full"
                                              key={optionKey}
                                              onClick={() => {
                                                if (isSelected) {
                                                  consumersField.handleChange(
                                                    consumersField.state.value.filter(
                                                      (existing) =>
                                                        normalizeName(
                                                          existing
                                                        ) !== optionKey
                                                    )
                                                  );
                                                } else {
                                                  consumersField.handleChange([
                                                    ...consumersField.state
                                                      .value,
                                                    option,
                                                  ]);
                                                }
                                              }}
                                              size="xs"
                                              type="button"
                                              variant={
                                                isSelected
                                                  ? "default"
                                                  : "outline"
                                              }
                                            >
                                              {option}
                                            </Button>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p className="text-muted-foreground text-xs">
                                        Add participants above to assign this
                                        item.
                                      </p>
                                    )}

                                    {hasError ? (
                                      <p
                                        className="text-destructive text-xs"
                                        id={itemConsumersErrorId}
                                        role="alert"
                                      >
                                        {errorMessage}
                                      </p>
                                    ) : null}
                                  </fieldset>
                                );
                              }}
                            </form.Field>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              );
            }}
          </form.Field>
        )}
      </form.Subscribe>

      <Separator />

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button className="w-full sm:flex-1" size="lg" type="submit">
          <Save aria-hidden="true" />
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
  );
};
