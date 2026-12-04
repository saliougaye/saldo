'use client';

import { AddIsland } from '../../../src/features/transactions/AddIsland';
import { useTransactions } from './transactionsContext';

/**
 * The composer of Transactions (docs/redesign.md 3.2): the composer of Home, over the list. The page draws it
 * only in the current period, so its date starts at today.
 */
export function TransactionsAdd() {
  const env = useTransactions();
  const { t } = env;
  return (
    <AddIsland
      t={t}
      locale={env.locale}
      currency={env.currency}
      minorDigits={env.minorDigits}
      today={env.today}
      def={env.def}
      period={env.input.period}
      rangeLabel={env.rangeLabel}
      bar={t('web.composer.bar')}
      presetDate={undefined}
      composerOpen={env.composerOpen}
      setComposerOpen={env.setComposerOpen}
      sheetOpen={env.sheetOpen}
      setSheetOpen={env.setSheetOpen}
    />
  );
}
