import {
  type CreditSettlementDraft,
  emptyForm,
  isLocalDate,
  type LocalDate,
  type MinorDigits,
  minorToAmountBuffer,
  parseLocalDate,
  type TransactionFormValues,
} from '@saldo/core';
import { type AppLocale, formatMonthYear } from '@saldo/i18n';

/**
 * "Salda carta" opens the ordinary new-transaction sheet (§6.16) already filled in. What it is
 * filled with travels as route params, which expo-router carries as strings only: this is the
 * one place that writes them and the one place that reads them back.
 */
export type SettlementParams = Record<string, string>;

/**
 * How far past today the screens that settle a card read transactions. A payment already scheduled
 * for the charge day settles the statement (`creditStatementDue`), and the charge day is at most a
 * month after the close, so two months is enough with room to spare.
 */
export const SETTLEMENT_LOOKAHEAD_DAYS = 62;

/** A one-tap amount next to the field: the closed statement, or the whole balance. */
export interface AmountShortcut {
  key: 'statement' | 'balance';
  minor: number;
}

export function settlementParams(
  draft: CreditSettlementDraft,
  description: string,
): SettlementParams {
  return {
    settleTo: draft.toAccountId,
    from: draft.fromAccountId ?? '',
    amount: String(draft.amount),
    date: draft.date,
    description,
    statement: draft.statementAmount === null ? '' : String(draft.statementAmount),
    balance: String(draft.balanceAmount),
  };
}

/** The month a statement is named by: the month of its close date, «novembre 2026». */
export function statementMonth(statementDate: LocalDate, locale: AppLocale): string {
  return formatMonthYear(parseLocalDate(statementDate), locale);
}

/**
 * The values of `accounts.settleDescription` («Saldo Visa · novembre 2026»), the description «Salda carta» fills in.
 * The card detail and the card settle prompt both build it here, so the two never differ.
 */
export function settleDescriptionValues(
  card: string,
  statementDate: LocalDate,
  locale: AppLocale,
): { card: string; month: string } {
  return { card, month: statementMonth(statementDate, locale) };
}

/** A positive integer of minor units, or 0 for anything else a link could carry. */
function minorParam(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * The transfer form "Salda carta" opens on, or null for a plain new transaction. Nothing here is
 * written: every field stays editable and the row exists only once the user saves.
 */
export function settlementForm(
  params: Partial<Record<string, string | string[]>>,
  today: LocalDate,
  minorDigits: MinorDigits,
): { values: TransactionFormValues; shortcuts: AmountShortcut[] } | null {
  const read = (key: string): string | undefined => {
    const value = params[key];
    return typeof value === 'string' ? value : undefined;
  };
  const to = read('settleTo');
  if (to === undefined || to.length === 0) return null;
  const from = read('from');
  const date = read('date');
  const amount = minorParam(read('amount'));
  const statement = minorParam(read('statement'));
  const balance = minorParam(read('balance'));
  const base = emptyForm(
    date !== undefined && isLocalDate(date) ? date : today,
    from !== undefined && from.length > 0 ? from : null,
  );
  return {
    values: {
      ...base,
      kind: 'transfer',
      toAccountId: to,
      buffer: amount > 0 ? minorToAmountBuffer(amount, minorDigits) : '',
      description: read('description') ?? '',
    },
    // Two chips only when they differ: one option is not a choice.
    shortcuts:
      statement > 0 && balance > 0 && statement !== balance
        ? [
            { key: 'statement', minor: statement },
            { key: 'balance', minor: balance },
          ]
        : [],
  };
}

/**
 * «Trasferisci» and «Nuova transazione» of an account detail (redesign 3.4): the new-transaction form on that
 * account, as a transfer or an expense. Null without a `from` param, and for «Salda carta» (`settleTo`), which
 * `settlementForm` reads.
 */
export function accountLinkForm(
  params: Partial<Record<string, string | string[]>>,
  today: LocalDate,
): TransactionFormValues | null {
  const from = params.from;
  if (typeof from !== 'string' || from.length === 0 || typeof params.settleTo === 'string') {
    return null;
  }
  const kind = params.kind === 'transfer' || params.kind === 'income' ? params.kind : 'expense';
  return { ...emptyForm(today, from), kind };
}
