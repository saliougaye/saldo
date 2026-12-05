import type { CurrencyCode } from '@saldo/core';
import { donutArcs } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';
import { useHiddenAmounts } from '../../features/hidden/hiddenAmounts';
import { MASK } from '../../features/hidden/mask';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { chartMoney } from './chartText';

const SIZE = 180;
const OUTER = 88;
const INNER = 56;
const GAP = 2;
const SWATCH = 8;
const DIMMED = 0.35;

export interface DonutItem {
  key: string;
  label: string;
  value: number;
  /** `#RRGGBB`: `theme.categoryColor(colorIndex)`, or `palette.segmentOther` for «Altre». */
  colour: string;
  /** «+7 €», «come al solito»: under the label. */
  note?: string;
  /** The colour of the note: a gap over the usual, under it, or neither. Default: muted. */
  noteTone?: 'muted' | 'accent' | 'positive';
  /** A row that is not a category («Senza categoria») is not a tap target. Default: true. */
  selectable?: boolean;
}

export interface DonutChartProps {
  items: readonly DonutItem[];
  total: number;
  currency: CurrencyCode;
  selected: string | null;
  onSelect: (key: string) => void;
  /** `centre`: «uscite». */
  strings: { title: string; centre: string };
  /** The figure in the centre. Default: `total`. With a category chosen, its amount. */
  centreValue?: number;
  /** The id of a row, for the end-to-end flows. */
  rowTestID?: (key: string) => string;
}

/**
 * «Dove sono andati» on the phone (docs/redesign.md 2.7, 3.3): a donut with 2 px gaps, and under it the list that
 * is its legend. A tap on a slice or a row selects the category; the others dim. Hidden mode: equal slices, and
 * the total, the shares and every amount read the mask.
 */
export function DonutChart({
  items,
  total,
  currency,
  selected,
  onSelect,
  strings,
  centreValue,
  rowTestID,
}: DonutChartProps) {
  const theme = useTheme();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const money = (minor: number) => chartMoney(minor, currency, locale, hidden);
  const share = (value: number) =>
    hidden ? MASK : `${total > 0 ? Math.round((value / total) * 100) : 0}%`;

  const arcs = donutArcs(
    items.map((item) => ({ key: item.key, value: hidden ? 1 : item.value })),
    { cx: SIZE / 2, cy: SIZE / 2, outer: OUTER, inner: INNER, gap: GAP },
  );

  return (
    <View style={{ gap: 16 }}>
      <View
        accessibilityLabel={strings.title}
        style={{ width: SIZE, height: SIZE, alignSelf: 'center' }}
      >
        <Svg width={SIZE} height={SIZE}>
          {arcs.map((arc) => {
            const item = items.find((entry) => entry.key === arc.key);
            if (item === undefined) return null;
            return (
              <Path
                key={arc.key}
                d={arc.path}
                fillRule="evenodd"
                fill={item.colour}
                opacity={selected === null || selected === arc.key ? 1 : DIMMED}
                onPress={item.selectable === false ? undefined : () => onSelect(arc.key)}
              />
            );
          })}
        </Svg>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text size="amountKey" weight="medium" tabular>
            {money(centreValue ?? total)}
          </Text>
          <Text size="caption" color="textMuted">
            {strings.centre}
          </Text>
        </View>
      </View>

      <View>
        {items.map((item) => (
          <Pressable
            key={item.key}
            testID={rowTestID?.(item.key)}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, ${share(item.value)}, ${money(item.value)}${
              item.note === undefined ? '' : `, ${item.note}`
            }`}
            accessibilityState={{
              selected: selected === item.key,
              disabled: item.selectable === false,
            }}
            disabled={item.selectable === false}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              minHeight: theme.layout.minHitTarget,
              opacity: pressed ? 0.6 : selected === null || selected === item.key ? 1 : DIMMED,
            })}
          >
            <View
              style={{
                width: SWATCH,
                height: SWATCH,
                borderRadius: theme.radii.chartMark,
                backgroundColor: item.colour,
              }}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size="footnote" numberOfLines={1}>
                {item.label}
              </Text>
              {item.note === undefined ? null : (
                <Text
                  size="caption"
                  color={
                    item.noteTone === 'accent'
                      ? 'accent'
                      : item.noteTone === 'positive'
                        ? 'positive'
                        : 'textMuted'
                  }
                  numberOfLines={1}
                >
                  {item.note}
                </Text>
              )}
            </View>
            <Text size="footnote" color="textMuted" tabular>
              {share(item.value)}
            </Text>
            <Text
              size="footnote"
              weight="medium"
              tabular
              style={{ minWidth: 64, textAlign: 'right' }}
            >
              {money(item.value)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
