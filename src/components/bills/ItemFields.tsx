import { MinusIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useId } from "react";

import { ConsumersSelect } from "@/components/bills/ConsumersSelect";
import { getFieldErrorMessage } from "@/components/bills/use-bill-form";
import type { BillFormApi } from "@/components/bills/use-bill-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ItemFieldsProps {
  readonly form: BillFormApi;
  readonly itemId: string;
  readonly index: number;
  readonly canRemove: boolean;
  readonly participants: ReadonlyArray<string>;
  readonly onRemove: () => void;
}

export const ItemFields = ({
  form,
  itemId,
  index,
  canRemove,
  participants,
  onRemove,
}: ItemFieldsProps) => {
  const idPrefix = useId();
  const nameId = `${idPrefix}-${itemId}-name`;
  const nameErrorId = `${nameId}-error`;
  const priceId = `${idPrefix}-${itemId}-price`;
  const priceErrorId = `${priceId}-error`;
  const qtyErrorId = `${idPrefix}-${itemId}-qty-error`;
  const consumersId = `${idPrefix}-${itemId}-consumers`;
  const consumersErrorId = `${consumersId}-error`;

  return (
    <Card className="gap-3" size="sm">
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase tabular-nums">
            ITEM {index + 1}
          </span>
          <Button
            aria-label="Remove item"
            className="text-muted-foreground hover:text-destructive"
            disabled={!canRemove}
            onClick={onRemove}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <TrashIcon aria-hidden="true" className="size-3.5" />
          </Button>
        </div>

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
                  htmlFor={nameId}
                >
                  NAME
                </Label>
                <Input
                  aria-describedby={hasError ? nameErrorId : undefined}
                  aria-invalid={hasError}
                  id={nameId}
                  name={nameField.name}
                  onBlur={nameField.handleBlur}
                  onChange={(event) => {
                    nameField.handleChange(event.target.value);
                  }}
                  placeholder="e.g. Margherita Pizza"
                  type="text"
                  value={nameField.state.value}
                />
                {hasError ? (
                  <p
                    className="text-destructive text-xs"
                    id={nameErrorId}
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
                    htmlFor={priceId}
                  >
                    PRICE
                  </Label>
                  <Input
                    aria-describedby={hasError ? priceErrorId : undefined}
                    aria-invalid={hasError}
                    autoComplete="off"
                    className="tabular-nums"
                    id={priceId}
                    inputMode="decimal"
                    name={priceField.name}
                    onBlur={priceField.handleBlur}
                    onChange={(event) => {
                      priceField.handleChange(event.target.value);
                    }}
                    placeholder="0.00"
                    type="text"
                    value={priceField.state.value}
                  />
                  {hasError ? (
                    <p
                      className="text-destructive text-xs"
                      id={priceErrorId}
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
              const quantity = qtyField.state.value;

              return (
                <fieldset
                  aria-describedby={hasError ? qtyErrorId : undefined}
                  className="space-y-1.5"
                >
                  <legend className="text-muted-foreground mb-1.5 block text-[11px] font-medium tracking-widest uppercase">
                    QTY
                  </legend>
                  <div className="border-input dark:bg-input/30 flex h-8 items-center justify-between rounded-lg border px-1">
                    <Button
                      aria-label="Decrease quantity"
                      className="hover:bg-destructive/10 hover:text-destructive"
                      disabled={quantity <= 1}
                      onClick={() => {
                        qtyField.handleChange(Math.max(1, quantity - 1));
                        qtyField.handleBlur();
                      }}
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    >
                      <MinusIcon aria-hidden="true" className="size-3.5" />
                    </Button>
                    <span
                      aria-live="polite"
                      className="min-w-8 text-center text-sm font-medium tabular-nums select-none"
                    >
                      {quantity}
                    </span>
                    <Button
                      aria-label="Increase quantity"
                      className="hover:bg-emerald-600/15 hover:text-emerald-700 dark:hover:bg-emerald-400/15 dark:hover:text-emerald-300"
                      onClick={() => {
                        qtyField.handleChange(quantity + 1);
                        qtyField.handleBlur();
                      }}
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    >
                      <PlusIcon aria-hidden="true" className="size-3.5" />
                    </Button>
                  </div>
                  {hasError ? (
                    <p
                      className="text-destructive text-xs"
                      id={qtyErrorId}
                      role="alert"
                    >
                      {errorMessage}
                    </p>
                  ) : null}
                </fieldset>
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

            return (
              <div className="space-y-1.5">
                <Label
                  className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
                  htmlFor={consumersId}
                >
                  CONSUMERS
                </Label>
                <ConsumersSelect
                  ariaDescribedBy={hasError ? consumersErrorId : undefined}
                  ariaInvalid={hasError}
                  id={consumersId}
                  onBlur={consumersField.handleBlur}
                  onChange={(nextValue) => {
                    consumersField.handleChange(nextValue);
                  }}
                  participants={participants}
                  value={consumersField.state.value}
                />
                {hasError ? (
                  <p
                    className="text-destructive text-xs"
                    id={consumersErrorId}
                    role="alert"
                  >
                    {errorMessage}
                  </p>
                ) : null}
              </div>
            );
          }}
        </form.Field>
      </CardContent>
    </Card>
  );
};
