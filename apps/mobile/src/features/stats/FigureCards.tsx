import { type CurrencyCode, type MinorUnits, sharePercent } from '@saldo/core';
import { formatDayMonth, formatMoneyWhole } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { FigureCard, type FigureTone } from '../../components/FigureCard';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { MASK } from '../hidden/mask';
import { withAmount } from './statsText';
import type { StatsData } from './useStatsData';

export interface FigureCardsProps {
  data: StatsData;
  /** A category of «Soprattutto …» (or «Senza categoria»): opens its expense list. */
  onOpenCategory: (categoryId: string) => void;
}

/**
 * The four figure cards of Statistics on the phone (docs/redesign.md 3.3, mockup `kpiCards`), one under the
 * other: the expenses against the usual, the income, the end of the period (or what is left), and the fixed
 * costs as a compact row. A forecast period shows its four estimates.
 */
export function FigureCards({ data, onOpenCategory }: FigureCardsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden, format: money } = useHiddenMoney();
  const { currency, summary, gap, end, forecast, kind } = data;
  const running = kind === 'running';

  const figure = (minor: MinorUnits, options: FigureOptions = {}) => (
    <Figure minor={minor} currency={currency} {...options} />
  );

  if (kind === 'forecast' && forecast !== null) {
    const net = forecast.income - forecast.expenses;
    return (
      <View style={{ gap: theme.layout.cardGap }}>
        <FigureCard
          icon="arrowDL"
          label={t('stats.expensesAbout')}
          value={figure(forecast.expenses, { about: true })}
          lines={[
            t('stats.usuallyBetween', {
              min: money(forecast.expensesMin, currency, locale),
              max: money(forecast.expensesMax, currency, locale),
            }),
          ]}
        />
        <FigureCard
          icon="arrowUR"
          tone="positive"
          label={t('stats.incomeAbout')}
          value={figure(forecast.income, { about: true })}
          lines={[t('stats.fromRecurrencesSet')]}
        />
        <FigureCard
          icon="wallet"
          tone={net < 0 ? 'ink' : 'positive'}
          label={t('stats.leftAbout')}
          value={figure(net, {
            about: true,
            signed: true,
            colour: net < 0 ? 'accent' : 'positive',
          })}
          lines={[t('stats.ofIncome', { amount: money(forecast.income, currency, locale) })]}
        />
        <FixedCard
          label={t('stats.fixedCostsForecast')}
          fixed={forecast.scheduledExpenses}
          variable={forecast.expenses - forecast.scheduledExpenses}
          share={sharePercent(forecast.scheduledExpenses, forecast.expenses)}
          currency={currency}
        />
      </View>
    );
  }

  const gapColour = (value: number) => (value > 0 ? 'accent' : 'positive');
  const spentLines: ReactNode[] = [
    gap.hasHistory && gap.gap !== null
      ? withAmount(
          (amount) => t(running ? 'stats.gapToday' : 'stats.gapEnd', { amount }),
          money(gap.gap, currency, locale, 'always'),
          { color: gapColour(gap.gap), weight: 'medium' },
        )
      : t('stats.usualLater'),
  ];

  const lastDay = formatDayMonth(data.range.end, locale);
  let third: ReactNode;
  if (running && end !== null) {
    const tone: FigureTone = end.balance < 0 ? 'ink' : end.overUsual ? 'muted' : 'positive';
    const colour = end.balance < 0 ? 'accent' : end.overUsual ? 'text' : 'positive';
    const bold = { b: <Text size="figureNote" weight="medium" color="text" /> };
    const advice =
      end.perDay === null ? (
        t('stats.perDayNone')
      ) : (
        <Trans
          t={t}
          i18nKey={end.perDay.kind === 'usual' ? 'stats.perDayUsual' : 'stats.perDayEven'}
          values={{ amount: money(end.perDay.amount, currency, locale), date: lastDay }}
          components={bold}
        />
      );
    third = (
      <FigureCard
        icon="wallet"
        tone={tone}
        label={t('stats.atPeriodEnd')}
        value={figure(end.balance, { about: true, signed: true, colour })}
        lines={[
          t('stats.leftTodayLine', {
            amount: money(summary.remaining, currency, locale),
            count: end.daysLeft,
          }),
          advice,
        ]}
      />
    );
  } else {
    third = (
      <FigureCard
        icon="wallet"
        tone={summary.remaining < 0 ? 'ink' : 'positive'}
        label={t(running ? 'stats.leftToday' : 'stats.left')}
        value={figure(summary.remaining, {
          signed: true,
          colour: summary.remaining < 0 ? 'accent' : 'positive',
        })}
        lines={
          summary.income === 0
            ? []
            : [
                t('stats.shareOfIncome', {
                  pct: hidden ? MASK : sharePercent(summary.remaining, summary.income),
                }),
              ]
        }
      />
    );
  }

  return (
    <View style={{ gap: theme.layout.cardGap }}>
      <FigureCard
        icon="arrowDL"
        label={t(running ? 'stats.spentSoFar' : 'stats.expenses')}
        value={figure(summary.spent)}
        lines={spentLines}
      >
        {gap.explains.length === 0 ? null : (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }}
          >
            <Text size="figureNote" color="textMuted">
              {t('stats.mostly')}
            </Text>
            {gap.explains.map((row, index) => {
              // A parent the user deleted still counts, but has no list to open.
              const category = data.look(row.categoryId);
              const name = category?.name ?? t('common.missing');
              const amount = money(row.gap, currency, locale, 'always');
              return (
                <Pressable
                  key={row.categoryId}
                  testID={`stats-mostly-${row.categoryId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${amount}`}
                  accessibilityState={{ disabled: category === undefined }}
                  disabled={category === undefined}
                  hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }}
                  onPress={() => onOpenCategory(row.categoryId)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    gap: 4,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    size="figureNote"
                    style={
                      category === undefined
                        ? undefined
                        : {
                            textDecorationLine: 'underline',
                            textDecorationColor: theme.palette.borderStrong,
                          }
                    }
                  >
                    {name}
                  </Text>
                  <Text size="figureNote" weight="medium" color={gapColour(row.gap)} tabular>
                    {amount}
                    {/* «Shopping +149 €, Ristoranti +47 €»: a comma between the items. */}
                    {index < gap.explains.length - 1 ? (
                      <Text size="figureNote" color="textMuted">
                        ,
                      </Text>
                    ) : null}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </FigureCard>
      <FigureCard
        icon="arrowUR"
        tone="positive"
        label={t('stats.income')}
        value={figure(summary.income)}
        lines={
          data.incomeExcluded === 0
            ? []
            : [t('stats.incomeExcluded', { count: data.incomeExcluded })]
        }
      />
      {third}
      <FixedCard
        label={t('stats.fixedCosts')}
        fixed={data.fixed.amount}
        variable={data.fixed.variable}
        share={data.fixed.share}
        currency={currency}
      />
    </View>
  );
}

interface FigureOptions {
  /** «≈» in front: an estimate. */
  about?: boolean;
  signed?: boolean;
  colour?: 'text' | 'accent' | 'positive';
}

function Figure({
  minor,
  currency,
  about = false,
  signed = false,
  colour = 'text',
}: FigureOptions & { minor: MinorUnits; currency: CurrencyCode }) {
  const locale = useAppLocale();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
      {about ? (
        <Text size="figure" weight="semibold" color={colour}>
          ≈
        </Text>
      ) : null}
      <AmountText
        minor={minor}
        currency={currency}
        locale={locale}
        signDisplay={signed ? 'always' : 'negative'}
        size="figure"
        weight="semibold"
        tracking="tighter"
        color={colour}
      />
    </View>
  );
}

/**
 * «Spese fisse» as a compact row (mockup `.is-phone .kpi:last-child`): the label and the share on one line, then
 * the bar of two parts and the two amounts.
 */
function FixedCard({
  label,
  fixed,
  variable,
  share: pct,
  currency,
}: {
  label: string;
  fixed: MinorUnits;
  variable: MinorUnits;
  share: number;
  currency: CurrencyCode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden, format: money } = useHiddenMoney();
  const whole = (minor: number) =>
    hidden ? money(minor, currency, locale) : formatMoneyWhole(minor, currency, locale);
  return (
    <FigureCard
      icon="lock"
      tone="muted"
      compact
      label={label}
      value={
        <Text size="figureCompact" weight="semibold" tabular>
          {hidden ? MASK : `${pct}%`}{' '}
          <Text size="figureNote" color="textMuted">
            {t('stats.ofSpending')}
          </Text>
        </Text>
      }
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flexDirection: 'row',
          gap: 2,
          height: theme.layout.progressHeightThick,
          borderRadius: theme.radii.chartMark * 2,
          overflow: 'hidden',
          marginTop: 2,
        }}
      >
        <View style={{ flex: hidden ? 1 : fixed, backgroundColor: theme.palette.textMuted }} />
        <View
          style={{ flex: hidden ? 1 : Math.max(1, variable), backgroundColor: theme.palette.track }}
        />
      </View>
      {/* «Fisse 728 €» on the left, «Variabili 839 €» on the right, in whole units (mockup `.fixed`). */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text size="figureNote" color="textMuted" tabular>
          {t('stats.fixedAmount', { amount: whole(fixed) })}
        </Text>
        <Text size="figureNote" color="textMuted" tabular>
          {t('stats.variableAmount', { amount: whole(variable) })}
        </Text>
      </View>
    </FigureCard>
  );
}
