import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeName } from "@/domain/split-engine";

export interface ParticipantsBarProps {
  readonly participants: ReadonlyArray<string>;
  readonly suggestions?: ReadonlyArray<string>;
  readonly onAdd: (name: string) => void;
  readonly onRemove: (name: string) => void;
}

const getInitial = (name: string): string => {
  const firstChar = name.trim().charAt(0);
  return firstChar.length > 0 ? firstChar.toUpperCase() : "?";
};

const EMPTY_SUGGESTIONS: ReadonlyArray<string> = [];

export const ParticipantsBar = ({
  participants,
  suggestions = EMPTY_SUGGESTIONS,
  onAdd,
  onRemove,
}: ParticipantsBarProps) => {
  const inputId = useId();
  const [draftName, setDraftName] = useState("");

  const existingKeys = new Set(
    participants.map((participant) => normalizeName(participant))
  );

  const availableSuggestions = suggestions.filter(
    (suggestion) => !existingKeys.has(normalizeName(suggestion))
  );

  const commitName = (rawName: string): void => {
    const trimmed = rawName.trim();
    if (trimmed.length === 0) {
      return;
    }
    if (existingKeys.has(normalizeName(trimmed))) {
      setDraftName("");
      return;
    }
    onAdd(trimmed);
    setDraftName("");
  };

  return (
    <section className="space-y-3">
      <Label
        className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase"
        htmlFor={inputId}
      >
        PARTICIPANTS
      </Label>

      <div className="flex items-center gap-2">
        <Input
          autoComplete="off"
          id={inputId}
          onChange={(event) => {
            setDraftName(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitName(draftName);
            }
          }}
          placeholder="Add name..."
          type="text"
          value={draftName}
        />
        <Button
          aria-label="Add participant"
          disabled={draftName.trim().length === 0}
          onClick={() => {
            commitName(draftName);
          }}
          size="icon"
          type="button"
          variant="outline"
        >
          <PlusIcon aria-hidden="true" />
        </Button>
      </div>

      {participants.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {participants.map((name) => (
            <span
              className="bg-secondary text-secondary-foreground inline-flex items-center gap-1.5 rounded-full py-1 pr-1.5 pl-1 text-sm"
              key={normalizeName(name)}
            >
              <span
                aria-hidden="true"
                className="bg-primary text-primary-foreground inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs leading-none font-semibold"
              >
                <span className="[text-box-edge:cap_alphabetic] [text-box-trim:trim-both]">
                  {getInitial(name)}
                </span>
              </span>
              <span className="max-w-36 truncate font-medium">{name}</span>
              <button
                aria-label={`Remove ${name}`}
                className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-5 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
                onClick={() => {
                  onRemove(name);
                }}
                type="button"
              >
                <XIcon aria-hidden="true" className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-xs">no participants yet</p>
      )}

      {availableSuggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground text-xs">from outing:</span>
          {availableSuggestions.map((suggestion) => (
            <Button
              className="rounded-full"
              key={normalizeName(suggestion)}
              onClick={() => {
                commitName(suggestion);
              }}
              size="xs"
              type="button"
              variant="outline"
            >
              <PlusIcon aria-hidden="true" className="size-3" />
              <span>{suggestion}</span>
            </Button>
          ))}
        </div>
      ) : null}
    </section>
  );
};
