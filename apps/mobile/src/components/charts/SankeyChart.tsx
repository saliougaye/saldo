import type { CurrencyCode } from '@saldo/core';
import { sankeyLayout } from '@saldo/ui';
import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';
import { G, Path, Rect, Svg } from 'react-native-svg';
import { useHiddenAmounts } from '../../features/hidden/hiddenAmounts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { chartMoney } from './chartText';

const DEFAULT_H = 220;
/** The vertical «Entrate» label runs along the left node. */
const LEFT = 22;
/** The column that the category labels use, right of the right nodes. */
const RIGHT = 96;
const NODE_W = 6;
const NODE_GAP = 6;
/** A node under this height has room for one line of label only. */
const TWO_LINES = 28;
const MIN_HIT = 24;
const RIBBON_OPACITY = 0.3;
const RIBBON_SELECTED = 0.55;
const RIBBON_DIMMED = 0.15;

type MiddleKey = 'fixed' | 'variable' | 'left';

/** A category without `split` or `from` takes its money from «Variabili». */
const sourceOf = (category: SankeyCategory): 'fixed' | 'variable' => category.from ?? 'variable';

export interface SankeyChartProps {
  /** «Entrate». */
  income: { label: string; value: number };
  /** Fisse, Variabili, Restano, in this order. */
  middle: readonly { key: MiddleKey; label: string; value: number }[];
  /** Folded, «Altre (n)» last. `colour` is `#RRGGBB`. */
  categories: readonly SankeyCategory[];
  currency: CurrencyCode;
  /** `title`: the accessibility name; `share`: «46% fisse», computed by the page (empty: no line). */
  strings: { title: string; share: string };
  onSelectCategory?: (key: string) => void;
  /**
   * The selected category. Without it the chart keeps its own selection. With it the chart is controlled: a
   * tap calls `onSelectCategory` and the other categories and their ribbons dim while one is selected.
   */
  selected?: string | null;
  /** The height of the plot. */
  height?: number;
  /** The id of a category node, for the end-to-end flows. */
  nodeTestID?: (key: string) => string;
}

export interface SankeyCategory {
  key: string;
  label: string;
  value: number;
  colour: string;
  /** The middle node the money comes from, when it comes from one only. */
  from?: 'fixed' | 'variable';
  /** A category fed by both «Fisse» and «Variabili»: the two parts, which add up to `value`. */
  split?: { fixed: number; variable: number };
  /** «Altre (n)» is not a category to select. Default: true. */
  selectable?: boolean;
}

/**
 * «Dove vanno i soldi» on the phone (docs/redesign.md 2.7, 3.3): Entrate, then Fisse / Variabili / Restano, then
 * the categories, joined by ribbons as thick as their amounts. A tap on a category selects it and the line under
 * the chart reads its path. Hidden mode: every category counts 1, every middle node counts its categories, the
 * ribbons are equal, and every amount reads the mask.
 */
export function SankeyChart({
  income,
  middle,
  categories,
  currency,
  strings,
  onSelectCategory,
  selected: controlled,
  height: H = DEFAULT_H,
  nodeTestID,
}: SankeyChartProps) {
  const theme = useTheme();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const { palette } = theme;
  const [width, setWidth] = useState(0);
  const [own, setOwn] = useState<string | null>(null);
  const selected = controlled === undefined ? own : controlled;
  const money = (minor: number) => chartMoney(minor, currency, locale, hidden);

  const categoryValue = (value: number) => (hidden ? 1 : value);
  const middleValue = (node: { key: MiddleKey; value: number }) => {
    if (!hidden) return node.value;
    if (node.value <= 0) return 0;
    if (node.key === 'left') return 1;
    // A split category takes half of its stub from each middle node: the ribbons still add up.
    const share = categories.reduce(
      (sum, category) =>
        sum + (category.split !== undefined ? 0.5 : sourceOf(category) === node.key ? 1 : 0),
      0,
    );
    return Math.max(1, share);
  };
  const middleNodes = middle.map((node) => ({ ...node, value: middleValue(node) }));
  const incomeValue = hidden
    ? middleNodes.reduce((sum, node) => sum + node.value, 0)
    : income.value;

  const inner = Math.max(0, width - LEFT - RIGHT);
  const layout = sankeyLayout({
    nodes: [
      { id: 'income', column: 0, value: incomeValue },
      ...middleNodes.map((node) => ({ id: node.key, column: 1 as const, value: node.value })),
      ...categories.map((node) => ({
        id: node.key,
        column: 2 as const,
        value: categoryValue(node.value),
      })),
    ],
    links: [
      ...middleNodes.map((node) => ({ source: 'income', target: node.key, value: node.value })),
      ...categories.flatMap((node) =>
        node.split === undefined
          ? [{ source: sourceOf(node), target: node.key, value: categoryValue(node.value) }]
          : hidden
            ? (['fixed', 'variable'] as const).map((source) => ({
                source,
                target: node.key,
                value: 0.5,
              }))
            : [
                { source: 'fixed', target: node.key, value: node.split.fixed },
                { source: 'variable', target: node.key, value: node.split.variable },
              ],
      ),
    ],
    width: inner,
    height: H,
    nodeWidth: NODE_W,
    nodeGap: NODE_GAP,
  });

  const labelOf = new Map<string, string>([
    ['income', income.label],
    ...middle.map((node): [string, string] => [node.key, node.label]),
    ...categories.map((node): [string, string] => [node.key, node.label]),
  ]);
  const amountOf = new Map<string, number>([
    ['income', income.value],
    ...middle.map((node): [string, number] => [node.key, node.value]),
    ...categories.map((node): [string, number] => [node.key, node.value]),
  ]);
  const colourOf = new Map<string, string>([
    ['income', palette.text],
    ...middle.map((node): [string, string] => [
      node.key,
      node.key === 'left' ? palette.positive : palette.textMuted,
    ]),
    ...categories.map((node): [string, string] => [node.key, node.colour]),
  ]);

  const pick = (key: string) => {
    if (controlled === undefined) setOwn((current) => (current === key ? null : key));
    onSelectCategory?.(key);
  };
  const selectedCategory = categories.find((category) => category.key === selected);
  const summary =
    selectedCategory === undefined
      ? ''
      : selectedCategory.split === undefined
        ? `${labelOf.get(sourceOf(selectedCategory)) ?? ''} → ${selectedCategory.label} · ${money(selectedCategory.value)}`
        : `${selectedCategory.label} · ${money(selectedCategory.value)}`;
  const dimmed = (id: string) =>
    selected !== null && categories.some((category) => category.key === id) && id !== selected;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={{ gap: 10 }}>
      <View
        accessibilityLabel={strings.title}
        onLayout={onLayout}
        style={{ height: H, width: '100%' }}
      >
        {width === 0 ? null : (
          <>
            <Svg width={width} height={H}>
              <G x={LEFT}>
                {layout.links.map((link) => {
                  const toCategory = link.source !== 'income';
                  const fill = toCategory
                    ? (colourOf.get(link.target) ?? palette.segmentOther)
                    : link.target === 'left'
                      ? palette.positive
                      : palette.raised;
                  const base = toCategory || link.target === 'left' ? RIBBON_OPACITY : 1;
                  const opacity =
                    selected === null || !toCategory
                      ? base
                      : link.target === selected
                        ? RIBBON_SELECTED
                        : RIBBON_DIMMED;
                  return (
                    <Path
                      key={`${link.source}>${link.target}`}
                      d={link.path}
                      fill={fill}
                      fillOpacity={opacity}
                    />
                  );
                })}
                {layout.nodes.map((node) => (
                  <Rect
                    key={node.id}
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.height}
                    rx={theme.radii.chartMark}
                    fill={colourOf.get(node.id) ?? palette.segmentOther}
                    opacity={dimmed(node.id) ? RIBBON_DIMMED * 2 : 1}
                  />
                ))}
              </G>
            </Svg>

            {layout.nodes.map((node) => {
              const name = labelOf.get(node.id) ?? node.id;
              const amount = money(amountOf.get(node.id) ?? 0);
              const centre = node.y + node.height / 2;
              if (node.column === 0) {
                // The label runs up the left edge: a box as long as the chart, turned a quarter.
                return (
                  <View
                    key={node.id}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: (LEFT - H) / 2 - 2,
                      top: (H - LEFT) / 2 + centre - H / 2,
                      width: H,
                      height: LEFT,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 5,
                      transform: [{ rotate: '-90deg' }],
                    }}
                  >
                    <Text size="caption" color="textMuted">
                      {name}
                    </Text>
                    <Text size="caption" weight="medium" tabular>
                      {amount}
                    </Text>
                  </View>
                );
              }
              if (node.column === 1) {
                return (
                  <View
                    key={node.id}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      right: width - (LEFT + node.x) + 6,
                      top: centre - 14,
                      height: 28,
                      justifyContent: 'center',
                      alignItems: 'flex-end',
                    }}
                  >
                    <Text size="caption" weight="medium">
                      {name}
                    </Text>
                    <Text size="caption" color="textMuted" tabular>
                      {amount}
                    </Text>
                  </View>
                );
              }
              const hit = Math.max(node.height, MIN_HIT);
              const selectable =
                categories.find((category) => category.key === node.id)?.selectable ?? true;
              return (
                <Pressable
                  key={node.id}
                  testID={nodeTestID?.(node.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${amount}`}
                  accessibilityState={{ selected: selected === node.id, disabled: !selectable }}
                  disabled={!selectable}
                  onPress={() => pick(node.id)}
                  style={({ pressed }) => ({
                    position: 'absolute',
                    left: LEFT + node.x,
                    top: centre - hit / 2,
                    width: NODE_W + RIGHT,
                    height: hit,
                    paddingLeft: NODE_W + 6,
                    justifyContent: 'center',
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    size="caption"
                    color={selected === null || selected === node.id ? 'text' : 'textMuted'}
                    numberOfLines={1}
                  >
                    {name}
                  </Text>
                  {node.height >= TWO_LINES ? (
                    <Text size="caption" color="textMuted" tabular numberOfLines={1}>
                      {amount}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </>
        )}
      </View>
      {summary === '' ? null : (
        <Text size="footnote" tabular>
          {summary}
        </Text>
      )}
      {strings.share === '' ? null : (
        <Text size="caption" color="textFaint">
          {strings.share}
        </Text>
      )}
    </View>
  );
}
