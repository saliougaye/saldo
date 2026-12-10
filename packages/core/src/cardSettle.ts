import {
  type AccountRef,
  accountBalances,
  creditCardDue,
  creditStatementDue,
  paymentAccountCandidates,
} from './accounts';
import { addDays, diffDays, type LocalDate } from './dates';
import type { Account, Settings } from './entities';
import type { LedgerTx } from './ledger';
import type { MinorUnits } from './money';

/**
 * The card settle prompt (§5.3, spec 2026-12-10-card-settle-prompt): the charge day and the two days after it. On
 * day 3 and later the phone never asks about that statement again.
 */
export const CARD_SETTLE_PROMPT_DAYS = 3;

/** The account fields the prompt reads. */
export type CardSettleAccount = AccountRef & Pick<Account, 'creditPaymentAccountId' | 'sortOrder'>;

/** One card the phone asks about today. */
export interface CardSettlePrompt {
  accountId: string;
  /** `${accountId}:${closeDate}`: the key of the «asked» map. */
  key: string;
  closeDate: LocalDate;
  chargeDate: LocalDate;
  /** 0 on the charge day, then 1 and 2. */
  day: number;
  /** The statement still due (`creditStatementDue(...).due`). */
  amount: MinorUnits;
  /** Everything the card owes today. */
  balanceAmount: MinorUnits;
  /**
   * The live paying account and its balance at the end of the window's last day (the later of today and
   * `chargeDate + CARD_SETTLE_PROMPT_DAYS - 1`), so the rows already scheduled inside the window count. Null when
   * the card names none.
   */
  payment: { accountId: string; balance: MinorUnits } | null;
}

/** The key of one statement in the device's «asked» map: one card, one close date. */
export function cardSettlePromptKey(accountId: string, closeDate: LocalDate): string {
  return `${accountId}:${closeDate}`;
}

/**
 * The cards to ask about today, in the order of the accounts list (`sortOrder`). A live credit card gets a prompt
 * while its closed statement is still due, from its charge day for `CARD_SETTLE_PROMPT_DAYS` days, unless `asked`
 * says the phone already showed it today. A payment recorded for the statement stops it at once.
 *
 * `asked` maps `cardSettlePromptKey` to the last day the prompt was shown. The payment account's balance is the one
 * at the end of the window's last day: it counts a payment recorded or scheduled inside the window, and never the
 * bank's charge, which the app does not write.
 *
 * Known limit: the statement is the one `creditStatementDue` reads today. When the next close day falls inside the
 * window (close day = charge day, or one or two days after it), the next statement takes over on that day and the
 * window ends early.
 */
export function cardSettlePrompts(
  accounts: readonly CardSettleAccount[],
  txs: readonly LedgerTx[],
  today: LocalDate,
  asked: Readonly<Record<string, LocalDate>>,
): CardSettlePrompt[] {
  const cards = accounts
    .filter((account) => account.type === 'credit_card' && account.archivedAt === null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const out: CardSettlePrompt[] = [];
  for (const card of cards) {
    const statement = creditStatementDue(card, txs, today);
    if (statement === null || statement.chargeDate === null || statement.due <= 0) continue;
    const day = diffDays(statement.chargeDate, today);
    if (day < 0 || day >= CARD_SETTLE_PROMPT_DAYS) continue;
    const key = cardSettlePromptKey(card.id, statement.closeDate);
    if (asked[key] === today) continue;
    const from = paymentAccountCandidates(accounts, card.id).find(
      (candidate) => candidate.id === card.creditPaymentAccountId,
    );
    const lastDay = addDays(statement.chargeDate, CARD_SETTLE_PROMPT_DAYS - 1);
    const fromBalance =
      from === undefined
        ? undefined
        : accountBalances([from], txs, lastDay > today ? lastDay : today).get(from.id);
    out.push({
      accountId: card.id,
      key,
      closeDate: statement.closeDate,
      chargeDate: statement.chargeDate,
      day,
      amount: statement.due,
      balanceAmount: creditCardDue(accountBalances([card], txs, today).get(card.id) ?? 0),
      payment:
        from === undefined || fromBalance === undefined
          ? null
          : { accountId: from.id, balance: fromBalance },
    });
  }
  return out;
}

/**
 * Whether the phone should ask once to turn the prompt on: the user has not answered yet, and a live credit card
 * with a charge day exists. Before any card, the question would mean nothing.
 */
export function needsCardSettleChoice(
  settings: Pick<Settings, 'cardSettlePrompt'>,
  accounts: readonly Pick<AccountRef, 'type' | 'archivedAt' | 'creditChargeDay'>[],
): boolean {
  if (settings.cardSettlePrompt === true || settings.cardSettlePrompt === false) return false;
  return accounts.some(
    (account) =>
      account.type === 'credit_card' &&
      account.archivedAt === null &&
      account.creditChargeDay !== null,
  );
}
