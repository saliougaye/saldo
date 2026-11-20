// apps/web/src/ui/charts/ChartTooltip.tsx
'use client';

import { type CSSProperties, type ReactNode, useCallback, useState } from 'react';
import styles from './chartsV2.module.css';

export interface TooltipRow {
  label: string;
  value: string;
  /** A swatch before the label: the series colour. Text stays in text tokens. */
  colour?: string;
}

export interface HoverTarget {
  key: string;
  /** Anchor in viewBox units. */
  x: number;
  y: number;
}

/**
 * The hover/focus/tap state of a chart: one mark at a time. `bind(target)` gives a hit element the handlers that
 * show the tooltip on hover, on focus, and on a tap (a touch screen has no hover).
 */
export function useChartHover() {
  const [active, setActive] = useState<HoverTarget | null>(null);
  const bind = useCallback(
    (target: HoverTarget) => ({
      onPointerEnter: () => setActive(target),
      onPointerLeave: (event: { pointerType: string }) => {
        if (event.pointerType === 'mouse') setActive(null);
      },
      onFocus: () => setActive(target),
      onBlur: () => setActive(null),
      onClick: () => setActive(target),
      tabIndex: 0,
    }),
    [],
  );
  return { active, bind, clear: () => setActive(null) };
}

/** The tooltip over a chart whose SVG has `viewBox="0 0 {width} {height}"` and fills its container's width. */
export function ChartTooltip({
  target,
  width,
  height,
  title,
  rows,
}: {
  target: HoverTarget | null;
  width: number;
  height: number;
  title: string;
  rows: readonly TooltipRow[];
}): ReactNode {
  if (target === null) return null;
  return (
    <div
      className={styles.tooltip}
      role="status"
      style={{ left: `${(target.x / width) * 100}%`, top: `${(target.y / height) * 100}%` }}
    >
      <div className={styles.tooltipTitle}>{title}</div>
      {rows.map((row) => (
        <div key={row.label} className={styles.tooltipRow}>
          {row.colour === undefined ? null : (
            <span
              className={styles.swatch}
              style={{ '--series-colour': row.colour } as CSSProperties}
            />
          )}
          {row.label}
          <b>{row.value}</b>
        </div>
      ))}
    </div>
  );
}

export type HoverHandlers = ReturnType<ReturnType<typeof useChartHover>['bind']>;

/**
 * The props that make an SVG mark a hit target: focusable (from `bind`), labelled, shown as a button, and
 * activated by a click or by Enter/Space. `onActivate` runs after the tooltip shows. Spread them on a `rect`
 * or a `path`: an SVG shape cannot be a `<button>`.
 */
export function hitProps(handlers: HoverHandlers, label: string, onActivate?: () => void) {
  return {
    ...handlers,
    role: 'button',
    'aria-label': label,
    onClick: () => {
      handlers.onClick();
      onActivate?.();
    },
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handlers.onClick();
        onActivate?.();
      }
    },
  };
}

/** A transparent hit target over a column of a chart. */
export function HitRect({
  handlers,
  label,
  onActivate,
  ...rect
}: {
  handlers: HoverHandlers;
  label: string;
  onActivate?: () => void;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return <rect className={styles.hit} {...rect} {...hitProps(handlers, label, onActivate)} />;
}
