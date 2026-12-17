import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ConsumersSelect } from "@/components/bills/ConsumersSelect";

interface ControlledSelectProps {
  readonly participants: ReadonlyArray<string>;
  readonly initialValue?: ReadonlyArray<string>;
}

const EMPTY_VALUE: ReadonlyArray<string> = [];

const ControlledConsumersSelect = ({
  participants,
  initialValue = EMPTY_VALUE,
}: ControlledSelectProps) => {
  const [value, setValue] = useState<Array<string>>([...initialValue]);

  return (
    <ConsumersSelect
      id="consumers-test"
      onChange={setValue}
      participants={participants}
      value={value}
    />
  );
};

describe("ConsumersSelect", () => {
  it("switches trigger label between placeholder, Everyone, and comma-separated names", async () => {
    const user = userEvent.setup();

    render(
      <ControlledConsumersSelect participants={["Alice", "Bob", "Carol"]} />
    );

    const trigger = screen.getByRole("button", { name: "select consumers..." });
    expect(trigger).toHaveTextContent("select consumers...");

    // Open popover and toggle Everyone on
    await user.click(trigger);
    await user.click(screen.getByRole("checkbox", { name: "Everyone" }));
    expect(trigger).toHaveTextContent("Everyone");

    // Uncheck Carol -> trigger shows comma-separated remaining names
    await user.click(screen.getByRole("checkbox", { name: "Carol" }));
    expect(trigger).toHaveTextContent("Alice, Bob");

    // Uncheck Alice -> trigger shows Bob
    await user.click(screen.getByRole("checkbox", { name: "Alice" }));
    expect(trigger).toHaveTextContent("Bob");

    // Uncheck Bob -> trigger returns to placeholder
    await user.click(screen.getByRole("checkbox", { name: "Bob" }));
    expect(trigger).toHaveTextContent("select consumers...");

    // Check Everyone again, then uncheck Everyone to clear all
    await user.click(screen.getByRole("checkbox", { name: "Everyone" }));
    expect(trigger).toHaveTextContent("Everyone");

    await user.click(screen.getByRole("checkbox", { name: "Everyone" }));
    expect(trigger).toHaveTextContent("select consumers...");
  });
});
