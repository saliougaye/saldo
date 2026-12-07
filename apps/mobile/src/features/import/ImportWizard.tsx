import {
  type CurrencyCode,
  checkImportLimits,
  detectPreset,
  IMPORT_FIELDS,
  IMPORT_LIMITS,
  type ImportContext,
  type ImportField,
  type ImportFileValues,
  type ImportMapping,
  type ImportMatchCandidates,
  type ImportPlan,
  importFileValues,
  importMatchCandidates,
  type ImportValueMatches as Matches,
  mappingFor,
  type PresetName,
  parseCsv,
  planImport,
} from '@saldo/core';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { PrimaryButton, SecondaryButton, SmallButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { ListRow } from '../../components/ListRow';
import { SectionLabel } from '../../components/SectionLabel';
import { Sheet } from '../../components/Sheet';
import { TextField } from '../../components/TextField';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { ImportValueMatches } from './ImportValueMatches';

/** How many planned rows the preview shows (§11.3 step 4). */
const PREVIEW_ROWS = 20;

interface LoadedFile {
  name: string;
  headers: string[];
  body: string[][];
  preset: PresetName;
}

type Step = 'pick' | 'map' | 'preview';

const STEPS: readonly { step: Step; label: string }[] = [
  { step: 'pick', label: 'csvImport.stepFile' },
  { step: 'map', label: 'csvImport.columns' },
  { step: 'preview', label: 'csvImport.preview' },
];

/** The fields a row cannot do without (mockup «obbligatoria»). */
const REQUIRED: ReadonlySet<ImportField> = new Set(['date', 'amount']);

const noMatches = (): Matches => ({
  accounts: new Map(),
  categories: { expense: new Map(), income: new Map() },
});

/** What one preview reads: the context, once, and what the plan and «Valori nel file» derive from it. */
interface Planned {
  plan: ImportPlan;
  context: ImportContext;
  values: ImportFileValues;
  candidates: ImportMatchCandidates;
}

export interface ImportWizardProps {
  currency: CurrencyCode;
  /** What already exists, read when the preview is built so it reflects the latest rows. */
  context: () => Omit<ImportContext, 'currency'>;
  confirmLabel: (plan: ImportPlan) => string;
  /**
   * The user accepted the preview. Writing it — now, or at the end of onboarding — is the caller's call. `matches`
   * are the choices of «Valori nel file» that the plan was made with (D15): pass them to the write.
   */
  onConfirm: (plan: ImportPlan, matches?: Matches) => void;
  /** The caller is writing the plan. */
  confirming?: boolean;
  /** Shows «File · Colonne · Anteprima» over each step (redesign 3.6, G11). */
  steps?: boolean;
}

/**
 * §11.3 steps 1–4 — file, preset, mapping, preview — as one component with three states rather than
 * routes: the parsed file lives in state, and a back button that dropped it would be worse than a
 * step that says where you are. Profile applies the plan straight away; onboarding keeps it until
 * "Inizia" (§6.29).
 */
export function ImportWizard({
  currency,
  context,
  confirmLabel,
  onConfirm,
  confirming = false,
  steps = false,
}: ImportWizardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const [step, setStep] = useState<Step>('pick');
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [planned, setPlanned] = useState<Planned | null>(null);
  const [matches, setMatches] = useState<Matches>(noMatches);
  const plan = planned?.plan ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ImportField | null>(null);

  const pick = () => {
    setBusy(true);
    setError(null);
    void (async () => {
      try {
        const picked = await DocumentPicker.getDocumentAsync({
          type: ['text/csv', 'text/comma-separated-values', '*/*'],
          copyToCacheDirectory: true,
        });
        if (picked.canceled) return;
        const asset = picked.assets[0];
        if (asset === undefined) return;
        // The limits of A9: a file too large is not even read.
        if (asset.size !== undefined && asset.size > IMPORT_LIMITS.bytes) {
          setError(t('csvImport.limit_bytes'));
          return;
        }
        const text = await new File(asset.uri).text();
        const parsed = parseCsv(text);
        const limit = checkImportLimits(parsed, asset.size ?? text.length);
        if (limit !== null) {
          setError(t(`csvImport.limit_${limit}`));
          return;
        }
        const { rows } = parsed;
        const headers = rows[0];
        if (headers === undefined || rows.length < 2) {
          setError(t('csvImport.empty'));
          return;
        }
        const preset = detectPreset(headers);
        setFile({ name: asset.name, headers, body: rows.slice(1), preset });
        setMapping(mappingFor(headers, preset));
        setPlanned(null);
        setMatches(noMatches());
        setStep('map');
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : t('csvImport.failed'));
      } finally {
        setBusy(false);
      }
    })();
  };

  const buildPlan = () => {
    if (file === null || mapping === null) return;
    // `context()` reads the database: once for each preview, for the plan, the values and the candidates.
    const read: ImportContext = { currency, ...context() };
    setPlanned({
      plan: planImport(file.body, mapping, { ...read, matches }),
      context: read,
      values: importFileValues(file.body, mapping, read),
      candidates: importMatchCandidates(read),
    });
    setStep('preview');
  };

  /** A choice of «Valori nel file»: the preview plans again with it, on the context it already read. */
  const changeMatches = (next: Matches) => {
    setMatches(next);
    if (file === null || mapping === null || planned === null) return;
    setPlanned({
      ...planned,
      plan: planImport(file.body, mapping, { ...planned.context, matches: next }),
    });
  };

  const hasCandidates =
    planned !== null &&
    (planned.candidates.accounts.length > 0 ||
      planned.candidates.categories.expense.length > 0 ||
      planned.candidates.categories.income.length > 0);

  const stepIndex = STEPS.findIndex((each) => each.step === step);
  // Numbered discs (mockup `.isteps`): the current one in ink, a done one with a check, the next ones outlined.
  const disc = theme.layout.iconBoxSmall - 4;
  const stepHeader = steps ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
      {STEPS.map((each, index) => {
        const current = index === stepIndex;
        const done = index < stepIndex;
        return (
          <View key={each.step} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: disc,
                height: disc,
                borderRadius: disc / 2,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: current ? 0 : 1,
                borderColor: theme.palette.borderStrong,
                backgroundColor: current ? theme.palette.text : 'transparent',
              }}
            >
              {done ? (
                <Icon name="check" size={12} color={theme.palette.textMuted} />
              ) : (
                <Text size="caption" tabular color={current ? 'onAccent' : 'textMuted'}>
                  {String(index + 1)}
                </Text>
              )}
            </View>
            <Text
              size="footnote"
              weight={current ? 'medium' : 'regular'}
              color={current ? 'text' : 'textMuted'}
            >
              {t(each.label)}
            </Text>
          </View>
        );
      })}
    </View>
  ) : null;

  /** "1 conto, 3 categorie e 2 etichette": only what there is, and counted properly. */
  const willCreate = (current: ImportPlan): string | null => {
    const parts = [
      current.newAccounts.length > 0
        ? t('csvImport.willCreateAccounts', { count: current.newAccounts.length })
        : null,
      current.newCategories.length > 0
        ? t('csvImport.willCreateCategories', { count: current.newCategories.length })
        : null,
      current.newTags.length > 0
        ? t('csvImport.willCreateTags', { count: current.newTags.length })
        : null,
    ].filter((part): part is string => part !== null);
    if (parts.length === 0) return null;
    const last = parts.pop() ?? '';
    return parts.length === 0 ? last : `${parts.join(', ')} ${t('common.and')} ${last}`;
  };

  const columnName = (index: number | null): string =>
    index === null ? t('csvImport.noColumn') : (file?.headers[index] ?? String(index));

  const setColumn = (index: number | null) => () => {
    const field = editing;
    if (field === null) return;
    setMapping((current) =>
      current === null ? current : { ...current, columns: { ...current.columns, [field]: index } },
    );
    setEditing(null);
  };

  return (
    <>
      {stepHeader}
      {step === 'pick' ? (
        // The lead, then a dashed zone that opens the picker (mockup `import-1-file`): a phone has nothing to drop.
        <>
          <Text color="textMuted">{t('csvImport.pickBody')}</Text>
          <Pressable
            testID="import-pick"
            accessibilityRole="button"
            accessibilityLabel={t('csvImport.pick')}
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={pick}
            style={({ pressed }) => ({
              alignItems: 'center',
              gap: 8,
              paddingVertical: 32,
              paddingHorizontal: theme.layout.cardPadding,
              borderRadius: theme.radii.card,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: theme.palette.borderStrong,
              opacity: busy ? 0.5 : pressed ? 0.7 : 1,
            })}
          >
            <Icon name="arrowUR" size={20} color={theme.palette.textMuted} />
            <Text weight="semibold">{busy ? t('csvImport.reading') : t('csvImport.pick')}</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'map' && file !== null && mapping !== null ? (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="archive" size={18} color={theme.palette.textMuted} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text weight="medium" numberOfLines={1}>
                  {t('csvImport.fileMeta', { name: file.name, count: file.body.length })}
                </Text>
                <Text size="footnote" color="textMuted" style={{ marginTop: 2 }}>
                  {t(`csvImport.recognised_${file.preset}`)}
                </Text>
              </View>
              <SmallButton label={t('csvImport.changeFile')} disabled={busy} onPress={pick} />
            </View>
          </Card>

          <SectionLabel>{t('csvImport.columns')}</SectionLabel>
          <Card padded={false}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {IMPORT_FIELDS.map((field) => (
                <ListRow
                  key={field}
                  title={t(`csvImport.field_${field}`)}
                  subtitle={REQUIRED.has(field) ? t('csvImport.required') : undefined}
                  trailing={<Text color="textMuted">{columnName(mapping.columns[field])}</Text>}
                  chevron
                  onPress={() => setEditing(field)}
                />
              ))}
            </View>
          </Card>

          <SectionLabel>{t('csvImport.options')}</SectionLabel>
          <Card>
            <TextField
              label={t('csvImport.defaultAccount')}
              placeholder={t('csvImport.defaultAccountPlaceholder')}
              value={mapping.defaultAccountName ?? ''}
              onChangeText={(value) =>
                setMapping({ ...mapping, defaultAccountName: value === '' ? null : value })
              }
            />
            <View style={{ height: 12 }} />
            <TextField
              label={t('csvImport.defaultCategory')}
              placeholder={t('csvImport.defaultCategoryPlaceholder')}
              value={mapping.defaultCategoryName ?? ''}
              onChangeText={(value) =>
                setMapping({ ...mapping, defaultCategoryName: value === '' ? null : value })
              }
            />
          </Card>

          <PrimaryButton label={t('csvImport.preview')} onPress={buildPlan} />
        </>
      ) : null}

      {step === 'preview' && plan !== null ? (
        <>
          <Card>
            <Text weight="medium">
              {t('csvImport.summary', {
                imported: plan.transactions.length,
                skipped: plan.duplicates,
                errors: plan.errors.length,
              })}
            </Text>
            {willCreate(plan) === null ? null : (
              <Text size="footnote" color="textMuted" style={{ marginTop: 8 }}>
                {t('csvImport.willCreate', { what: willCreate(plan) })}
              </Text>
            )}
          </Card>

          {plan.errors.length > 0 ? (
            <Card>
              <Text size="footnote" color="accent">
                {plan.errors
                  .slice(0, PREVIEW_ROWS)
                  .map((row) =>
                    t('csvImport.errorRow', {
                      row: row.rowNumber,
                      reason: t(`csvImport.reason_${row.reason}`),
                      value: row.value,
                    }),
                  )
                  .join('\n')}
              </Text>
            </Card>
          ) : null}

          <Card padded={false}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {plan.transactions.slice(0, PREVIEW_ROWS).map((row) => (
                <ListRow
                  key={`${row.rowNumber}-${row.fingerprint}`}
                  title={row.description === '' ? row.categoryName : row.description}
                  subtitle={`${row.date} · ${row.accountName} · ${row.categoryName}`}
                  trailing={
                    <AmountText
                      minor={row.kind === 'income' ? row.amount : -row.amount}
                      currency={currency}
                      locale={locale}
                      color={row.kind === 'income' ? 'positive' : 'textMuted'}
                      align="end"
                      plain
                    />
                  }
                />
              ))}
            </View>
          </Card>

          {planned !== null && hasCandidates ? (
            <ImportValueMatches
              values={planned.values}
              candidates={planned.candidates}
              matches={matches}
              onChange={changeMatches}
            />
          ) : null}

          <Text size="caption" color="textFaint">
            {t('csvImport.nothingSaved')}
          </Text>

          <PrimaryButton
            label={confirmLabel(plan)}
            disabled={busy || confirming || plan.transactions.length === 0}
            onPress={() => onConfirm(plan, matches)}
          />
          <SecondaryButton label={t('csvImport.backToMapping')} onPress={() => setStep('map')} />
        </>
      ) : null}

      {error === null ? null : (
        <Text size="footnote" color="accent">
          {error}
        </Text>
      )}

      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === null ? '' : t(`csvImport.field_${editing}`)}
      >
        <ListRow title={t('csvImport.noColumn')} onPress={setColumn(null)} />
        {(file?.headers ?? []).map((header, index) => (
          <ListRow
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is the identity — this is column N of the file, and the list never reorders.
            key={`${header}-${index}`}
            title={header === '' ? t('csvImport.unnamedColumn', { index: index + 1 }) : header}
            subtitle={file?.body[0]?.[index] ?? undefined}
            onPress={setColumn(index)}
          />
        ))}
      </Sheet>
    </>
  );
}
