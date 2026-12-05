'use client';

import type { Ref } from 'react';
import { useId } from 'react';
import { AppLink } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

export interface ImportOutcome {
  imported: number;
  duplicates: number;
  errors: number;
}

/** The result (mockup «Importazione completata»): the count, the line of the phone, and two links. */
export function ResultStep({
  env,
  outcome,
  headingRef,
}: {
  env: ImportEnv;
  outcome: ImportOutcome;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { t, count } = env;
  const titleId = useId();
  return (
    <section className={styles.result} aria-labelledby={titleId}>
      <span className={styles.resultIcon} aria-hidden="true">
        <Icon name="check" size={24} />
      </span>
      <h2 className={styles.resultTitle} id={titleId} ref={headingRef} tabIndex={-1}>
        {t('csvImport.resultTitle')}
      </h2>
      <p className={styles.resultBody}>{count('csvImport.resultBody', outcome.imported)}</p>
      <p className={styles.note}>
        {t('csvImport.done', {
          imported: outcome.imported,
          skipped: outcome.duplicates,
          errors: outcome.errors,
        })}
      </p>
      <div className={styles.resultActions}>
        <AppLink className={styles.primaryLink} href="/transactions">
          {t('csvImport.seeTransactions')}
        </AppLink>
        <AppLink className={styles.secondaryLink} href="/profile/data">
          {t('common.close')}
        </AppLink>
      </div>
    </section>
  );
}
