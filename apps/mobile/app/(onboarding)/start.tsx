import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useServer } from '../../src/auth/ServerProvider';
import { Card } from '../../src/components/Card';
import { IconBox, ListRow } from '../../src/components/ListRow';
import { Screen } from '../../src/components/Screen';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29, the first step (redesign 3.7, E7): where the data comes from. Dot 1 of the first run (A1).
 * Asked first because the answer changes the steps — an import brings its own accounts and
 * categories, and a backup brings everything. A tap answers and goes on: the step has no button (D9).
 */
export default function StartStep() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { setDraft } = useOnboarding();
  const { status } = useServer();
  // Both paths go on to the period step.
  const step = useFirstRunStep('start');
  // The icons of the same rows in Profilo (D9).
  const lead = (name: IconName) => <IconBox name={name} colour={theme.palette.textMuted} />;

  return (
    <Screen>
      {/* Reached from the phone door (signed out, nothing saved yet), the way back to the welcome
          stays open. After a sign-in there is none: going back would mean leaving the account. */}
      <StepHeader
        back={status === 'signed-out'}
        step={step.position}
        title={t('onboarding.startTitle')}
        body={t('onboarding.startBody')}
      />
      <StepChunk>
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 4 }}>
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-fresh"
                title={t('onboarding.startFresh')}
                subtitle={t('onboarding.startFreshHint')}
                subtitleLines={2}
                leading={lead('plus')}
                onPress={() => {
                  setDraft({ path: 'fresh', importPlan: null });
                  step.goNext();
                }}
                chevron
              />
            </View>
            <View style={{ height: 1, backgroundColor: theme.palette.border }} />
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-import"
                title={t('onboarding.startImport')}
                subtitle={t('onboarding.startImportHint')}
                subtitleLines={2}
                leading={lead('arrowDL')}
                onPress={() => {
                  setDraft({ path: 'import' });
                  step.goNext();
                }}
                chevron
              />
            </View>
            <View style={{ height: 1, backgroundColor: theme.palette.border }} />
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-restore"
                title={t('onboarding.startRestore')}
                subtitle={t('onboarding.startRestoreHint')}
                subtitleLines={2}
                leading={lead('inbox')}
                // The backup carries its own settings, so the boot router takes it to the tabs. As today.
                onPress={() => router.push('/profile/restore')}
                chevron
              />
            </View>
          </View>
        </Card>
      </StepChunk>
    </Screen>
  );
}
