import { useEffect, useState } from 'react';
import { useDatabase } from '../../db/DatabaseProvider';
import { useSettings } from '../../db/hooks';
import { IntroSheet } from './IntroSheet';
import { INTRO_KEY, isIntroDue } from './introSchedule';

/**
 * §5.16: the first-run intro, once per finished onboarding. Mounted in the tabs layout next to the
 * period recap and held back while `blocked` — one sheet at a time, the recap first.
 */
export function IntroGate({
  blocked,
  onBusyChange,
}: {
  blocked: boolean;
  /**
   * True until the settings are read, and while the intro is due or on screen: the card settle prompt waits for it,
   * as the intro waits for the recap (`PeriodRecapGate.onBusyChange`).
   */
  onBusyChange?: (busy: boolean) => void;
}) {
  const { kv } = useDatabase();
  const settings = useSettings();
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const completedAt = settings?.onboardingCompletedAt ?? null;
  const due =
    settings !== null &&
    completedAt !== dismissedFor &&
    isIntroDue({ onboardingCompletedAt: completedAt, stored: kv.get(INTRO_KEY) });
  const busy = settings === null || due;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  if (blocked || !due) return null;
  return (
    <IntroSheet
      onClose={() => {
        if (completedAt !== null) kv.set(INTRO_KEY, completedAt);
        setDismissedFor(completedAt);
      }}
    />
  );
}
