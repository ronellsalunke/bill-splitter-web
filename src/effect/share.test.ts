import { Cause, Effect, Exit, Option } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Paise } from "@/domain/schemas";
import type { PaymentPlan } from "@/domain/schemas";
import { ShareError } from "@/effect/errors";
import { formatSettlementText, shareOrCopySettlement } from "@/effect/share";
import { formatMoney } from "@/lib/format";

const samplePlans: ReadonlyArray<PaymentPlan> = [
  {
    breakdown: [],
    debtor: "Charlie",
    payments: [{ amountPaise: Paise.make(90_750), to: "Alice" }],
    totalOwedPaise: Paise.make(90_750),
  },
  {
    breakdown: [],
    debtor: "Dev",
    payments: [
      { amountPaise: Paise.make(12_000), to: "Alice" },
      { amountPaise: Paise.make(4500), to: "Bob" },
    ],
    totalOwedPaise: Paise.make(16_500),
  },
];

describe("formatSettlementText", () => {
  it("returns an all-settled message when there are no plans", () => {
    expect(formatSettlementText([])).toBe("All settled up!");
    expect(formatSettlementText([], "Dinner")).toBe("All settled up!");
  });

  it("formats a single-bill settlement with the occasion header", () => {
    const text = formatSettlementText([samplePlans[0]], "Dinner at Cafe");
    expect(text).toBe(
      [
        "Bill Splitter — Dinner at Cafe",
        `Charlie → Alice: ${formatMoney(90_750)}`,
      ].join("\n")
    );
  });

  it("formats a multi-plan whole-outing settlement", () => {
    const text = formatSettlementText(samplePlans);
    expect(text).toBe(
      [
        "Bill Splitter — Outing Settlement",
        `Charlie → Alice: ${formatMoney(90_750)}`,
        `Dev → Alice: ${formatMoney(12_000)}`,
        `Dev → Bob: ${formatMoney(4500)}`,
      ].join("\n")
    );
  });
});

describe("shareOrCopySettlement", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 'shared' when navigator.share succeeds", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });

    const result = await Effect.runPromise(
      shareOrCopySettlement("summary text", "Dinner")
    );

    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledWith({
      text: "summary text",
      title: "Dinner",
    });
  });

  it("returns 'cancelled' when navigator.share is aborted by the user", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("Share cancelled", "AbortError"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      clipboard: { writeText },
      share,
    });

    const result = await Effect.runPromise(
      shareOrCopySettlement("summary text")
    );

    expect(result).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("falls back to clipboard when navigator.share throws a non-abort error", async () => {
    const share = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      clipboard: { writeText },
      share,
    });

    const result = await Effect.runPromise(
      shareOrCopySettlement("summary text")
    );

    expect(result).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("summary text");
  });

  it("copies directly to clipboard when navigator.share is unavailable", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      clipboard: { writeText },
    });

    const result = await Effect.runPromise(
      shareOrCopySettlement("summary text")
    );

    expect(result).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("summary text");
  });

  it("fails with ShareError when neither share nor clipboard is available", async () => {
    vi.stubGlobal("navigator", {});

    const exit = await Effect.runPromiseExit(
      shareOrCopySettlement("summary text")
    );

    expect(Exit.isFailure(exit)).toBe(true);
    if (Exit.isFailure(exit)) {
      const error = Cause.findErrorOption(exit.cause);
      expect(Option.isSome(error)).toBe(true);
      if (Option.isSome(error)) {
        expect(error.value).toBeInstanceOf(ShareError);
        expect(error.value._tag).toBe("ShareError");
      }
    }
  });
});
