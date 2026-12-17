const MS_PER_DAY = 86_400_000;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  style: "currency",
});

const percentFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
  style: "percent",
});

const relativeTimeFormatter = new Intl.RelativeTimeFormat("en-IN", {
  numeric: "auto",
});

const sameYearDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

const fullDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export interface MoneyParts {
  whole: string;
  fraction: string;
}

export const formatMoney = (paise: number): string =>
  inrFormatter.format(paise / 100);

export const splitMoneyParts = (paise: number): MoneyParts => {
  const parts = inrFormatter.formatToParts(paise / 100);
  let whole = "";
  let fraction = "";

  for (const part of parts) {
    if (part.type === "decimal" || part.type === "fraction") {
      fraction += part.value;
    } else {
      whole += part.value;
    }
  }

  return { fraction, whole };
};

export const formatPercent = (rate: number): string =>
  percentFormatter.format(rate);

const startOfLocalDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const formatRelativeDate = (
  isoDate: string,
  now: Date = new Date()
): string => {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) {
    return "";
  }

  const dayDiff = Math.round(
    (startOfLocalDay(target) - startOfLocalDay(now)) / MS_PER_DAY
  );

  if (dayDiff >= -6 && dayDiff <= 1) {
    return relativeTimeFormatter.format(dayDiff, "day");
  }

  if (target.getFullYear() === now.getFullYear()) {
    return sameYearDateFormatter.format(target);
  }

  return fullDateFormatter.format(target);
};
