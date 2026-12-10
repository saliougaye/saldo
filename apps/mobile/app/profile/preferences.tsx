import {
  CYCLE_START_DAY_MAX,
  PERIOD_KINDS,
  type PeriodDef,
  periodContaining,
  shownCycleStartDay,
} from '@saldo/core';
import {
  canonicalTimeZone,
  formatCycleRange,
  LANGUAGE_NAMES,
  systemTimeZone,
  timeZoneCity,
} from '@saldo/i18n';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../src/components/Card';
import { ChoiceTiles } from '../../src/components/form/ChoiceTiles';
import { DayStepper } from '../../src/components/form/DayStepper';
import { ListRow } from '../../src/components/ListRow';
import { Segmented } from '../../src/components/Segmented';
import { Toggle } from '../../src/components/Toggle';
import { useRepositories } from '../../src/db/DatabaseProvider';
import { useSettings } from '../../src/db/hooks';
import { GroupHead } from '../../src/features/accounts/GroupHead';
import { InfoButton } from '../../src/features/guide/InfoButton';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { SettingScreen } from '../../src/features/profile/SettingScreen';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

const THEMES = ['system', 'light', 'dark'] as const;

/**
 * Preferenze (redesign 3.6, F4): the theme, the language, the period, the card settle prompt, the currency and the
 * time zone on one page. The theme, the period and the prompt save on tap; the language, the currency and the time
 * zone keep their pushed pickers, which show «‹ Preferenze».
 */
export default function PreferencesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const locale = useAppLocale();
  const repos = useRepositories();
  const settings = useSettings();
  const { today, resetToCurrent } = usePeriod();
  const [device] = useState(systemTimeZone);

  const kind = settings?.periodKind ?? 'month';
  // A stored day above 28 shows as 28 (A10); the stepper writes only 1–28 (D9).
  const startDay = shownCycleStartDay(settings?.cycleStartDay ?? 27);
  const def: PeriodDef = { kind, startDay };
  const preview = periodContaining(def, today);

  const language = settings?.language ?? 'system';
  const languageLabel = language === 'system' ? t('profile.system') : LANGUAGE_NAMES[language];
  const currency = settings?.currency ?? 'EUR';
  const zone = canonicalTimeZone(settings?.timeZone ?? device);
  const deviceZone = canonicalTimeZone(device);

  const rows = { paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 };

  return (
    <SettingScreen title={t('settings.preferences')} backLabel={t('profile.title')} card={false}>
      {/* Each card carries its title (redesign v2, mockup `preferenze`). */}
      <Card padded={false}>
        <View style={[rows, { gap: 8 }]}>
          <View style={{ paddingTop: 8 }}>
            <GroupHead title={t('profile.appearanceLanguage')} />
          </View>
          <View style={{ gap: 2 }}>
            <Text>{t('profile.theme')}</Text>
            <Text size="footnote" color="textMuted">
              {t('profile.systemFollows')}
            </Text>
          </View>
          <Segmented
            accessibilityLabel={t('profile.theme')}
            value={settings?.theme ?? 'system'}
            options={THEMES.map((value) => ({
              value,
              label: t(`profile.${value}`),
              testID: `prefs-theme-${value}`,
            }))}
            onChange={(value) => repos.settings.update({ theme: value })}
          />
          <ListRow
            title={t('profile.language')}
            subtitle={languageLabel}
            onPress={() => router.push('/profile/language')}
            testID="prefs-language"
            chevron
          />
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <GroupHead title={t('period.title')} meta={<InfoButton concept="period" />} />
        <ChoiceTiles
          tiles={PERIOD_KINDS.map((value) => ({
            value,
            title: t(`period.kind_${value}`),
            note: t(`period.kindBody_${value}`),
            testID: `prefs-period-${value}`,
          }))}
          selected={kind}
          onSelect={(value) => {
            repos.settings.update({ periodKind: value });
            // The stored range belongs to the old kind (§5.2): back to the current period.
            resetToCurrent();
          }}
        />
        {kind === 'cycle' ? (
          <View>
            <Text>{t('period.cycleStartDay')}</Text>
            <DayStepper
              inline
              value={startDay}
              min={1}
              max={CYCLE_START_DAY_MAX}
              format={(day) => t('period.startDayValue', { day })}
              decreaseLabel={t('accounts.dayDecrease')}
              increaseLabel={t('accounts.dayIncrease')}
              onChange={(day) => {
                repos.settings.update({ cycleStartDay: day });
                resetToCurrent();
              }}
            />
          </View>
        ) : null}
        <View
          style={{
            gap: 2,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: theme.radii.input,
            backgroundColor: theme.palette.raised,
          }}
        >
          <Text size="footnote" color="textMuted">
            {t('profile.periodPreview')}
          </Text>
          <Text weight="semibold" tabular testID="prefs-period-preview">
            {formatCycleRange(preview, locale, today)}
          </Text>
        </View>
        <Text size="footnote" color="textMuted">
          {t('settings.cycleFootnote')}
        </Text>
      </Card>

      {/* «Carte di credito» (spec 2026-12-10-card-settle-prompt §04, C9): always shown, on only when `true`. */}
      <View style={{ gap: 6 }}>
        <Card padded={false}>
          <View style={rows}>
            <View style={{ paddingTop: 8 }}>
              <GroupHead title={t('profile.cardsSection')} />
            </View>
            <ListRow
              title={t('profile.settlePrompt')}
              subtitle={t('profile.settlePromptHint')}
              subtitleLines={2}
              testID="prefs-card-settle"
              trailing={
                <Toggle
                  value={settings?.cardSettlePrompt === true}
                  onChange={(next) => repos.settings.update({ cardSettlePrompt: next })}
                  accessibilityLabel={t('profile.settlePrompt')}
                  testID="prefs-card-settle-toggle"
                />
              }
            />
          </View>
        </Card>
        <Text size="choiceNote" color="textFaint" style={{ paddingHorizontal: 2 }}>
          {t('profile.settlePromptNote')}
        </Text>
      </View>

      <Card padded={false}>
        <View style={rows}>
          <View style={{ paddingTop: 8 }}>
            <GroupHead title={t('profile.currencyZoneSection')} />
          </View>
          <ListRow
            title={t('profile.currency')}
            subtitle={t('profile.currencyConfirmBody')}
            trailing={<Text color="textMuted">{currency}</Text>}
            onPress={() => router.push('/profile/currency')}
            testID="prefs-currency"
            chevron
          />
          <ListRow
            title={t('profile.timeZone')}
            subtitle={
              zone === deviceZone
                ? t('profile.zoneSameAsDevice')
                : t('profile.zoneOtherThanDevice', { zone: timeZoneCity(deviceZone, locale) })
            }
            trailing={<Text color="textMuted">{timeZoneCity(zone, locale)}</Text>}
            onPress={() => router.push('/profile/timezone')}
            testID="prefs-timezone"
            chevron
          />
        </View>
      </Card>
    </SettingScreen>
  );
}
