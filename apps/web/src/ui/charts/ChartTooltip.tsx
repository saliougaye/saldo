// apps/web/src/ui/charts/ChartTooltip.tsx
'use client';

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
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

/**
 * The drawn width of a chart, in SVG units: the viewBox follows the container, so the text keeps its size on a
 * narrow screen (a fixed `viewBox` shrinks every label with it). `max` is the width before the first measure and
 * the widest the chart draws; `min` keeps the marks apart.
 */
export function useChartWidth(max: number, min = 300) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(max);
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const measure = () => setWidth(Math.max(min, Math.min(max, Math.round(element.clientWidth))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [max, min]);
  return [ref, width] as const;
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
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ place: 'above' | 'below' | 'top'; shift: number }>({
    place: 'above',
    shift: 0,
  });
  // Keep the tooltip inside the chart: above the mark, else below it, else at the top edge; pushed in from the sides.
  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.offsetParent;
    if (element === null || !(parent instanceof HTMLElement) || target === null) return;
    const x = (target.x / width) * parent.clientWidth;
    const y = (target.y / height) * parent.clientHeight;
    const left = x - element.offsetWidth / 2;
    const overflow =
      left < 0 ? -left : Math.max(0, left + element.offsetWidth - parent.clientWidth) * -1;
    const room = parent.clientHeight;
    const place =
      y - element.offsetHeight - 10 >= 0
        ? 'above'
        : y + 10 + element.offsetHeight <= room
          ? 'below'
          : 'top';
    setFit({ place, shift: overflow });
  }, [target, width, height]);
  if (target === null) return null;
  return (
    <div
      ref={ref}
      className={styles.tooltip}
      role="status"
      style={{
        left: `${(target.x / width) * 100}%`,
        top: fit.place === 'top' ? 0 : `${(target.y / height) * 100}%`,
        translate: `calc(-50% + ${fit.shift}px) ${fit.place === 'above' ? 'calc(-100% - 10px)' : fit.place === 'below' ? '10px' : '0px'}`,
      }}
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

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

/**
 * A real `<button>` over a mark of a chart that does something (a column that opens a period, a day that opens
 * its list, a node that filters): drawn as a transparent box at the mark's place, so it keeps the native focus,
 * Enter and Space. `view` is the SVG's `viewBox` size; the box is in the same units. `onIntent` runs on hover
 * and focus (a prefetch, tRPC spec §04).
 */
export function HitButton({
  view,
  box,
  handlers,
  label,
  pressed,
  current = false,
  onActivate,
  onIntent,
}: {
  view: { width: number; height: number };
  box: { x: number; y: number; width: number; height: number };
  handlers: HoverHandlers;
  label: string;
  /** `aria-pressed`: a mark that toggles a filter or a list. */
  pressed?: boolean;
  /** `aria-current`: the mark of what the page shows. */
  current?: boolean;
  onActivate: () => void;
  onIntent?: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.hitButton}
      style={{
        left: percent(box.x, view.width),
        top: percent(box.y, view.height),
        width: percent(box.width, view.width),
        height: percent(box.height, view.height),
      }}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={current ? 'true' : undefined}
      onPointerEnter={() => {
        handlers.onPointerEnter();
        onIntent?.();
      }}
      onPointerLeave={handlers.onPointerLeave}
      onFocus={() => {
        handlers.onFocus();
        onIntent?.();
      }}
      onBlur={handlers.onBlur}
      onClick={() => {
        handlers.onClick();
        onActivate();
      }}
    />
  );
}
