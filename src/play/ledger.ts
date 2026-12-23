// E0 (PLAN_ECONOMY.md): the ledger, money in and money out by category. Pure (no three.js, no DOM). The game keeps two:
// one for this session and one in the saved progress ("in all"); the phone's Wallet shows both.

/** Everything money can come from, in the order the Wallet lists it. 'earlier': earned before there was a ledger. */
export const INCOME = ['delivery', 'taxi', 'ride', 'express', 'cargo', 'airport', 'sentral', 'courier', 'tour', 'freight', 'ferry', 'photo', 'trials', 'stories', 'rental', 'earlier'] as const;
/** Everything money can go on. 'earlier': spent before there was a ledger. */
export const SPENDING = ['souvenirs', 'repair', 'fuel', 'upgrades', 'paint', 'clothes', 'hire', 'vehicles', 'home', 'upkeep', 'fines', 'trials', 'earlier'] as const;
export type IncomeCategory = (typeof INCOME)[number];
export type SpendCategory = (typeof SPENDING)[number];

export const INCOME_LABEL: Record<IncomeCategory, string> = {
  delivery: 'Food delivery', taxi: 'Taxi fares', ride: 'E-hail rides', express: 'Kapcai express', cargo: 'Pickup cargo', airport: 'Airport', sentral: 'Kuching Sentral', courier: 'Courier rounds', tour: 'Tours', freight: 'Lorry freight', ferry: 'River ferry', photo: 'Photographs', trials: 'Time trials', stories: 'Stories & commissions', rental: 'Vehicles rented out', earlier: 'Before the Wallet',
};
export const SPENDING_LABEL: Record<SpendCategory, string> = {
  souvenirs: 'Studio prints', repair: 'Repairs', fuel: 'Fuel', upgrades: 'Upgrades', paint: 'Paint', clothes: 'Clothes', hire: 'Vehicle hire', vehicles: 'Vehicles bought', home: 'Home', upkeep: 'Road tax', fines: 'Fines', trials: 'Time trial entries', earlier: 'Before the Wallet',
};

/** Ringgit by category; a category with nothing in it is absent. */
export interface Ledger {
  in: Partial<Record<IncomeCategory, number>>;
  out: Partial<Record<SpendCategory, number>>;
}

export const emptyLedger = (): Ledger => ({ in: {}, out: {} });

/** Held to whole sen, so that many small amounts add up exactly. */
const cents = (rm: number): number => Math.round(rm * 100) / 100;

function add<C extends string>(side: Partial<Record<C, number>>, category: C, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  side[category] = cents((side[category] ?? 0) + amount);
}

/** Money in. An amount that is not a positive number is ignored. */
export function recordIncome(l: Ledger, category: IncomeCategory, amount: number): void { add(l.in, category, amount); }
/** Money out. An amount that is not a positive number is ignored. */
export function recordSpending(l: Ledger, category: SpendCategory, amount: number): void { add(l.out, category, amount); }
/** E2b: money spent that came back (a refund): taken out of the category again, never below 0. */
export function refundSpending(l: Ledger, category: SpendCategory, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const left = cents((l.out[category] ?? 0) - amount);
  if (left > 0) l.out[category] = left;
  else delete l.out[category];
}

const sum = (side: Partial<Record<string, number>>): number => cents(Object.values(side).reduce<number>((s, v) => s + (v ?? 0), 0));
export const totalIncome = (l: Ledger): number => sum(l.in);
export const totalSpending = (l: Ledger): number => sum(l.out);

/** One line of the Wallet: a category with money in it, this session and in all. */
export interface LedgerRow { id: string; label: string; session: number; all: number }

function rows<C extends string>(order: readonly C[], label: Record<C, string>, session: Partial<Record<C, number>>, all: Partial<Record<C, number>>): LedgerRow[] {
  return order.filter((c) => (session[c] ?? 0) > 0 || (all[c] ?? 0) > 0).map((c) => ({ id: c, label: label[c], session: session[c] ?? 0, all: all[c] ?? 0 }));
}

export const incomeRows = (session: Ledger, all: Ledger): LedgerRow[] => rows(INCOME, INCOME_LABEL, session.in, all.in);
export const spendingRows = (session: Ledger, all: Ledger): LedgerRow[] => rows(SPENDING, SPENDING_LABEL, session.out, all.out);

/** A saved ledger read back: unknown categories and anything that is not an amount from 0 to 1e9 are dropped. */
export function parseLedger(v: unknown): Ledger {
  const out = emptyLedger();
  if (!v || typeof v !== 'object') return out;
  const { in: i, out: o } = v as { in?: unknown; out?: unknown };
  const read = <C extends string>(from: unknown, order: readonly C[], into: Partial<Record<C, number>>) => {
    if (!from || typeof from !== 'object') return;
    for (const c of order) {
      const x = (from as Record<string, unknown>)[c];
      if (typeof x === 'number' && x <= 1e9) add(into, c, x);
    }
  };
  read(i, INCOME, out.in);
  read(o, SPENDING, out.out);
  return out;
}
