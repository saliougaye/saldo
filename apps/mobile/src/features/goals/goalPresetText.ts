import type { goalPresets } from '@saldo/core';
import type { TFunction } from 'i18next';

/** The labels of the goal presets v2 (D5), for `goalPresets`: Conti's empty «Obiettivi» and the goal sheet. */
export function goalPresetText(t: TFunction): Parameters<typeof goalPresets>[0]['text'] {
  return {
    emergency: t('goals.presetEmergency'),
    trip: t('goals.presetTrip'),
    tripName: t('goals.presetTripName'),
    purchase: t('goals.presetPurchase'),
    other: t('goals.presetOther'),
  };
}
