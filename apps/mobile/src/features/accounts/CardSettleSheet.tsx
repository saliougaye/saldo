import type { Account, CardSettlePrompt, CurrencyCode } from '@saldo/core';
import { type AppLocale, formatDayMonthLong } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountText } from '../../components/AmountText';
import { PrimaryButton, SecondaryButton } from '../../components/Button';
import { IconBox } from '../../components/ListRow';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { statementMonth } from './settlement';

/** The width of a fact's label column (mockup `.fact .k`), so the values line up. */
const FACT_LABEL_WIDTH = 84;

/**
 * The card settle prompt, variant «Estratto» (spec 2026-12-10-card-settle-prompt §04): the card, the statement still
 * due in large figures, a box with the paying account and the whole card, «Registra il saldo», «Non ora» and a
 * footnote that changes by day. The frame is `ConfirmDialog`'s. A tap on the overlay and the back gesture are
 * «Non ora» (C3). The figures follow hidden mode (C11).
 */
export function CardSettleSheet({
  visible,
  prompt,
  card,
  paymentName,
  currency,
  locale,
  onConfirm,
  onLater,
  onDismissed,
}: {
  visible: boolean;
  prompt: CardSettlePrompt;
  card: Pick<Account, 'name' | 'icon' | 'colorIndex'>;
  /** The name of the paying account, or null: then the «Da» row is left out (C12). */
  paymentName: string | null;
  currency: CurrencyCode;
  locale: AppLocale;
  onConfirm: () => void;
  onLater: () => void;
  /** Once the sheet has finished going away (`Sheet.onDismissed`): what opens next waits for it. */
  onDismissed: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { format: money } = useHiddenMoney();

  // `Modal`'s `onDismiss` is iOS-only, so Android is served by watching the flag go false (as in `Sheet`).
  const dismissed = useRef(onDismissed);
  dismissed.current = onDismissed;
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (Platform.OS !== 'ios' && wasVisible.current && !visible) dismissed.current?.();
    wasVisible.current = visible;
  }, [visible]);

  const month = statementMonth(prompt.closeDate, locale);
  const subtitle =
    prompt.day === 0
      ? t('accounts.settlePromptToday', { month })
      : prompt.day === 1
        ? t('accounts.settlePromptYesterday', { month })
        : t('accounts.settlePromptOnDate', {
            date: formatDayMonthLong(prompt.chargeDate, locale),
            month,
          });
  const foot =
    prompt.day === 0
      ? t('accounts.settlePromptFoot0')
      : prompt.day === 1
        ? t('accounts.settlePromptFoot1')
        : t('accounts.settlePromptFoot2');

  const payment = prompt.payment;
  const after = payment === null ? 0 : payment.balance - prompt.amount;
  const short = payment !== null && after < 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onLater}
      onDismiss={Platform.OS === 'ios' ? onDismissed : undefined}
      statusBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('accounts.settlePromptLater')}
          onPress={onLater}
          style={{ ...StyleSheet.absoluteFill, backgroundColor: theme.palette.dialogScrim }}
        />
        <View
          accessibilityViewIsModal
          style={{
            gap: 10,
            paddingTop: 8,
            paddingHorizontal: theme.layout.screenPaddingX,
            paddingBottom: 28 + insets.bottom,
            borderTopLeftRadius: theme.radii.dialog,
            borderTopRightRadius: theme.radii.dialog,
            backgroundColor: theme.palette.surface,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: theme.layout.sheetHandleWidth,
              height: theme.layout.sheetHandleHeight,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.palette.borderStrong,
              marginBottom: 8,
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconBox name={card.icon as IconName} colour={theme.categoryColor(card.colorIndex)} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text size="headline" weight="semibold" tracking="tight" accessibilityRole="header">
                {t('accounts.settlePromptTitle', { name: card.name })}
              </Text>
              <Text size="footnote" color="textMuted">
                {subtitle}
              </Text>
            </View>
          </View>
          <AmountText
            minor={prompt.amount}
            currency={currency}
            locale={locale}
            size="amountXl"
            weight="semibold"
            tracking="tightest"
            style={{ marginTop: 6 }}
          />
          <View
            style={{
              marginTop: 4,
              paddingHorizontal: 14,
              paddingVertical: 2,
              borderRadius: theme.radii.card,
              backgroundColor: theme.palette.raised,
            }}
          >
            {payment === null || paymentName === null ? null : (
              <Fact label={t('accounts.settlePromptFrom')}>
                <Text weight="medium" numberOfLines={1}>
                  {paymentName}
                </Text>
                <Text size="choiceNote" color={short ? 'text' : 'textMuted'}>
                  {short
                    ? t('accounts.settlePromptShort', {
                        balance: money(payment.balance, currency, locale),
                        missing: money(-after, currency, locale),
                      })
                    : t('accounts.settlePromptAfter', { after: money(after, currency, locale) })}
                </Text>
              </Fact>
            )}
            <Fact
              label={t('accounts.settlePromptWholeCard')}
              divider={payment !== null && paymentName !== null}
            >
              <AmountText
                minor={prompt.balanceAmount}
                currency={currency}
                locale={locale}
                weight="medium"
              />
              <Text size="choiceNote" color="textMuted">
                {t('accounts.settlePromptWholeNote')}
              </Text>
            </Fact>
          </View>
          <View style={{ gap: 8, marginTop: 10 }}>
            <PrimaryButton
              testID="card-settle-confirm"
              label={t('accounts.settlePromptConfirm')}
              onPress={onConfirm}
            />
            <SecondaryButton
              testID="card-settle-later"
              label={t('accounts.settlePromptLater')}
              onPress={onLater}
            />
          </View>
          <Text size="choiceNote" color="textFaint" style={{ textAlign: 'center', marginTop: 2 }}>
            {foot}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

/** One line of the facts box (mockup `.fact`): a label column, then the value and its note. */
function Fact({
  label,
  divider = false,
  children,
}: {
  label: string;
  /** The hairline above every fact but the first. */
  divider?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        // Not `baseline`: Yoga reads the baseline of a nested View unreliably. The label's top padding lines its
        // footnote up with the value's first line.
        alignItems: 'flex-start',
        gap: 12,
        minHeight: theme.layout.minHitTarget,
        paddingVertical: 11,
        borderTopWidth: divider ? StyleSheet.hairlineWidth : 0,
        borderTopColor: theme.palette.border,
      }}
    >
      <Text size="footnote" color="textMuted" style={{ width: FACT_LABEL_WIDTH, paddingTop: 2 }}>
        {label}
      </Text>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>{children}</View>
    </View>
  );
}
