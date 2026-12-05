import {
  ACCOUNT_TREND_MONTHS,
  type AccountDetail,
  accountDetailView,
  type LocalDate,
  monthEndDates,
  parseLocalDate,
  type Transaction,
  todayLocal,
} from '@saldo/core';
import { formatMonthYear } from '@saldo/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppLocale } from '../../i18n/useAppLocale';
import { type SettlementParams, settlementParams } from './settlement';
import { useAccountsLedger } from './useAccountsData';

/** The rows of «Ultime transazioni». */
const RECENT = 6;

export interface AccountDetailData {
  detail: AccountDetail | null;
  /** The month of each point of `detail.series`: `monthEndDates(today, ACCOUNT_TREND_MONTHS)`. */
  months: LocalDate[];
  /** Up to 6 rows in or out of the account, up to today, the newest first. */
  recent: Transaction[];
  /** The settlement link of «Salda carta», or null. */
  settle: SettlementParams | null;
  /** The open goals inside it, for «Chiudi prima i {n} obiettivi». */
  openGoals: number;
  /** «archiviato il …» of an archived account, in the device's zone. */
  archivedOn: LocalDate | null;
  loaded: boolean;
}

/** One account of Conti (redesign 3.4), live or archived. Null `detail` for a missing id or a goal. */
export function useAccountDetail(id: string): AccountDetailData {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { accounts, rows, today, def, loaded } = useAccountsLedger();
  const detail = useMemo(
    () => (loaded ? accountDetailView({ accounts, txs: rows, accountId: id, today, def }) : null),
    [accounts, rows, id, today, def, loaded],
  );
  const months = useMemo(() => monthEndDates(today, ACCOUNT_TREND_MONTHS), [today]);
  const recent = useMemo(
    () =>
      rows
        .filter((tx) => tx.date <= today && (tx.accountId === id || tx.toAccountId === id))
        .slice(0, RECENT),
    [rows, id, today],
  );
  const draft = detail?.card?.settlement ?? null;
  const settle =
    detail === null || draft === null
      ? null
      : settlementParams(
          draft,
          t('accounts.settleDescription', {
            card: detail.account.name,
            month: formatMonthYear(parseLocalDate(draft.statementDate), locale),
          }),
        );
  const archivedAt = detail?.account.archivedAt ?? null;
  return {
    detail,
    months,
    recent,
    settle,
    openGoals: detail?.goals.length ?? 0,
    archivedOn: archivedAt === null ? null : todayLocal(new Date(archivedAt)),
    loaded,
  };
}
