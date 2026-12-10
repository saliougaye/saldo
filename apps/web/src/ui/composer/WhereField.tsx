// apps/web/src/ui/composer/WhereField.tsx
'use client';

import type { PayeeSuggestion } from '@saldo/core';
import { type KeyboardEvent, useId, useState } from 'react';
import { isSubmitShortcut } from '../submitShortcut';
import styles from './composer.module.css';

/**
 * «Dove — es. Esselunga» with its suggestions under it (a combobox). ↑ ↓ move, Enter picks the highlighted
 * one, Escape closes the list. With the list closed, Enter submits the composer's form; ⌘↵ submits it always.
 */
export function WhereField({
  value,
  onChange,
  onPick,
  suggest,
  placeholder,
  label,
  autoFocus = false,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onPick: (payee: PayeeSuggestion) => void;
  suggest: (query: string) => readonly PayeeSuggestion[];
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = open ? suggest(value) : [];

  const pick = (payee: PayeeSuggestion) => {
    onPick(payee);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (list.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const by = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (current + by + list.length) % list.length);
    } else if (event.key === 'Enter' && !isSubmitShortcut(event)) {
      const payee = list[active];
      if (payee === undefined) return;
      event.preventDefault();
      pick(payee);
    } else if (event.key === 'Escape') {
      // Close the list only: the composer must not see this Escape.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <>
      <input
        className={className ?? styles.where}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={list.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={list.length > 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        // biome-ignore lint/a11y/noAutofocus: the composer opens on a click or a key and the user types at once
        autoFocus={autoFocus}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {list.length === 0 ? null : (
        <div className={styles.suggestions} id={`${id}-list`} role="listbox" aria-label={label}>
          {list.map((payee, index) => (
            <button
              key={payee.description}
              id={`${id}-${index}`}
              type="button"
              role="option"
              aria-selected={index === active}
              className={styles.suggestion}
              // Before the input's blur closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(payee);
              }}
            >
              {payee.description}
              <span className={styles.suggestionMeta}>{payee.count}×</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
