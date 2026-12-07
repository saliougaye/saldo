'use client';

import type { LocalDate } from '@saldo/core';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { FrameSeed } from '../features/period/frame';
import { todayFor } from '../features/period/today';

const FrameContext = createContext<FrameSeed | null>(null);

/** The app layout puts the seed here, one time for each visit (spec 2026-12-07 §03). */
export function FrameProvider({ seed, children }: { seed: FrameSeed; children: ReactNode }) {
  return <FrameContext value={seed}>{children}</FrameContext>;
}

export interface Frame extends FrameSeed {
  /** «Today» in the user's zone, from the browser's clock: the function the server uses (§17.1.5). */
  today: LocalDate;
}

/** The seed and «today», for a page that draws its frame in the browser. */
export function useFrame(): Frame {
  const seed = useContext(FrameContext);
  if (seed === null) throw new Error('useFrame needs FrameProvider (app layout)');
  const { today } = todayFor({ timeZone: seed.timeZone }, seed.timeZone);
  return useMemo(() => ({ ...seed, today }), [seed, today]);
}
