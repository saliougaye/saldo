// apps/web/src/ui/ToastProvider.tsx
'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { Toast, UNDO_TOAST_MS } from './Toast';

export interface ToastRequest {
  message: string;
  /** «Annulla»: shown for 5 seconds (docs/redesign.md 2.5). */
  undo?: { label: string; onUndo: () => void };
}

interface ToastValue {
  show: (request: ToastRequest) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

/** Plain confirmations («Modifiche salvate») stay as long as an undo: one rule, easy to read. */
const TOAST_MS = UNDO_TOAST_MS;

/**
 * One toast at a time for the client islands: a new one replaces the one on screen, as on the phone.
 * After save, archive, close, delete, restore and import (docs/redesign.md 2.5).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<(ToastRequest & { key: number }) | null>(null);
  const show = useCallback((request: ToastRequest) => {
    setCurrent({ ...request, key: Date.now() });
  }, []);
  const dismiss = useCallback(() => setCurrent(null), []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {current === null ? null : (
        <Toast
          key={current.key}
          message={current.message}
          durationMs={current.undo === undefined ? TOAST_MS : UNDO_TOAST_MS}
          onDismiss={dismiss}
          action={
            current.undo === undefined
              ? undefined
              : {
                  label: current.undo.label,
                  onClick: () => {
                    current.undo?.onUndo();
                    dismiss();
                  },
                }
          }
        />
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (value === null) throw new Error('useToast needs a ToastProvider above it');
  return value;
}
