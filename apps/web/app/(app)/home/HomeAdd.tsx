// apps/web/app/(app)/home/HomeAdd.tsx
'use client';

import { AddIsland } from '../../../src/features/transactions/AddIsland';
import { useHome } from './homeContext';

/**
 * The composer of Home (docs/redesign.md 2.3 and 3.1): the bar over the list on the desktop, the add sheet
 * below 760 px. A closed period has neither. The chosen day of the calendar presets the date.
 */
export function HomeAdd() {
  const env = useHome();
  const { t, today, period, selectedDay, dayName } = env;
  if (!period.isCurrent) return null;
  const pastDay = selectedDay !== null && selectedDay < today;
  return (
    <AddIsland
      t={t}
      locale={env.locale}
      currency={env.currency}
      minorDigits={env.minorDigits}
      today={today}
      def={env.def}
      period={env.input.period}
      rangeLabel={env.rangeLabel}
      bar={
        pastDay && selectedDay !== null
          ? t('home.barForDay', { day: dayName(selectedDay) })
          : t('web.composer.bar')
      }
      presetDate={selectedDay !== null && selectedDay <= today ? selectedDay : undefined}
      composerOpen={env.composerOpen}
      setComposerOpen={env.setComposerOpen}
      sheetOpen={env.sheetOpen}
      setSheetOpen={env.setSheetOpen}
    />
  );
}
