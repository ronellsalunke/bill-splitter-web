import { Option, Schema, SchemaTransformation } from "effect";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PersistStorage, StorageValue } from "zustand/middleware";

import { BillSchema } from "@/domain/schemas";
import type { Bill } from "@/domain/schemas";
import { normalizeName } from "@/domain/split-engine";

export const BILLS_STORAGE_KEY = "bill-splitter-outing";
export const BILLS_STORAGE_VERSION = 1;

const LegacyRateToPercentRate = Schema.Finite.check(
  Schema.isGreaterThanOrEqualTo(0)
).pipe(
  Schema.decodeTo(
    Schema.Finite.check(Schema.isBetween({ maximum: 1, minimum: 0 })),
    SchemaTransformation.transform({
      decode: (rate) => Math.min(1, rate),
      encode: (rate) => rate,
    })
  )
);

const PersistedBillSchema = Schema.Struct({
  ...BillSchema.fields,
  serviceCharge: LegacyRateToPercentRate,
  taxRate: LegacyRateToPercentRate,
});

const hasUniqueBillIds = Schema.makeFilter(
  (bills: ReadonlyArray<Bill>) =>
    new Set(bills.map((bill) => bill.id)).size === bills.length ||
    "Bill IDs must be unique"
);

const PersistedBillsStateSchema = Schema.Struct({
  bills: Schema.Array(PersistedBillSchema).check(hasUniqueBillIds),
});

const PersistedBillsEnvelopeSchema = Schema.Struct({
  state: PersistedBillsStateSchema,
  version: Schema.Literal(BILLS_STORAGE_VERSION),
});

const decodePersistedState = Schema.decodeUnknownOption(
  PersistedBillsStateSchema
);

const decodeStorageEnvelopeJson = Schema.decodeUnknownOption(
  Schema.fromJsonString(PersistedBillsEnvelopeSchema)
);

interface PersistedBillsState {
  readonly bills: ReadonlyArray<Bill>;
}

export interface BillsState extends PersistedBillsState {
  readonly addBill: (bill: Bill) => void;
  readonly updateBill: (bill: Bill) => void;
  readonly deleteBill: (billId: string) => void;
  readonly clearOuting: () => void;
}

const EMPTY_PERSISTED_STATE: PersistedBillsState = {
  bills: [],
};

const getBrowserLocalStorage = (): Storage | null => {
  try {
    if (globalThis.localStorage === undefined) {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
};

const safeBillsStorage: PersistStorage<PersistedBillsState> = {
  getItem: (name): StorageValue<PersistedBillsState> | null => {
    const storage = getBrowserLocalStorage();
    if (!storage) {
      return null;
    }

    let raw: string | null;
    try {
      raw = storage.getItem(name);
    } catch {
      return {
        state: EMPTY_PERSISTED_STATE,
        version: BILLS_STORAGE_VERSION,
      };
    }

    if (raw === null) {
      return null;
    }

    const decoded = decodeStorageEnvelopeJson(raw);
    if (Option.isNone(decoded)) {
      return {
        state: EMPTY_PERSISTED_STATE,
        version: BILLS_STORAGE_VERSION,
      };
    }

    return {
      state: { bills: [...decoded.value.state.bills] },
      version: decoded.value.version,
    };
  },
  removeItem: (name): void => {
    const storage = getBrowserLocalStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(name);
    } catch {
      // Ignore storage access failures
    }
  },
  setItem: (name, value): void => {
    const storage = getBrowserLocalStorage();
    if (!storage) {
      return;
    }
    try {
      storage.setItem(name, JSON.stringify(value));
    } catch {
      // Ignore storage quota or access failures
    }
  },
};

export const useBillsStore = create<BillsState>()(
  persist(
    (set) => ({
      addBill: (bill) => {
        set((state) => {
          if (state.bills.some((existing) => existing.id === bill.id)) {
            return state;
          }
          return {
            bills: [...state.bills, bill],
          };
        });
      },
      bills: [],
      clearOuting: () => {
        set({ bills: [] });
      },
      deleteBill: (billId) => {
        set((state) => ({
          bills: state.bills.filter((existing) => existing.id !== billId),
        }));
      },
      updateBill: (bill) => {
        set((state) => ({
          bills: state.bills.map((existing) =>
            existing.id === bill.id ? bill : existing
          ),
        }));
      },
    }),
    {
      merge: (persistedState, currentState) => {
        const decoded = decodePersistedState(persistedState);
        if (Option.isNone(decoded)) {
          return {
            ...currentState,
            bills: [],
          };
        }
        return {
          ...currentState,
          bills: [...decoded.value.bills],
        };
      },
      migrate: (persistedState, version): PersistedBillsState => {
        if (version !== BILLS_STORAGE_VERSION) {
          return EMPTY_PERSISTED_STATE;
        }
        const decoded = decodePersistedState(persistedState);
        return Option.isSome(decoded)
          ? { bills: [...decoded.value.bills] }
          : EMPTY_PERSISTED_STATE;
      },
      name: BILLS_STORAGE_KEY,
      partialize: (state): PersistedBillsState => ({ bills: state.bills }),
      storage: safeBillsStorage,
      version: BILLS_STORAGE_VERSION,
    }
  )
);

export const selectOutingParticipants = (
  bills: ReadonlyArray<Bill>
): ReadonlyArray<string> => {
  const seen = new Set<string>();
  const names: Array<string> = [];

  const register = (rawName: string): void => {
    const trimmed = rawName.trim();
    if (trimmed.length === 0) {
      return;
    }
    const canonical = normalizeName(trimmed);
    if (!seen.has(canonical)) {
      seen.add(canonical);
      names.push(trimmed);
    }
  };

  for (const bill of bills) {
    for (const participant of bill.participants) {
      register(participant);
    }
    register(bill.paidBy);
    for (const item of bill.items) {
      for (const consumer of item.consumedBy) {
        register(consumer);
      }
    }
  }

  return names;
};
