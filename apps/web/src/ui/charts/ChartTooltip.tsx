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
 * A hit target of a chart: a transparent rect, focusable, labelled, with the hover handlers. A rect cannot be a
 * `<button>`, so it takes the role; `onActivate` runs on a click or on Enter/Space, after the tooltip shows.
 */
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
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG rect cannot be a <button>
    <rect
      className={styles.hit}
      role="button"
      aria-label={label}
      {...rect}
      {...handlers}
      onClick={() => {
        handlers.onClick();
        onActivate?.();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handlers.onClick();
          onActivate?.();
        }
      }}
    />
  );
}
