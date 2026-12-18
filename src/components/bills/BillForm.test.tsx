import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BillForm } from "@/components/bills/BillForm";
import { Paise } from "@/domain/schemas";
import type { Bill } from "@/domain/schemas";

vi.mock("@tanstack/react-router", () => ({
  useBlocker: () => ({
    proceed: vi.fn<() => void>(),
    reset: vi.fn<() => void>(),
    status: "idle" as const,
  }),
}));

const noop = (): void => undefined;

const queryById = (id: string): Element | null =>
  document.querySelector(`[id="${id}"]`);

describe("BillForm", () => {
  it("renders accessible inline errors with aria-invalid and aria-describedby on invalid submit", async () => {
    const user = userEvent.setup();
    const onSubmitBill = vi.fn<(bill: Bill) => void>();

    render(<BillForm onSubmitBill={onSubmitBill} outingSuggestions={[]} />);

    await user.click(screen.getByRole("button", { name: /save bill/iu }));

    await waitFor(() => {
      const amountInput = screen.getByLabelText(/amount paid/iu);
      expect(amountInput).toHaveAttribute("aria-invalid", "true");
      const describedBy = amountInput.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      if (describedBy !== null && describedBy.length > 0) {
        const errorEl = queryById(describedBy);
        expect(errorEl).toBeInTheDocument();
        expect(errorEl).toHaveAttribute("role", "alert");
      }
    });

    const itemNameInput = screen.getByLabelText(/^name$/iu);
    expect(itemNameInput).toHaveAttribute("aria-invalid", "true");
    const itemNameErrorId = itemNameInput.getAttribute("aria-describedby");
    expect(itemNameErrorId).toBeTruthy();
    if (itemNameErrorId !== null && itemNameErrorId.length > 0) {
      expect(queryById(itemNameErrorId)).toBeInTheDocument();
    }

    expect(onSubmitBill).not.toHaveBeenCalled();
  });

  it("preserves exact string-buffered numeric entry without snapping", async () => {
    const user = userEvent.setup();

    render(<BillForm onSubmitBill={noop} outingSuggestions={[]} />);

    const amountInput = screen.getByLabelText(/amount paid/iu);
    await user.type(amountInput, "12.");
    expect(amountInput).toHaveValue("12.");

    const priceInput = screen.getByLabelText(/^price$/iu);
    await user.type(priceInput, "0.50");
    expect(priceInput).toHaveValue("0.50");
  });

  it("updates Paid by and item consumer options when participants are added", async () => {
    const user = userEvent.setup();

    render(<BillForm onSubmitBill={noop} outingSuggestions={[]} />);

    const participantsInput = screen.getByLabelText(/participants/iu);
    await user.type(participantsInput, "Alice{Enter}");
    await user.type(participantsInput, "Bob{Enter}");

    // Open Paid by select and verify both participants appear as options
    const paidByTrigger = screen.getByLabelText(/paid by/iu);
    await user.click(paidByTrigger);
    expect(screen.getByRole("option", { name: "Alice" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Bob" })).toBeVisible();
    await user.click(screen.getByRole("option", { name: "Alice" }));

    // Open Consumers popover and verify Everyone + participants appear
    const consumersTrigger = screen.getByLabelText(/consumers/iu);
    await user.click(consumersTrigger);
    expect(screen.getByRole("checkbox", { name: "Everyone" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Alice" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Bob" })).toBeVisible();
  });

  it("supports item array operations and quantity stepper", async () => {
    const user = userEvent.setup();

    render(<BillForm onSubmitBill={noop} outingSuggestions={[]} />);

    // Last remaining item cannot be removed; decrease quantity disabled at 1
    expect(screen.getByRole("button", { name: "Remove item" })).toBeDisabled();
    const decreaseBtn = screen.getByRole("button", {
      name: "Decrease quantity",
    });
    const increaseBtn = screen.getByRole("button", {
      name: "Increase quantity",
    });
    expect(decreaseBtn).toBeDisabled();

    // Increase qty to 2 -> decrease button enables
    await user.click(increaseBtn);
    expect(decreaseBtn).toBeEnabled();

    // Decrease qty back to 1 -> decrement disables again
    await user.click(decreaseBtn);
    expect(decreaseBtn).toBeDisabled();

    // Add a second item -> remove buttons become enabled
    await user.click(screen.getByRole("button", { name: /add item/iu }));
    const removeButtons = screen.getAllByRole("button", {
      name: "Remove item",
    });
    expect(removeButtons).toHaveLength(2);
    expect(removeButtons[0]).toBeEnabled();
    expect(removeButtons[1]).toBeEnabled();

    // Remove second item -> back to 1 item with remove disabled
    const [, secondRemoveBtn] = removeButtons;
    expect(secondRemoveBtn).toBeDefined();
    if (secondRemoveBtn !== undefined) {
      await user.click(secondRemoveBtn);
    }
    expect(screen.getAllByRole("button", { name: "Remove item" })).toHaveLength(
      1
    );
    expect(screen.getByRole("button", { name: "Remove item" })).toBeDisabled();
  });

  it("submits a valid form and calls onSubmitBill with exact branded Paise domain Bill", async () => {
    const user = userEvent.setup();
    const submittedBills: Array<Bill> = [];
    const onSubmitBill = vi.fn<(bill: Bill) => void>((bill: Bill) => {
      submittedBills.push(bill);
    });

    render(<BillForm onSubmitBill={onSubmitBill} outingSuggestions={[]} />);

    const participantsInput = screen.getByLabelText(/participants/iu);
    await user.type(participantsInput, "Asha{Enter}");
    await user.type(participantsInput, "Ravi{Enter}");

    await user.type(screen.getByLabelText(/occasion/iu), "Cafe Lunch");

    await user.click(screen.getByLabelText(/paid by/iu));
    await user.click(screen.getByRole("option", { name: "Asha" }));

    await user.type(screen.getByLabelText(/^name$/iu), "Cold Brew");
    await user.type(screen.getByLabelText(/^price$/iu), "250.50");
    await user.click(screen.getByRole("button", { name: "Increase quantity" }));

    await user.click(screen.getByLabelText(/consumers/iu));
    await user.click(screen.getByRole("checkbox", { name: "Everyone" }));

    const taxInput = screen.getByLabelText(/tax \(%\)/iu);
    await user.clear(taxInput);
    await user.type(taxInput, "5");

    await user.type(screen.getByLabelText(/amount paid/iu), "526.05");

    await user.click(screen.getByRole("button", { name: /save bill/iu }));

    await waitFor(() => {
      expect(onSubmitBill).toHaveBeenCalledTimes(1);
    });

    const [submitted] = submittedBills;
    expect(submitted).toBeDefined();
    expect(submitted).toEqual({
      amountPaidPaise: Paise.make(52_605),
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/u),
      id: expect.stringMatching(/^.+$/u),
      items: [
        {
          consumedBy: ["Asha", "Ravi"],
          id: expect.stringMatching(/^.+$/u),
          name: "Cold Brew",
          quantity: 2,
          unitPricePaise: Paise.make(25_050),
        },
      ],
      occasion: "Cafe Lunch",
      paidBy: "Asha",
      participants: ["Asha", "Ravi"],
      serviceCharge: 0,
      taxRate: 0.05,
    });
  });
});
