import type { AccountFlows, CurrencyCode, DateRange } from '@saldo/core';
import { formatCycleRange } from '@saldo/i18n';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { FigureCard } from '../../components/FigureCard';
import { useAppLocale } from '../../i18n/useAppLocale';

/**
 * «Entrate» and «Uscite» of one account (redesign 3.4, mockup `.dkpis`): two figure cards side by side, the
 * account's own flows of the current period, with its dates under each value.
 */
export function FlowCards({
  flows,
  period,
  currency,
}: {
  flows: AccountFlows;
  period: DateRange;
  currency: CurrencyCode;
}) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const range = formatCycleRange(period, locale);
  const value = (minor: number) => (
    <AmountText
      minor={minor}
      currency={currency}
      locale={locale}
      size="amountKey"
      weight="semibold"
      tracking="tighter"
    />
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <FigureCard
          icon="arrowUR"
          tone="positive"
          label={t('stats.income')}
          value={value(flows.income)}
          lines={[range]}
        />
      </View>
      <View style={{ flex: 1 }}>
        <FigureCard
          icon="arrowDL"
          label={t('stats.expenses')}
          value={value(flows.expenses)}
          lines={[range]}
        />
      </View>
    </View>
  );
}
