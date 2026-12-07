'use client';

import { ACCOUNT_NAME_MAX, IMPORT_FIELDS, type ImportField, type ImportMapping } from '@saldo/core';
import {
  type LoadedImportFile,
  NO_COLUMN,
  sampleValues,
} from '../../../../src/features/import/importFile';
import { Button } from '../../../../src/ui/Button';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Icon } from '../../../../src/ui/Icon';
import { Select, type SelectOption } from '../../../../src/ui/Select';
import { TextField } from '../../../../src/ui/TextField';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

const REQUIRED: ReadonlySet<ImportField> = new Set(['date', 'amount']);

/**
 * Colonne (mockup `.imr`): what the file was recognised as, the file row with «Cambia file», the mapping table (one
 * column picker for each field with two samples), then the default account (E8).
 */
export function ColumnsStep({
  env,
  file,
  mapping,
  accounts,
  onMapping,
  onChangeFile,
}: {
  env: ImportEnv;
  file: LoadedImportFile;
  mapping: ImportMapping;
  accounts: readonly { id: string; name: string }[];
  onMapping: (mapping: ImportMapping) => void;
  onChangeFile: () => void;
}) {
  const { t, count } = env;
  const options: SelectOption[] = [
    { value: NO_COLUMN, label: t('csvImport.noColumn') },
    ...file.headers.map((header, index) => ({
      value: String(index),
      label: header === '' ? t('csvImport.unnamedColumn', { index: index + 1 }) : header,
    })),
  ];
  const setColumn = (field: ImportField, value: string) =>
    onMapping({
      ...mapping,
      columns: { ...mapping.columns, [field]: value === NO_COLUMN ? null : Number(value) },
    });
  const toggleAccount = (name: string) =>
    onMapping({
      ...mapping,
      defaultAccountName: mapping.defaultAccountName === name ? null : name,
    });

  return (
    <>
      <p className={styles.lead}>{t(`csvImport.recognised_${file.preset}`)}</p>
      <div className={styles.fileRow}>
        <span className={styles.fileName}>
          {count('csvImport.fileMeta', file.rowCount, { name: file.name })}
        </span>
        <Button variant="link" onClick={onChangeFile}>
          {t('csvImport.changeFile')}
        </Button>
      </div>

      {/* The mapping table (mockup `.imr`): the field, ‹, the column, two samples of it. */}
      {/* biome-ignore lint/a11y/useSemanticElements: a block of labelled selects, not a fieldset of inputs. */}
      <div className={styles.mapping} role="group" aria-label={t('csvImport.columns')}>
        {IMPORT_FIELDS.map((field) => {
          const column = mapping.columns[field];
          const required = REQUIRED.has(field);
          return (
            <div key={field} className={styles.mapRow}>
              <span className={styles.mapLabel} aria-hidden="true">
                {t(`csvImport.field_${field}`)}
                {required ? (
                  <span className={styles.required}>{t('csvImport.required')}</span>
                ) : null}
              </span>
              <Icon name="chevL" size={14} className={styles.mapArrow} />
              <div className={styles.mapSelect}>
                <Select
                  label={t(`csvImport.field_${field}`)}
                  value={column === null ? NO_COLUMN : String(column)}
                  options={options}
                  placeholder={t('csvImport.noColumn')}
                  invalid={required && column === null}
                  onChange={(value) => setColumn(field, value)}
                />
              </div>
              <span className={styles.sample}>
                {column === null ? '' : sampleValues(file, column).join(' · ')}
              </span>
            </div>
          );
        })}
      </div>

      <h3 className={styles.sectionTitle}>{t('csvImport.options')}</h3>
      {accounts.length === 0 ? (
        // The first run, or a user whose accounts are all archived: nothing to pick, so a name to type, as the
        // phone's wizard (redesign 3.7c, C5). A blank field is no default account.
        <TextField
          label={t('csvImport.defaultAccount')}
          placeholder={t('csvImport.defaultAccountPlaceholder')}
          value={mapping.defaultAccountName ?? ''}
          maxLength={ACCOUNT_NAME_MAX}
          autoComplete="off"
          onChange={(event) =>
            onMapping({
              ...mapping,
              defaultAccountName: event.target.value.trim() === '' ? null : event.target.value,
            })
          }
        />
      ) : (
        <>
          <ChipGroup
            label={t('csvImport.defaultAccount')}
            options={accounts.map((account) => ({ value: account.name, label: account.name }))}
            selected={mapping.defaultAccountName === null ? [] : [mapping.defaultAccountName]}
            onToggle={toggleAccount}
          />
          <p className={styles.note}>{t('csvImport.defaultAccountPlaceholder')}</p>
        </>
      )}
    </>
  );
}
