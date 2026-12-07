import { type OpeningBalanceInput, openingBalanceForCurrent } from '../accountSeries';
import {
  type AccountRef,
  accountBalances,
  netWorth,
  paymentAccountCandidates,
  SAVINGS_TYPES,
  spendableTotal,
} from '../accounts';
import { type Account, accountTypeSchema } from '../entities';
import {
  amountBufferToMinor,
  type MinorDigits,
  type MinorUnits,
  minorToAmountBuffer,
} from '../money';
import { bankBalance } from '../pockets';

/**
 * The types the account form offers, in the order of «Che conto vuoi aggiungere?» (mockup `nuovo.html`): the
 * everyday accounts first, then cash, then the money set aside. A pocket is a goal (§5.14): made by the goal form,
 * never picked as a type.
 */
const FORM_ORDER: readonly string[] = [
  'checking',
  'debit_card',
  'credit_card',
  'cash',
  'savings',
  'investment',
];
export const ACCOUNT_TYPES = accountTypeSchema.options
  .filter((type) => type !== 'pocket')
  .sort((a, b) => FORM_ORDER.indexOf(a) - FORM_ORDER.indexOf(b));

export interface AccountFormValues {
  name: string;
  institution: string;
  type: Account['type'];
  /** Keypad buffer of the **current** balance, not the opening one (§6.22). */
  buffer: string;
  includeInSpendable: boolean;
  colorIndex: number;
  icon: string;
  creditCloseDay: number | null;
  creditChargeDay: number | null;
  /** Credit cards only: the account the card is charged to (§4, §6.22). */
  creditPaymentAccountId: string | null;
}

/**
 * The close and charge days of a new credit card (D13), and of a stored card that has none. The mockup has 15 for
 * the charge; its close day 30 is outside the 1–28 range of §4.1, so the close day is the last day of the range.
 */
export const CREDIT_CLOSE_DAY_DEFAULT = 28;
export const CREDIT_CHARGE_DAY_DEFAULT = 15;

export function emptyAccountForm(): AccountFormValues {
  return {
    name: '',
    institution: '',
    type: 'checking',
    buffer: '',
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
  };
}

export function accountFormFrom(
  account: Account,
  currentBalance: number,
  minorDigits: MinorDigits,
): AccountFormValues {
  return {
    name: account.name,
    institution: account.institution ?? '',
    type: account.type,
    buffer: minorToAmountBuffer(currentBalance, minorDigits),
    includeInSpendable: account.includeInSpendable,
    colorIndex: account.colorIndex,
    icon: account.icon,
    // A card saved without days (the old form, the MCP tool, an import) has no statement cycle. The form shows
    // the default days, so it saves them too (review of redesign 3.5).
    creditCloseDay:
      account.type === 'credit_card'
        ? (account.creditCloseDay ?? CREDIT_CLOSE_DAY_DEFAULT)
        : account.creditCloseDay,
    creditChargeDay:
      account.type === 'credit_card'
        ? (account.creditChargeDay ?? CREDIT_CHARGE_DAY_DEFAULT)
        : account.creditChargeDay,
    creditPaymentAccountId: account.creditPaymentAccountId,
  };
}

/** An account with what the form needs to find its goals (§5.14): pockets carry their `parentAccountId`. */
export type FormAccountRef = AccountRef & { parentAccountId?: string | null };

/**
 * «Saldo di oggi» of «Modifica conto» (§5.14, §6.22): what the bank shows, the money set aside for the open goals
 * included. It is the balance of the account list. `balances` are `accountBalances` of today. Regression: the form
 * showed the account's own balance, without the goal money.
 */
export function accountFormBalance(
  accounts: readonly FormAccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
  accountId: string,
): MinorUnits {
  return bankBalance(accounts, balances, accountId);
}

/** The money of the open goals inside `accountId`: the part of the bank balance that is not the account's own. */
function goalMoneyIn(
  accounts: readonly FormAccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
  accountId: string,
): MinorUnits {
  return bankBalance(accounts, balances, accountId) - (balances.get(accountId) ?? 0);
}

/**
 * The `openingBalance` to store when the user types a new bank balance (`accountFormBalance`): the goals keep their
 * money, and the account's own balance takes the rest.
 */
export function openingBalanceForBank(
  input: OpeningBalanceInput & { accounts: readonly FormAccountRef[] },
): MinorUnits {
  const balances = accountBalances(input.accounts, input.txs, input.today);
  return openingBalanceForCurrent({
    ...input,
    currentBalance: input.currentBalance - goalMoneyIn(input.accounts, balances, input.accountId),
  });
}

/**
 * The opening balance to store for what the user typed (§6.22). In edit mode the amount is the
 * *current* bank balance (`accountFormBalance`), so it is turned back into an opening balance.
 */
export function openingBalanceFrom(
  values: Pick<AccountFormValues, 'buffer'>,
  minorDigits: MinorDigits,
  context: {
    accountId: string | null;
    accounts: readonly FormAccountRef[];
    txs: OpeningBalanceInput['txs'];
    today: string;
  },
): number {
  const current = amountBufferToMinor(values.buffer, minorDigits);
  if (context.accountId === null) return current;
  return openingBalanceForBank({
    accountId: context.accountId,
    accounts: context.accounts,
    currentBalance: current,
    txs: context.txs,
    today: context.today,
  });
}

/**
 * What the form is still waiting for, or `null` when nothing is. The name is the only thing an
 * account cannot be saved without (§6.22): a balance of zero is a balance.
 */
export function accountMissingForSave(values: Pick<AccountFormValues, 'name'>): 'name' | null {
  return values.name.trim().length > 0 ? null : 'name';
}

/** A type the account form offers (§4.1): every type but `pocket`. */
export type AccountFormType = (typeof ACCOUNT_TYPES)[number];

/**
 * The form after a type tile of «Che conto vuoi aggiungere?» or «Cambia» (redesign 3.5, mockup `f-type`): the type,
 * its icon and colour (`look`, from `accountTypeColorIndex` and `accountTypeIcons` of `@saldo/ui`), «Includi nel
 * totale spendibile» off for savings and investments (§4.1), and for a card the default days and the first spending
 * account. A move between a card and another type empties the balance: the card's field is a debt.
 */
export function accountFormForType(
  values: AccountFormValues,
  type: AccountFormType,
  look: { icon: string; colorIndex: number },
  accounts: readonly Pick<Account, 'id' | 'type' | 'archivedAt'>[],
  accountId: string | null,
): AccountFormValues {
  const card = type === 'credit_card';
  const candidates = card ? paymentAccountCandidates(accounts, accountId) : [];
  const spending =
    candidates.find((account) => !SAVINGS_TYPES.includes(account.type)) ?? candidates[0] ?? null;
  return {
    ...values,
    type,
    icon: look.icon,
    colorIndex: look.colorIndex,
    includeInSpendable: !SAVINGS_TYPES.includes(type),
    buffer: card === (values.type === 'credit_card') ? values.buffer : '',
    creditCloseDay: card ? (values.creditCloseDay ?? CREDIT_CLOSE_DAY_DEFAULT) : null,
    creditChargeDay: card ? (values.creditChargeDay ?? CREDIT_CHARGE_DAY_DEFAULT) : null,
    creditPaymentAccountId: card ? (values.creditPaymentAccountId ?? spending?.id ?? null) : null,
  };
}

/** D10: the type of an account never changes once it exists. A new account (`existing` null) takes any type. */
export function accountTypeChangeAllowed(
  existing: Account['type'] | null,
  next: Account['type'],
): boolean {
  return existing === null || existing === next;
}

/**
 * How the balance field reads (D12): `debt` is «Da rimborsare oggi», a positive amount stored below zero; `signed`
 * is «Saldo di oggi» with the sign tile (§5.1). A card in credit (above zero) keeps the sign tile, so an edit never
 * turns it into a debt.
 */
export type BalanceEntry = 'debt' | 'signed';

export function balanceEntryOf(
  values: Pick<AccountFormValues, 'type' | 'buffer'>,
  minorDigits: MinorDigits,
): BalanceEntry {
  return values.type === 'credit_card' && amountBufferToMinor(values.buffer, minorDigits) <= 0
    ? 'debt'
    : 'signed';
}

/** The debt that a card's balance buffer shows: `-120.5` → `120.5`. */
export function debtOfBuffer(buffer: string): string {
  return buffer.startsWith('-') ? buffer.slice(1) : buffer;
}

/** The balance buffer of a typed debt: `120.5` → `-120.5`. Nothing or zero stays as it is. */
export function bufferOfDebt(debt: string): string {
  return /^0*\.?0*$/.test(debt) ? debt : `-${debt}`;
}

/**
 * What the redesign v2 account form waits for (D13): a name, then the paying account of a credit card while there
 * is one to choose. The server and the MCP tool still accept a card without one (§4.1).
 */
export function accountFormMissing(
  values: Pick<AccountFormValues, 'name' | 'type' | 'creditPaymentAccountId'>,
  paymentCandidates: number,
): 'name' | 'payment' | null {
  if (values.name.trim().length === 0) return 'name';
  if (
    values.type === 'credit_card' &&
    values.creditPaymentAccountId === null &&
    paymentCandidates > 0
  ) {
    return 'payment';
  }
  return null;
}

/** The live box of the account form (redesign 3.5, mockup `liveAcc`). */
export interface AccountDraftTotals {
  /** The draft counts in «Totale spendibile». */
  included: boolean;
  spendable: { before: MinorUnits; after: MinorUnits };
  netWorth: { before: MinorUnits; after: MinorUnits };
}

const DRAFT_ID = '__draft__';

/**
 * The totals with the draft in them: a new account is added, an edited one replaces its own row (the mockup adds
 * the whole balance again on an edit; that is wrong). `balances` are `accountBalances` of today.
 */
export function accountDraftTotals(input: {
  accounts: readonly FormAccountRef[];
  balances: ReadonlyMap<string, MinorUnits>;
  /** Null for a new account. */
  id: string | null;
  values: Pick<AccountFormValues, 'buffer' | 'includeInSpendable'>;
  minorDigits: MinorDigits;
}): AccountDraftTotals {
  const { accounts, balances, values } = input;
  const id = input.id ?? DRAFT_ID;
  const draft: AccountRef = {
    id,
    type: accounts.find((account) => account.id === id)?.type ?? 'checking',
    openingBalance: 0,
    includeInSpendable: values.includeInSpendable,
    archivedAt: null,
    creditCloseDay: null,
    creditChargeDay: null,
  };
  const withDraft = [...accounts.filter((account) => account.id !== id), draft];
  const after = new Map(balances);
  // The buffer is the bank balance (`accountFormBalance`): the goals inside the account keep their own money.
  after.set(
    id,
    amountBufferToMinor(values.buffer, input.minorDigits) - goalMoneyIn(accounts, balances, id),
  );
  return {
    included: values.includeInSpendable,
    spendable: {
      before: spendableTotal(accounts, balances),
      after: spendableTotal(withDraft, after),
    },
    netWorth: { before: netWorth(accounts, balances), after: netWorth(withDraft, after) },
  };
}
