'use client';

import { Popover } from '@base-ui/react';
import type { LocalDate, PeriodDef } from '@saldo/core';
import { type ReactNode, useState } from 'react';
import styles from './DateField.module.css';
import { DatePicker, type DatePickerStrings } from './DatePicker';
import { Icon } from './Icon';

export interface DateFieldStrings extends DatePickerStrings {
  /** What the closed field shows for a date: «Oggi», «Ieri», «4 dic», «4 dic 2025». */
  label: (date: LocalDate) => string;
  /** The closed field without a date. */
  placeholder: string;
}

/**
 * A form's date: a field that opens `DatePicker` in a popover, as the composer's Data chip does. Choosing a
 * day closes it. `className` gives the trigger the look of the form's other inputs; `children` replaces
 * what the trigger shows (the row editor's «Oggi 10 dic» between its ‹ › steps).
 */
export function DateField({
  id,
  value,
  onChange,
  today,
  min,
  max,
  def,
  note,
  muteFuture,
  invalid,
  className,
  children,
  strings,
}: {
  id?: string;
  value: LocalDate | null;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  min?: LocalDate;
  max?: LocalDate;
  def?: PeriodDef;
  /** The line under the grid, for the chosen date. */
  note?: (date: LocalDate) => string;
  muteFuture?: boolean;
  invalid?: boolean;
  className?: string;
  children?: ReactNode;
  strings: DateFieldStrings;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        id={id}
        className={className === undefined ? styles.trigger : `${styles.trigger} ${className}`}
        aria-invalid={invalid === true ? true : undefined}
        data-date={value ?? ''}
      >
        {children ?? (
          <>
            <Icon name="cal" size={16} className={styles.icon} />
            <span
              className={value === null ? `${styles.label} ${styles.placeholder}` : styles.label}
            >
              {value === null ? strings.placeholder : strings.label(value)}
            </span>
            <Icon name="chevD" size={14} className={styles.caret} />
          </>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className={styles.positioner} sideOffset={6} align="start">
          <Popover.Popup className={styles.popup}>
            <DatePicker
              value={value}
              onChange={(date) => {
                onChange(date);
                setOpen(false);
              }}
              today={today}
              min={min}
              max={max}
              def={def}
              note={value === null || note === undefined ? undefined : note(value)}
              muteFuture={muteFuture}
              strings={strings}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
