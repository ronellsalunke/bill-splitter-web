import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Paise } from "@/domain/schemas";
import type { Bill } from "@/domain/schemas";
import {
  BILLS_STORAGE_KEY,
  BILLS_STORAGE_VERSION,
  selectOutingParticipants,
  useBillsStore,
} from "@/stores/bills-store";

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();
  return {
    clear: () => {
      store.clear();
    },
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
    removeItem: (key) => {
      store.delete(key);
    },
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
};

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  amountPaidPaise: Paise.make(50_000),
  createdAt: "2026-12-17T10:00:00.000Z",
  id: "bill-1",
  items: [
    {
      consumedBy: ["Alice", "Bob"],
      id: "item-1",
      name: "Pasta",
      quantity: 1,
      unitPricePaise: Paise.make(50_000),
    },
  ],
  occasion: "Lunch",
  paidBy: "Alice",
  participants: ["Alice", "Bob"],
  serviceCharge: 0,
  taxRate: 0,
  ...overrides,
});

describe("useBillsStore", () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);
    useBillsStore.getState().clearOuting();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("supports addBill, updateBill, deleteBill, and clearOuting immutably", () => {
    const first = makeBill({ id: "bill-1", occasion: "Lunch" });
    const second = makeBill({
      id: "bill-2",
      occasion: "Coffee",
      paidBy: "Bob",
    });

    useBillsStore.getState().addBill(first);
    useBillsStore.getState().addBill(second);
    expect(useBillsStore.getState().bills).toEqual([first, second]);

    const updatedFirst = makeBill({
      amountPaidPaise: Paise.make(62_500),
      id: "bill-1",
      occasion: "Team Lunch",
    });
    useBillsStore.getState().updateBill(updatedFirst);
    expect(useBillsStore.getState().bills).toEqual([updatedFirst, second]);

    useBillsStore.getState().deleteBill("bill-1");
    expect(useBillsStore.getState().bills).toEqual([second]);

    useBillsStore.getState().clearOuting();
    expect(useBillsStore.getState().bills).toEqual([]);
  });

  it("persists bills to localStorage and round-trips through rehydration", async () => {
    const bill = makeBill({
      amountPaidPaise: Paise.make(126_000),
      id: "bill-persist",
      occasion: "Dinner at Cafe",
    });

    useBillsStore.getState().addBill(bill);

    const raw = storage.getItem(BILLS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed: unknown = JSON.parse(raw ?? "{}");
    expect(parsed).toEqual({
      state: { bills: [bill] },
      version: BILLS_STORAGE_VERSION,
    });

    // Reset in-memory state without touching storage, then rehydrate
    useBillsStore.setState({ bills: [] });
    storage.setItem(BILLS_STORAGE_KEY, raw ?? "");

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([bill]);
  });

  it("preserves legacy persisted outings with rates above 1 by clamping to 1", async () => {
    const legacyBill = {
      ...makeBill({ id: "bill-legacy", occasion: "Legacy Dinner" }),
      serviceCharge: 1.5,
      taxRate: 1.25,
    };
    storage.setItem(
      BILLS_STORAGE_KEY,
      JSON.stringify({
        state: { bills: [legacyBill] },
        version: BILLS_STORAGE_VERSION,
      })
    );

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([
      makeBill({
        id: "bill-legacy",
        occasion: "Legacy Dinner",
        serviceCharge: 1,
        taxRate: 1,
      }),
    ]);
  });

  it("degrades safely to empty bills on corrupt JSON in localStorage", async () => {
    useBillsStore.getState().addBill(makeBill());
    storage.setItem(BILLS_STORAGE_KEY, "{not valid json");

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([]);
  });

  it("degrades safely to empty bills on unsupported storage version", async () => {
    const bill = makeBill();
    useBillsStore.getState().addBill(bill);
    storage.setItem(
      BILLS_STORAGE_KEY,
      JSON.stringify({
        state: { bills: [bill] },
        version: 99,
      })
    );

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([]);
  });

  it("degrades safely to empty bills on partially invalid bill payloads", async () => {
    useBillsStore.getState().addBill(makeBill());
    storage.setItem(
      BILLS_STORAGE_KEY,
      JSON.stringify({
        state: {
          bills: [
            {
              ...makeBill(),
              amountPaidPaise: -100,
            },
          ],
        },
        version: BILLS_STORAGE_VERSION,
      })
    );

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([]);
  });

  it("ignores duplicate bill IDs in addBill and rejects duplicate persisted IDs", async () => {
    const first = makeBill({ id: "bill-dup", occasion: "First" });
    const duplicate = makeBill({ id: "bill-dup", occasion: "Second" });

    useBillsStore.getState().addBill(first);
    useBillsStore.getState().addBill(duplicate);
    expect(useBillsStore.getState().bills).toEqual([first]);

    storage.setItem(
      BILLS_STORAGE_KEY,
      JSON.stringify({
        state: { bills: [first, duplicate] },
        version: BILLS_STORAGE_VERSION,
      })
    );

    await useBillsStore.persist.rehydrate();
    expect(useBillsStore.getState().bills).toEqual([]);
  });
});

describe("selectOutingParticipants", () => {
  it("deduplicates names case-insensitively across participants, paidBy, and consumedBy while preserving first-seen casing", () => {
    const bills: ReadonlyArray<Bill> = [
      makeBill({
        id: "bill-1",
        items: [
          {
            consumedBy: ["alice", "Charlie"],
            id: "item-1",
            name: "Pizza",
            quantity: 1,
            unitPricePaise: Paise.make(30_000),
          },
        ],
        paidBy: "  BOB  ",
        participants: ["Alice", "bob", "   "],
      }),
      makeBill({
        id: "bill-2",
        items: [
          {
            consumedBy: ["charlie", "Dev"],
            id: "item-2",
            name: "Chai",
            quantity: 2,
            unitPricePaise: Paise.make(5000),
          },
        ],
        paidBy: "Esha",
        participants: ["ALICE", "dev"],
      }),
    ];

    expect(selectOutingParticipants(bills)).toEqual([
      "Alice",
      "bob",
      "Charlie",
      "dev",
      "Esha",
    ]);
  });

  it("returns an empty array when there are no bills", () => {
    expect(selectOutingParticipants([])).toEqual([]);
  });
});
