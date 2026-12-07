'use client';

import type { ImportMatchTarget } from '@saldo/core';
import { formatDayMonth, formatMoney } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import {
  type ImportChoiceGroup,
  type ImportChoices,
  NEW_VALUE,
  pickerValue,
  targetOf,
} from '../../../../src/features/import/importFile';
import type { ImportPreview } from '../../../../src/server/write/import';
import { Icon } from '../../../../src/ui/Icon';
import { Select, type SelectOption } from '../../../../src/ui/Select';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

/** «1 conto, 3 categorie e 2 tag»: only what there is (the phone's sentence). */
function willCreate(env: ImportEnv, preview: ImportPreview): string | null {
  const { t, locale } = env;
  const parts = [
    preview.newAccounts.length > 0
      ? plural(t, locale, 'csvImport.willCreateAccounts', preview.newAccounts.length)
      : null,
    preview.newCategories.length > 0
      ? plural(t, locale, 'csvImport.willCreateCategories', preview.newCategories.length)
      : null,
    preview.newTags.length > 0
      ? plural(t, locale, 'csvImport.willCreateTags', preview.newTags.length)
      : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return null;
  const last = parts.pop() ?? '';
  return parts.length === 0 ? last : `${parts.join(', ')} ${t('common.and')} ${last}`;
}

/**
 * Anteprima (mockup `.isum`, `.itab`, `.ivals`): three figures, what the import creates, the first rows with the
 * error rows among them, the errors, and the file's categories and accounts (D15). A change of a value runs the preview again (E14).
 */
export function PreviewStep({
  env,
  preview,
  choices,
  busy,
  values = true,
  onChoose,
}: {
  env: ImportEnv;
  preview: ImportPreview;
  choices: ImportChoices;
  busy: boolean;
  /** «Valori nel file». The first run has no row to match a value to, so it hides them (redesign 3.7c, C5). */
  values?: boolean;
  onChoose?: (group: ImportChoiceGroup, key: string, target: ImportMatchTarget) => void;
}) {
  const { t, locale, currency } = env;
  const { summary } = preview;
  const what = willCreate(env, preview);
  const errorLine = (row: ImportPreview['errors'][number]) =>
    t('csvImport.errorRow', {
      row: row.rowNumber,
      reason: t(`csvImport.reason_${row.reason}`),
      value: row.value,
    });
  // The error rows sit in the table among the good ones (mockup `.itab`), as far as the table reaches.
  const allShown = preview.rows.length === summary.imported;
  const lastShown = preview.rows.reduce((max, row) => Math.max(max, row.rowNumber), 0);
  const lines = [
    ...preview.rows.map((row) => ({ kind: 'row' as const, at: row.rowNumber, row })),
    ...preview.errors
      .filter((row) => allShown || row.rowNumber <= lastShown)
      .map((error) => ({ kind: 'error' as const, at: error.rowNumber, error })),
  ].sort((a, b) => a.at - b.at);
  const parentName = new Map(
    [...preview.candidates.categories.expense, ...preview.candidates.categories.income].map(
      (row) => [row.id, row.name],
    ),
  );
  const categoryOptions = (kind: 'expense' | 'income'): SelectOption[] => [
    { value: NEW_VALUE, label: t('csvImport.createNewCategory') },
    ...preview.candidates.categories[kind].map((row) => ({
      value: row.id,
      label: row.name,
      hint: row.parentId === null ? undefined : parentName.get(row.parentId),
    })),
  ];
  const accountOptions: SelectOption[] = [
    { value: NEW_VALUE, label: t('csvImport.createNewAccount') },
    ...preview.candidates.accounts.map((row) => ({ value: row.id, label: row.name })),
  ];

  const picker = (
    group: ImportChoiceGroup,
    value: { key: string; name: string; match: string | null },
    candidates: SelectOption[],
  ) => {
    // A value can match an archived row by name: it is not a candidate, but the import uses it.
    const options =
      value.match === null || candidates.some((option) => option.value === value.match)
        ? candidates
        : [...candidates, { value: value.match, label: value.name }];
    return (
      <div
        key={`${group}:${value.key}`}
        className={styles.valueRow}
        aria-disabled={busy || undefined}
      >
        <Select
          label={value.name}
          value={pickerValue(choices[group][value.key], value.match)}
          options={options}
          placeholder={
            group === 'accounts'
              ? t('csvImport.createNewAccount')
              : t('csvImport.createNewCategory')
          }
          hintInTrigger={false}
          onChange={(next) => {
            if (!busy) onChoose?.(group, value.key, targetOf(next));
          }}
        />
      </div>
    );
  };

  return (
    <>
      <ul className={styles.stats}>
        <li className={`${styles.stat} ${styles.statGood}`}>
          {t('csvImport.statToImport', { count: summary.imported })}
        </li>
        <li className={styles.stat}>
          {plural(t, locale, 'csvImport.statDuplicates', summary.duplicates)}
        </li>
        <li className={`${styles.stat} ${summary.errors > 0 ? styles.statBad : ''}`}>
          {plural(t, locale, 'csvImport.statErrors', summary.errors)}
        </li>
      </ul>
      {/* Two lines: `willCreate` is a sentence without a full stop. */}
      {what === null ? null : <p className={styles.note}>{t('csvImport.willCreate', { what })}</p>}
      <p className={styles.note}>{t('csvImport.nothingSaved')}</p>

      {lines.length === 0 ? null : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={styles.visuallyHidden}>{t('csvImport.preview')}</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.statusCell}>
                  <span className={styles.visuallyHidden}>{t('csvImport.rowState')}</span>
                </th>
                <th scope="col">{t('csvImport.field_date')}</th>
                <th scope="col">{t('csvImport.field_description')}</th>
                <th scope="col">{t('csvImport.field_category')}</th>
                <th scope="col">{t('csvImport.field_account')}</th>
                <th scope="col" className={styles.amount}>
                  {t('csvImport.field_amount')}
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) =>
                line.kind === 'row' ? (
                  <tr key={`r${line.row.rowNumber}`}>
                    <td className={styles.statusCell}>
                      <Icon name="check" size={13} className={styles.okMark} />
                      <span className={styles.visuallyHidden}>{t('csvImport.rowOk')}</span>
                    </td>
                    <td>{formatDayMonth(line.row.date, locale)}</td>
                    <td>
                      {line.row.description === '' ? line.row.categoryName : line.row.description}
                    </td>
                    <td>{line.row.categoryName}</td>
                    <td>{line.row.accountName}</td>
                    <td className={styles.amount} data-kind={line.row.kind}>
                      {formatMoney(
                        line.row.kind === 'income' ? line.row.amount : -line.row.amount,
                        currency,
                        locale,
                      )}
                    </td>
                  </tr>
                ) : (
                  <tr
                    key={`e${line.error.rowNumber}-${line.error.reason}`}
                    className={styles.errorRow}
                  >
                    <td className={styles.statusCell}>
                      <Icon name="x" size={13} />
                    </td>
                    <td colSpan={5}>{errorLine(line.error)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      {preview.errors.length === 0 ? null : (
        <ul className={styles.errors}>
          {preview.errors.map((row) => (
            <li key={`${row.rowNumber}-${row.reason}`}>
              <Icon name="excl" size={13} />
              {errorLine(row)}
            </li>
          ))}
        </ul>
      )}

      {values ? (
        <>
          <h3 className={styles.sectionTitle}>{t('csvImport.fileValues')}</h3>
          <div className={styles.values}>
            <section className={styles.valueColumn} aria-label={t('csvImport.fileCategories')}>
              <h4 className={styles.valueTitle}>{t('csvImport.fileCategories')}</h4>
              {preview.values.categories.expense.map((value) =>
                picker('expense', value, categoryOptions('expense')),
              )}
              {preview.values.categories.income.map((value) =>
                picker('income', value, categoryOptions('income')),
              )}
            </section>
            <section className={styles.valueColumn} aria-label={t('csvImport.fileAccounts')}>
              <h4 className={styles.valueTitle}>{t('csvImport.fileAccounts')}</h4>
              {preview.values.accounts.map((value) => picker('accounts', value, accountOptions))}
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}
