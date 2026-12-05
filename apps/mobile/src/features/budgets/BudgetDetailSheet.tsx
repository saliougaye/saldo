import type { BudgetView } from '@saldo/core';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { PrimaryButton } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';
import { Sheet } from '../../components/Sheet';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

export interface BudgetDetailSheetProps {
  visible: boolean;
  onClose: () => void;
  view: BudgetView | null;
}

/**
 * §6.17 / §5.8, plus «Modifica». «Elimina budget» lives in the edit sheet, one tap away, with its confirm and
 * «Annulla» (redesign 3.5, D8): this sheet deleted at once, with neither.
 */
export function BudgetDetailSheet({ visible, onClose, view }: BudgetDetailSheetProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { format: money } = useHiddenMoney();
  const locale = useAppLocale();
  const settings = useSettings();
  const currency = settings?.currency ?? 'EUR';

  if (view === null) return null;

  return (
    <Sheet visible={visible} onClose={onClose} title={view.budget.name}>
      <AmountText
        minor={view.spent}
        currency={currency}
        locale={locale}
        size="amountLg"
        weight="semibold"
        tracking="tighter"
      />
      <Text color="textMuted">
        {t('budgets.ofLimit', { amount: money(view.limitWithCarry, currency, locale) })}
      </Text>
      <View style={{ marginTop: 6 }}>
        <ProgressBar
          ratio={view.ratio}
          pace={view.open ? view.pace : undefined}
          overPace={view.overPace}
        />
      </View>
      <Text size="footnote" color="textMuted">
        {view.open ? t('budgets.daysLeft', { count: view.daysLeft }) : t('budgets.closed')}
      </Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        <PrimaryButton
          label={t('common.edit')}
          onPress={() => {
            onClose();
            router.push({ pathname: '/budget/[id]', params: { id: view.budget.id } });
          }}
        />
      </View>
    </Sheet>
  );
}
