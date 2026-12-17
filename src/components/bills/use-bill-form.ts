import { useForm } from "@tanstack/react-form";
import { Schema } from "effect";

import { BillFormValuesSchema } from "@/domain/schemas";
import type { BillFormValues } from "@/domain/schemas";

export const BillFormValidator =
  Schema.toStandardSchemaV1(BillFormValuesSchema);

export const useBillForm = (options: {
  readonly defaultValues: BillFormValues;
  readonly onSubmit: (params: {
    readonly value: BillFormValues;
    readonly formApi: { readonly state: { readonly isDefaultValue: boolean } };
  }) => void;
}) =>
  useForm({
    defaultValues: options.defaultValues,
    onSubmit: options.onSubmit,
    validators: {
      onSubmit: BillFormValidator,
    },
  });

export type BillFormApi = ReturnType<typeof useBillForm>;

export const getFieldErrorMessage = (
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
