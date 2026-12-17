export interface BillItem {
  id: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  consumedBy: ReadonlyArray<string>;
}

export interface Bill {
  id: string;
  occasion: string;
  createdAt: string;
  participants: ReadonlyArray<string>;
  paidBy: string;
  amountPaidPaise: number;
  taxRate: number;
  serviceCharge: number;
  items: ReadonlyArray<BillItem>;
}

export interface ItemShare {
  billId: string;
  occasion: string;
  itemName: string;
  paidBy: string;
  sharePaise: number;
}

export interface Payment {
  to: string;
  amountPaise: number;
}

export interface PaymentPlan {
  debtor: string;
  totalOwedPaise: number;
  payments: ReadonlyArray<Payment>;
  breakdown: ReadonlyArray<ItemShare>;
}

const daysAgoIso = (daysAgo: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString();
};

export const FIXTURE_BILLS: ReadonlyArray<Bill> = [
  {
    amountPaidPaise: 126_000,
    createdAt: daysAgoIso(0),
    id: "bill-dinner-cafe",
    items: [
      {
        consumedBy: ["Alice", "Bob"],
        id: "item-pasta",
        name: "Truffle Pasta",
        quantity: 1,
        unitPricePaise: 40_000,
      },
      {
        consumedBy: ["Alice", "Bob", "Charlie"],
        id: "item-pizza",
        name: "Wood-Fired Pizza",
        quantity: 1,
        unitPricePaise: 60_000,
      },
      {
        consumedBy: ["Charlie"],
        id: "item-cold-brew",
        name: "Cold Brew",
        quantity: 1,
        unitPricePaise: 20_000,
      },
    ],
    occasion: "Dinner at Cafe",
    paidBy: "Alice",
    participants: ["Alice", "Bob", "Charlie"],
    serviceCharge: 0,
    taxRate: 0.05,
  },
  {
    amountPaidPaise: 94_500,
    createdAt: daysAgoIso(1),
    id: "bill-movie-night",
    items: [
      {
        consumedBy: ["Alice", "Bob", "Charlie"],
        id: "item-tickets",
        name: "IMAX Tickets",
        quantity: 2,
        unitPricePaise: 30_000,
      },
      {
        consumedBy: ["Bob", "Charlie"],
        id: "item-popcorn",
        name: "Caramel Popcorn & Nachos",
        quantity: 1,
        unitPricePaise: 30_000,
      },
    ],
    occasion: "Movie Night",
    paidBy: "Bob",
    participants: ["Alice", "Bob", "Charlie"],
    serviceCharge: 0.05,
    taxRate: 0.05,
  },
  {
    amountPaidPaise: 36_000,
    createdAt: daysAgoIso(3),
    id: "bill-late-night-chai",
    items: [
      {
        consumedBy: ["Alice", "Bob", "Charlie", "Dev"],
        id: "item-chai",
        name: "Masala Chai",
        quantity: 4,
        unitPricePaise: 6000,
      },
      {
        consumedBy: ["Charlie", "Dev"],
        id: "item-bun-maska",
        name: "Bun Maska",
        quantity: 2,
        unitPricePaise: 6000,
      },
    ],
    occasion: "Late Night Chai",
    paidBy: "Alice",
    participants: ["Alice", "Bob", "Charlie", "Dev"],
    serviceCharge: 0,
    taxRate: 0,
  },
];

export const FIXTURE_PAYMENT_PLANS: ReadonlyArray<PaymentPlan> = [
  {
    breakdown: [
      {
        billId: "bill-dinner-cafe",
        itemName: "Wood-Fired Pizza",
        occasion: "Dinner at Cafe",
        paidBy: "Alice",
        sharePaise: 21_000,
      },
      {
        billId: "bill-dinner-cafe",
        itemName: "Cold Brew",
        occasion: "Dinner at Cafe",
        paidBy: "Alice",
        sharePaise: 21_000,
      },
      {
        billId: "bill-movie-night",
        itemName: "IMAX Tickets",
        occasion: "Movie Night",
        paidBy: "Bob",
        sharePaise: 21_000,
      },
      {
        billId: "bill-movie-night",
        itemName: "Caramel Popcorn & Nachos",
        occasion: "Movie Night",
        paidBy: "Bob",
        sharePaise: 15_750,
      },
      {
        billId: "bill-late-night-chai",
        itemName: "Masala Chai",
        occasion: "Late Night Chai",
        paidBy: "Alice",
        sharePaise: 6000,
      },
      {
        billId: "bill-late-night-chai",
        itemName: "Bun Maska",
        occasion: "Late Night Chai",
        paidBy: "Alice",
        sharePaise: 6000,
      },
    ],
    debtor: "Charlie",
    payments: [{ amountPaise: 90_750, to: "Alice" }],
    totalOwedPaise: 90_750,
  },
  {
    breakdown: [
      {
        billId: "bill-late-night-chai",
        itemName: "Masala Chai",
        occasion: "Late Night Chai",
        paidBy: "Alice",
        sharePaise: 6000,
      },
      {
        billId: "bill-late-night-chai",
        itemName: "Bun Maska",
        occasion: "Late Night Chai",
        paidBy: "Alice",
        sharePaise: 6000,
      },
    ],
    debtor: "Dev",
    payments: [
      { amountPaise: 2250, to: "Alice" },
      { amountPaise: 9750, to: "Bob" },
    ],
    totalOwedPaise: 12_000,
  },
];
