'use client';

import { sharePercent } from '@saldo/core';
import { sankeyLayout } from '@saldo/ui';
import { ChartTable } from './ChartTable';
import { ChartTooltip, HitButton, hitProps, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

const MAX_W = 680;
/** Under this the labels overlap the ribbons: a narrow screen scrolls the diagram sideways. */
const MIN_W = 560;
const DEFAULT_H = 300;
const LEFT = 90;
/** «Entrate + risparmi» and the line of the savings need more room on the left. */
const LEFT_SAVINGS = 132;
/** Room above and under the columns, for the label of a thin node at an edge. */
const PAD = 10;
const RIGHT = 124;
const NODE_W = 6;
const NODE_GAP = 8;
/** A node that is not the chosen category, while one is chosen. */
const DIMMED = 0.3;

type MiddleKey = 'fixed' | 'variable' | 'left';

export interface SankeyCategory {
  key: string;
  label: string;
  value: number;
  colour: string;
  /** One link, from «Fisse» or from «Variabili». Ignored when `fixed` and `variable` are given. */
  from?: 'fixed' | 'variable';
  /** Two links: the fixed part from «Fisse», the variable part from «Variabili». */
  fixed?: number;
  variable?: number;
  /** With `onSelect`: false keeps the node a plain label («Altre (n)» is no category). */
  selectable?: boolean;
  /** «Comprende …» in the tooltip of the node: the names inside «Altre (n)». */
  note?: string;
}

export interface SankeyChartProps {
  /** «Entrate». `savings`: what the savings paid; the first node then holds both («Entrate + risparmi»). */
  income: { label: string; value: number; savings?: { label: string; value: number } };
  /** Fisse, Variabili, Restano, in this order («Restano» only when something is left). */
  middle: readonly { key: MiddleKey; label: string; value: number }[];
  /** Folded, «Altre (n)» last. */
  categories: readonly SankeyCategory[];
  format: (minor: number) => string;
  /** The chosen category: the other nodes and ribbons dim. */
  selected?: string | null;
  /** A category node is a button that toggles the filter. */
  onSelect?: (key: string) => void;
  /** The drawn height, in px at the widest. */
  height?: number;
  /**
   * `share`: «46% fisse» under the diagram, computed by the page (none: the page shows it in its head).
   * `ofTotal` and `includes`: the rows of a node's tooltip.
   */
  strings: {
    title: string;
    share?: string;
    from: string;
    to: string;
    amount: string;
    ofTotal?: string;
    includes?: string;
  };
}

const MIDDLE_COLOUR: Record<MiddleKey, string> = {
  fixed: 'var(--color-text-muted)',
  variable: 'var(--color-text-muted)',
  left: 'var(--color-positive)',
};

/**
 * «Dove vanno i soldi» (docs/redesign.md 2.7): Entrate, then Fisse / Variabili / Restano, then the categories,
 * joined by filled ribbons as thick as their amounts. Hover a ribbon for its amount. With `onSelect`, a
 * category node is a button that filters the page; the ribbons then answer the pointer only, and the table
 * view holds their numbers.
 */
export function SankeyChart({
  income,
  middle,
  categories,
  format,
  selected = null,
  onSelect,
  height = DEFAULT_H,
  strings,
}: SankeyChartProps) {
  const H = height;
  const left = income.savings === undefined ? LEFT : LEFT_SAVINGS;
  const [plotRef, W] = useChartWidth(MAX_W, MIN_W);
  const INNER_W = W - left - RIGHT;
  const savings = income.savings?.value ?? 0;
  const total = income.value + savings;
  const linksOf = (node: SankeyCategory) =>
    node.fixed !== undefined || node.variable !== undefined
      ? [
          { source: 'fixed', target: node.key, value: node.fixed ?? 0 },
          { source: 'variable', target: node.key, value: node.variable ?? 0 },
        ].filter((link) => link.value > 0)
      : [{ source: node.from ?? 'variable', target: node.key, value: node.value }];
  const layout = sankeyLayout({
    nodes: [
      { id: 'income', column: 0, value: total },
      ...middle.map((node) => ({ id: node.key, column: 1 as const, value: node.value })),
      ...categories.map((node) => ({ id: node.key, column: 2 as const, value: node.value })),
    ],
    links: [
      ...middle.map((node) => ({ source: 'income', target: node.key, value: node.value })),
      ...categories.flatMap(linksOf),
    ],
    width: INNER_W,
    height: H - 2 * PAD,
    nodeWidth: NODE_W,
    nodeGap: NODE_GAP,
  });
  const { active, bind } = useChartHover();

  const labelOf = new Map<string, string>([
    ['income', income.label],
    ...middle.map((node): [string, string] => [node.key, node.label]),
    ...categories.map((node): [string, string] => [node.key, node.label]),
  ]);
  const colourOf = new Map<string, string>([
    ['income', 'var(--color-text)'],
    ...middle.map((node): [string, string] => [node.key, MIDDLE_COLOUR[node.key]]),
    ...categories.map((node): [string, string] => [node.key, node.colour]),
  ]);
  const categoryOf = new Map(categories.map((node) => [node.key, node]));
  const dimmed = (key: string) => selected !== null && categoryOf.has(key) && key !== selected;
  const linkKey = (source: string, target: string) => `${source}>${target}`;
  const activeLink = layout.links.find((link) => linkKey(link.source, link.target) === active?.key);
  const activeNode = layout.nodes.find((node) => `node:${node.id}` === active?.key);
  const share = (value: number) => sharePercent(value, total);

  const tooltipTitle =
    activeLink !== undefined
      ? `${labelOf.get(activeLink.source) ?? activeLink.source} → ${labelOf.get(activeLink.target) ?? activeLink.target}`
      : activeNode !== undefined
        ? (labelOf.get(activeNode.id) ?? activeNode.id)
        : '';
  const tooltipRows =
    activeLink !== undefined
      ? [{ label: strings.amount, value: format(activeLink.value) }]
      : activeNode !== undefined
        ? [
            { label: strings.amount, value: format(activeNode.value) },
            ...(strings.ofTotal === undefined
              ? []
              : [{ label: strings.ofTotal, value: `${share(activeNode.value)}%` }]),
            ...(strings.includes === undefined || categoryOf.get(activeNode.id)?.note === undefined
              ? []
              : [{ label: strings.includes, value: categoryOf.get(activeNode.id)?.note ?? '' }]),
          ]
        : [];

  return (
    <div className={styles.chart}>
      <div className={styles.scroll} ref={plotRef}>
        <div className={styles.plot} style={{ width: W }}>
          <svg
            className={styles.svg}
            viewBox={`0 0 ${W} ${H}`}
            aria-hidden={onSelect !== undefined}
          >
            <title>{strings.title}</title>
            <g transform={`translate(${left} ${PAD})`}>
              {layout.links.map((link) => {
                const key = linkKey(link.source, link.target);
                const toCategory = link.source !== 'income';
                const fill = toCategory
                  ? (colourOf.get(link.target) ?? 'var(--color-segment-other)')
                  : link.target === 'left'
                    ? 'var(--color-positive)'
                    : 'var(--color-raised)';
                const baseOpacity = toCategory || link.target === 'left' ? 0.3 : 1;
                const from = labelOf.get(link.source) ?? link.source;
                const to = labelOf.get(link.target) ?? link.target;
                const handlers = bind({
                  key,
                  x: left + INNER_W / 2,
                  y: PAD + (link.sourceY0 + link.sourceY1 + link.targetY0 + link.targetY1) / 4,
                });
                return (
                  <path
                    key={key}
                    className={styles.mark}
                    d={link.path}
                    fill={fill}
                    fillOpacity={
                      dimmed(link.target) ? 0.08 : active?.key === key ? 0.55 : baseOpacity
                    }
                    {...(onSelect === undefined
                      ? hitProps(handlers, `${from} → ${to} ${format(link.value)}`)
                      : {
                          onPointerEnter: handlers.onPointerEnter,
                          onPointerLeave: handlers.onPointerLeave,
                        })}
                  />
                );
              })}
              {layout.nodes.map((node) => (
                <rect
                  key={node.id}
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={2}
                  fill={colourOf.get(node.id) ?? 'var(--color-segment-other)'}
                  opacity={dimmed(node.id) ? DIMMED : 1}
                />
              ))}
              {layout.nodes.map((node) => {
                const name = labelOf.get(node.id) ?? node.id;
                const centre = node.y + node.height / 2 + 4;
                if (node.column === 0) {
                  const middleY = node.y + node.height / 2;
                  const lift = income.savings === undefined ? 0 : 8;
                  return (
                    <g key={node.id}>
                      <text
                        className={styles.labelMuted}
                        x={-8}
                        y={middleY - 4 - lift}
                        textAnchor="end"
                      >
                        {name}
                      </text>
                      <text
                        className={`${styles.label} ${styles.labelStrong}`}
                        x={-8}
                        y={middleY + 12 - lift}
                        textAnchor="end"
                      >
                        {format(node.value)}
                      </text>
                      {income.savings === undefined ? null : (
                        <text
                          className={styles.labelMuted}
                          x={-8}
                          y={middleY + 28 - lift}
                          textAnchor="end"
                        >
                          {income.savings.label} {format(income.savings.value)}
                        </text>
                      )}
                    </g>
                  );
                }
                if (node.column === 1) {
                  return (
                    <text
                      key={node.id}
                      className={styles.label}
                      x={node.x + node.width + 8}
                      y={centre}
                    >
                      <tspan className={styles.labelStrong}>{name}</tspan> {format(node.value)}
                    </text>
                  );
                }
                return (
                  <text
                    key={node.id}
                    className={styles.label}
                    x={node.x + node.width + 8}
                    y={centre}
                    opacity={dimmed(node.id) ? 0.45 : 1}
                  >
                    {name} <tspan className={styles.labelStrong}>{format(node.value)}</tspan>
                  </text>
                );
              })}
            </g>
          </svg>
          {onSelect === undefined
            ? null
            : layout.nodes.map((node) => {
                const category = categoryOf.get(node.id);
                if (node.column !== 2 || category === undefined) return null;
                const handlers = bind({
                  key: `node:${node.id}`,
                  x: left + node.x + node.width + 8,
                  y: PAD + node.y,
                });
                const box = {
                  x: left + node.x - 4,
                  y: PAD + node.y - NODE_GAP / 2,
                  width: W - left - node.x + 4,
                  height: node.height + NODE_GAP,
                };
                const label = `${category.label}, ${format(category.value)}`;
                if (category.selectable === false) {
                  return (
                    <span
                      key={node.id}
                      className={styles.hitArea}
                      style={{
                        left: `${(box.x / W) * 100}%`,
                        top: `${(box.y / H) * 100}%`,
                        width: `${(box.width / W) * 100}%`,
                        height: `${(box.height / H) * 100}%`,
                      }}
                      onPointerEnter={handlers.onPointerEnter}
                      onPointerLeave={handlers.onPointerLeave}
                    />
                  );
                }
                return (
                  <HitButton
                    key={node.id}
                    view={{ width: W, height: H }}
                    box={box}
                    handlers={handlers}
                    label={label}
                    pressed={selected === node.id}
                    onActivate={() => onSelect(node.id)}
                  />
                );
              })}
          <ChartTooltip
            target={active}
            width={W}
            height={H}
            title={tooltipTitle}
            rows={tooltipRows}
          />
        </div>
      </div>
      {strings.share === undefined ? null : <p className={styles.hint}>{strings.share}</p>}
      <ChartTable
        caption={strings.title}
        columns={[strings.from, strings.to, strings.amount]}
        rows={layout.links.map((link) => [
          labelOf.get(link.source) ?? link.source,
          labelOf.get(link.target) ?? link.target,
          format(link.value),
        ])}
      />
    </div>
  );
}
