import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { ErrorNote } from '../../src/components/ErrorNote';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { db } from '../../src/db/client';
import { useDatabase } from '../../src/db/DatabaseProvider';
import { useSettings } from '../../src/db/hooks';
import { ImportWizard } from '../../src/features/import/ImportWizard';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { applyImport, existingFingerprints } from '../../src/io/importService';
import { Icon } from '../../src/theme/Icon';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §11.3 from Profile and Statistiche, as a sheet (redesign 3.6, plan 3.6f F1): the wizard with its steps, written as
 * soon as the preview is accepted, with the choices of «Valori nel file» (D15). Then the result.
 */
export default function ImportScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useDatabase();
  const settings = useSettings();
  const [outcome, setOutcome] = useState<{
    imported: number;
    skipped: number;
    errors: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Screen sheet>
        <ScreenHeader title={t('csvImport.title')} backIcon="x" />

        {outcome === null ? (
          <ImportWizard
            steps
            currency={settings?.currency ?? 'EUR'}
            context={() => ({
              accounts: repos.accounts.list(),
              categories: repos.categories.list(),
              tags: repos.tags.list(),
              existingFingerprints: existingFingerprints(repos),
            })}
            confirmLabel={(plan) => t('csvImport.confirm', { count: plan.transactions.length })}
            confirming={busy}
            onConfirm={(plan, matches) => {
              setBusy(true);
              setError(null);
              try {
                setOutcome({
                  ...applyImport(db, repos, plan, { matches }),
                  errors: plan.errors.length,
                });
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : t('csvImport.failed'));
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : (
          <>
            <Card>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <Icon name="check" size={26} color={theme.palette.positive} />
                <Text size="headline" weight="semibold" tracking="tight">
                  {t('csvImport.resultTitle')}
                </Text>
                <Text color="textMuted" style={{ textAlign: 'center' }}>
                  {t('csvImport.resultBody', { count: outcome.imported })}
                </Text>
                <Text size="footnote" color="textMuted" style={{ textAlign: 'center' }}>
                  {t('csvImport.done', outcome)}
                </Text>
              </View>
            </Card>
            <PrimaryButton
              testID="import-see-transactions"
              label={t('csvImport.seeTransactions')}
              onPress={() => router.dismissTo('/(tabs)/transactions')}
            />
            <SecondaryButton label={t('common.close')} onPress={() => router.back()} />
          </>
        )}

        {error === null ? null : <ErrorNote message={error} />}
      </Screen>
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
