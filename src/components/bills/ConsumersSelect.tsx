import { CaretDownIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { normalizeName } from "@/domain/split-engine";

export interface ConsumersSelectProps {
  readonly id?: string;
  readonly participants: ReadonlyArray<string>;
  readonly value: ReadonlyArray<string>;
  readonly onChange: (nextValue: Array<string>) => void;
  readonly onBlur?: () => void;
  readonly ariaDescribedBy?: string;
  readonly ariaInvalid?: boolean;
}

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

export const ConsumersSelect = ({
  id,
  participants,
  value,
  onChange,
  onBlur,
  ariaDescribedBy,
  ariaInvalid = false,
}: ConsumersSelectProps) => {
  const baseId = useId();
  const options = mergeUniqueNames(participants, value);
  const selectedKeys = new Set(value.map((name) => normalizeName(name)));
  const selectedOptions = options.filter((option) =>
    selectedKeys.has(normalizeName(option))
  );

  const allSelected =
    options.length > 0 && selectedOptions.length === options.length;
  const someSelected = selectedOptions.length > 0 && !allSelected;

  let displayLabel = "select consumers...";
  if (allSelected) {
    displayLabel = "Everyone";
  } else if (selectedOptions.length > 0) {
    displayLabel = selectedOptions.join(", ");
  }

  const isPlaceholder = selectedOptions.length === 0;
  const everyoneId = `${baseId}-everyone`;

  const handleToggleEveryone = (checked: boolean): void => {
    onChange(checked ? [...options] : []);
  };

  const handleToggleOption = (option: string, checked: boolean): void => {
    const optionKey = normalizeName(option);
    if (checked) {
      const exists = value.some(
        (existing) => normalizeName(existing) === optionKey
      );
      if (!exists) {
        onChange([...value, option]);
      }
      return;
    }

    onChange(value.filter((existing) => normalizeName(existing) !== optionKey));
  };

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) {
          onBlur?.();
        }
      }}
    >
      <PopoverTrigger
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        className={cn(
          "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex h-8 w-full items-center justify-between gap-2 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-left text-sm transition-colors outline-none select-none focus-visible:ring-3 aria-invalid:ring-3",
          isPlaceholder && "text-muted-foreground"
        )}
        id={id}
        type="button"
      >
        <span className="truncate">{displayLabel}</span>
        <CaretDownIcon
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0"
        />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-(--anchor-width) min-w-56 gap-1 p-1.5"
      >
        {options.length > 0 ? (
          <>
            <label
              className="hover:bg-accent hover:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium select-none"
              htmlFor={everyoneId}
            >
              <Checkbox
                checked={allSelected}
                id={everyoneId}
                indeterminate={someSelected}
                onCheckedChange={(checked) => {
                  handleToggleEveryone(checked);
                }}
              />
              <span>Everyone</span>
            </label>

            <Separator className="my-0.5" />

            <div className="max-h-52 space-y-0.5 overflow-y-auto">
              {options.map((option) => {
                const optionKey = normalizeName(option);
                const optionId = `${baseId}-option-${optionKey}`;
                const isSelected = selectedKeys.has(optionKey);

                return (
                  <label
                    className="hover:bg-accent hover:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm select-none"
                    htmlFor={optionId}
                    key={optionKey}
                  >
                    <Checkbox
                      checked={isSelected}
                      id={optionId}
                      onCheckedChange={(checked) => {
                        handleToggleOption(option, checked);
                      }}
                    />
                    <span className="truncate">{option}</span>
                  </label>
                );
              })}
            </div>
          </>
        ) : (
          <p className="text-muted-foreground px-2 py-1.5 text-xs">
            Add participants above to assign this item.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
};
