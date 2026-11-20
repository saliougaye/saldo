'use client';

import { sankeyLayout } from '@saldo/ui';
import { ChartTable } from './ChartTable';
import { ChartTooltip, hitProps, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

const MAX_W = 680;
/** Under this the labels overlap the ribbons: a narrow screen scrolls the diagram sideways. */
const MIN_W = 560;
const H = 300;
const LEFT = 90;
const RIGHT = 124;
const NODE_W = 6;
const NODE_GAP = 8;

type MiddleKey = 'fixed' | 'variable' | 'left';

export interface SankeyChartProps {
  /** «Entrate». */
  income: { label: string; value: number };
  /** Fisse, Variabili, Restano, in this order. */
  middle: readonly { key: MiddleKey; label: string; value: number }[];
  /** Folded, «Altre (n)» last. */
  categories: readonly {
    key: string;
    label: string;
    value: number;
    colour: string;
    from: 'fixed' | 'variable';
  }[];
  format: (minor: number) => string;
  /** `share`: «46% fisse», computed by the page. */
  strings: { title: string; share: string; from: string; to: string; amount: string };
}

const MIDDLE_COLOUR: Record<MiddleKey, string> = {
  fixed: 'var(--color-text-muted)',
  variable: 'var(--color-text-muted)',
  left: 'var(--color-positive)',
};

/**
 * «Dove vanno i soldi» (docs/redesign.md 2.7): Entrate, then Fisse / Variabili / Restano, then the categories,
 * joined by filled ribbons as thick as their amounts. Hover a ribbon for its amount.
 */
export function SankeyChart({ income, middle, categories, format, strings }: SankeyChartProps) {
  const [plotRef, W] = useChartWidth(MAX_W, MIN_W);
  const INNER_W = W - LEFT - RIGHT;
  const layout = sankeyLayout({
    nodes: [
      { id: 'income', column: 0, value: income.value },
      ...middle.map((node) => ({ id: node.key, column: 1 as const, value: node.value })),
      ...categories.map((node) => ({ id: node.key, column: 2 as const, value: node.value })),
    ],
    links: [
      ...middle.map((node) => ({ source: 'income', target: node.key, value: node.value })),
      ...categories.map((node) => ({ source: node.from, target: node.key, value: node.value })),
    ],
    width: INNER_W,
    height: H,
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
  const linkKey = (source: string, target: string) => `${source}>${target}`;
  const activeLink = layout.links.find((link) => linkKey(link.source, link.target) === active?.key);

  return (
    <div className={styles.chart}>
      <div className={styles.scroll} ref={plotRef}>
        <div className={styles.plot} style={{ width: W }}>
          <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`}>
            <title>{strings.title}</title>
            <g transform={`translate(${LEFT} 0)`}>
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
                return (
                  <path
                    key={key}
                    className={styles.mark}
                    d={link.path}
                    fill={fill}
                    fillOpacity={active?.key === key ? 0.55 : baseOpacity}
                    {...hitProps(
                      bind({
                        key,
                        x: LEFT + INNER_W / 2,
                        y: (link.sourceY0 + link.sourceY1 + link.targetY0 + link.targetY1) / 4,
                      }),
                      `${from} → ${to} ${format(link.value)}`,
                    )}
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
                />
              ))}
              {layout.nodes.map((node) => {
                const name = labelOf.get(node.id) ?? node.id;
                const centre = node.y + node.height / 2 + 4;
                if (node.column === 0) {
                  return (
                    <g key={node.id}>
                      <text
                        className={styles.labelMuted}
                        x={-8}
                        y={node.y + node.height / 2 - 4}
                        textAnchor="end"
                      >
                        {name}
                      </text>
                      <text
                        className={`${styles.label} ${styles.labelStrong}`}
                        x={-8}
                        y={node.y + node.height / 2 + 12}
                        textAnchor="end"
                      >
                        {format(node.value)}
                      </text>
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
                  >
                    {name} <tspan className={styles.labelStrong}>{format(node.value)}</tspan>
                  </text>
                );
              })}
            </g>
          </svg>
          <ChartTooltip
            target={active}
            width={W}
            height={H}
            title={
              activeLink === undefined
                ? ''
                : `${labelOf.get(activeLink.source) ?? activeLink.source} → ${labelOf.get(activeLink.target) ?? activeLink.target}`
            }
            rows={
              activeLink === undefined
                ? []
                : [{ label: strings.amount, value: format(activeLink.value) }]
            }
          />
        </div>
      </div>
      <p className={styles.hint}>{strings.share}</p>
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
