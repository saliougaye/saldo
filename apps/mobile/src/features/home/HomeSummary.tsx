import type { CurrencyCode, HomeSummaryState, MinorUnits, PeriodSummary } from '@saldo/core';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountText, AnimatedAmount } from '../../components/AmountText';
import { ProgressBar } from '../../components/ProgressBar';
import { useAppLocale } from '../../i18n/useAppLocale';
import { EASE, useMotion } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

export interface HomeSummaryProps {
  state: HomeSummaryState;
  summary: PeriodSummary;
  /** Spent minus the usual to the same day; null without a usual. */
  usualGap: MinorUnits | null;
  /** The period on screen holds today: «Rimasto» and the pace tick. A closed one says «Avanzato». */
  current: boolean;
  currency: CurrencyCode;
}

/**
 * «Rimasto da spendere» (docs/redesign.md 3.1, mockup `.r-big`): the figure, the pace bar and its caption, with
 * no card around them. `homeSummaryState` picks the face: `noIncome` shows what was spent, `empty` a faint zero.
 */
export function HomeSummary({ state, summary, usualGap, current, currency }: HomeSummaryProps) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();

  const label =
    state === 'noIncome'
      ? t('home.spentInPeriod')
      : current || state === 'empty'
        ? t('home.remaining')
        : t('home.leftover');
  const figure = state === 'noIncome' ? summary.spent : state === 'empty' ? 0 : summary.remaining;
  const figureColour = state === 'empty' ? 'textFaint' : figure < 0 ? 'accent' : 'text';

  return (
    <View style={{ paddingTop: 6, paddingBottom: 4 }}>
      <Text size="footnote" color="textMuted">
        {label}
      </Text>
      <AnimatedAmount
        minor={figure}
        currency={currency}
        locale={locale}
        size="hero"
        weight="semibold"
        tracking="tightest"
        color={figureColour}
        style={{ marginTop: 6, marginBottom: 12 }}
      />
      {state === 'full' ? (
        <>
          <ProgressBar
            ratio={summary.ratio}
            pace={current ? summary.pace : undefined}
            overPace={summary.overPace}
            thick
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
            <Text size="figureNote" color="textMuted" tabular>
              {`${t('home.expenses')} ${money(summary.spent, currency, locale)}`}
            </Text>
            {usualGap === null ? null : (
              <Text size="figureNote" color={usualGap > 0 ? 'accent' : 'positive'} tabular>
                {t('home.vsUsualShort', { amount: money(usualGap, currency, locale, 'always') })}
              </Text>
            )}
          </View>
        </>
      ) : (
        <Text size="footnote" color="textMuted" style={{ lineHeight: 19 }}>
          {state === 'noIncome' ? t('home.noIncomeNote') : t('home.noMovementNote')}
        </Text>
      )}
    </View>
  );
}

/** The height of the compact head, under the status bar (mockup `.collapsed .r-mini`). */
const MINI_HEIGHT = 44;

/**
 * The compact «Rimasto» of the mockup's sticky head (`.r-mini`): it shows once the big figure has scrolled out
 * of view. Drawn over the scroll view, outside it, so it stays at the top. `scrollY` and `threshold` are read on
 * the UI thread only: the screen never re-renders while the list scrolls.
 */
export function HomeMiniRemaining({
  scrollY,
  threshold,
  minor,
  currency,
}: {
  scrollY: SharedValue<number>;
  /** The scroll offset where the big figure's bottom edge leaves the screen. */
  threshold: SharedValue<number>;
  minor: MinorUnits;
  currency: CurrencyCode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const insets = useSafeAreaInsets();
  // A worklet cannot call `duration` (a JS function): read the number here, on the JS thread.
  const ms = useMotion().duration(150);
  const shown = useDerivedValue(() =>
    withTiming(threshold.get() > 0 && scrollY.get() > threshold.get() ? 1 : 0, {
      duration: ms,
      easing: EASE,
    }),
  );
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: (shown.get() - 1) * 8 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      // The big figure says the same thing; a reader that walks the screen meets it there.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          paddingTop: insets.top,
          backgroundColor: theme.palette.bg,
          borderBottomWidth: 1,
          borderBottomColor: theme.palette.border,
        },
        style,
      ]}
    >
      <View
        style={{
          height: MINI_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: theme.layout.screenPaddingX,
        }}
      >
        <Text size="footnote" color="textMuted">
          {t('home.remainingShort')}
        </Text>
        <AmountText
          minor={minor}
          currency={currency}
          locale={locale}
          size="headline"
          weight="semibold"
          tracking="tighter"
          color={minor < 0 ? 'accent' : 'text'}
          align="end"
        />
      </View>
    </Animated.View>
  );
}
