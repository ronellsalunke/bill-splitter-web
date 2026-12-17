import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ParticipantsBar } from "@/components/bills/ParticipantsBar";
import { normalizeName } from "@/domain/split-engine";

interface ControlledBarProps {
  readonly initialParticipants?: ReadonlyArray<string>;
  readonly suggestions?: ReadonlyArray<string>;
  readonly onAddSpy?: (name: string) => void;
  readonly onFormSubmit?: () => void;
}

const EMPTY_NAMES: ReadonlyArray<string> = [];

const ControlledParticipantsBar = ({
  initialParticipants = EMPTY_NAMES,
  suggestions = EMPTY_NAMES,
  onAddSpy,
  onFormSubmit,
}: ControlledBarProps) => {
  const [participants, setParticipants] = useState<Array<string>>([
    ...initialParticipants,
  ]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onFormSubmit?.();
      }}
    >
      <ParticipantsBar
        onAdd={(name) => {
          onAddSpy?.(name);
          setParticipants((prev) => [...prev, name]);
        }}
        onRemove={(name) => {
          const targetKey = normalizeName(name);
          setParticipants((prev) =>
            prev.filter((entry) => normalizeName(entry) !== targetKey)
          );
        }}
        participants={participants}
        suggestions={suggestions}
      />
    </form>
  );
};

describe("ParticipantsBar", () => {
  it("adds a trimmed participant chip on Enter without submitting the enclosing form", async () => {
    const user = userEvent.setup();
    const onFormSubmit = vi.fn<() => void>();
    const onAddSpy = vi.fn<(name: string) => void>();

    render(
      <ControlledParticipantsBar
        onAddSpy={onAddSpy}
        onFormSubmit={onFormSubmit}
      />
    );

    const input = screen.getByLabelText(/participants/iu);
    await user.type(input, "  Alice  {Enter}");

    expect(onFormSubmit).not.toHaveBeenCalled();
    expect(onAddSpy).toHaveBeenCalledWith("Alice");
    const chipLabel = screen.getByText("Alice");
    expect(chipLabel.textContent).toBe("Alice");
    expect(input).toHaveValue("");
  });

  it("prevents duplicate chips case-insensitively", async () => {
    const user = userEvent.setup();

    render(<ControlledParticipantsBar initialParticipants={["Alice"]} />);

    const input = screen.getByLabelText(/participants/iu);
    await user.type(input, "alice{Enter}");
    await user.type(input, "ALICE{Enter}");

    expect(screen.getAllByText(/^alice$/iu)).toHaveLength(1);
    expect(input).toHaveValue("");
  });

  it("removes a participant chip via its accessible remove button", async () => {
    const user = userEvent.setup();

    render(
      <ControlledParticipantsBar initialParticipants={["Alice", "Bob"]} />
    );

    await user.click(screen.getByRole("button", { name: "Remove Alice" }));

    expect(screen.queryByText("Alice")).not.toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();
  });

  it("adds an outing suggestion on click and removes it from suggestions", async () => {
    const user = userEvent.setup();

    render(
      <ControlledParticipantsBar
        initialParticipants={["Alice"]}
        suggestions={["Alice", "Ravi", "Neha"]}
      />
    );

    // Alice is already a participant so only Ravi and Neha appear as suggestions
    expect(
      screen.queryByRole("button", { name: "Alice" })
    ).not.toBeInTheDocument();
    const raviSuggestion = screen.getByRole("button", { name: "Ravi" });

    await user.click(raviSuggestion);

    expect(screen.getByRole("button", { name: "Remove Ravi" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Ravi" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Neha" })).toBeInTheDocument();
  });
});
