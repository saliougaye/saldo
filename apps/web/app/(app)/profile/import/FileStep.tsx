'use client';

import { IMPORT_LIMITS } from '@saldo/core';
import { type DragEvent, useState } from 'react';
import type { LoadedImportFile } from '../../../../src/features/import/importFile';
import { Icon } from '../../../../src/ui/Icon';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

/**
 * File (mockup `.idrop`): a drop zone that is also the label of the file input. A file above the byte limit is
 * refused before the page reads it (A9).
 */
export function FileStep({
  env,
  file,
  onLoad,
  onError,
}: {
  env: ImportEnv;
  file: LoadedImportFile | null;
  onLoad: (name: string, text: string) => void;
  onError: (reason: string) => void;
}) {
  const { t, count } = env;
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);

  const read = async (picked: File | undefined) => {
    if (picked === undefined) return;
    if (picked.size > IMPORT_LIMITS.bytes) {
      onError('limit_bytes');
      return;
    }
    setReading(true);
    try {
      onLoad(picked.name, await picked.text());
    } catch {
      onError('failed');
    } finally {
      setReading(false);
    }
  };

  const drop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    void read(event.dataTransfer.files[0]);
  };

  return (
    <>
      <label
        className={styles.drop}
        data-dragging={dragging ? '' : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <Icon name="inbox" size={24} />
        <span className={styles.dropTitle}>
          {reading ? t('csvImport.reading') : t('csvImport.dropHere')}
        </span>
        <span className={styles.dropHint}>{t('csvImport.orPick')}</span>
        <input
          className={styles.fileInput}
          type="file"
          accept=".csv,text/csv"
          aria-label={t('csvImport.pick')}
          onChange={(event) => {
            const picked = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            void read(picked);
          }}
        />
      </label>
      <p className={styles.note}>{t('csvImport.pickBody')}</p>
      {file === null ? null : (
        <p className={styles.fileRow}>
          {count('csvImport.fileMeta', file.rowCount, { name: file.name })}
        </p>
      )}
    </>
  );
}
