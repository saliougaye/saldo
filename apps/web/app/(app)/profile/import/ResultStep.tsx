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

/**
 * The result (mockup `.ires`): the ✓ disc, «Importate 407», what was skipped and where the rows are, then
 * «Vedi le transazioni ›». Left-aligned, in the card of the form.
 */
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
        <Icon name="check" size={22} />
      </span>
      <h2 className={styles.resultTitle} id={titleId} ref={headingRef} tabIndex={-1}>
        {count('csvImport.resultCount', outcome.imported)}
      </h2>
      <p className={styles.resultBody}>
        {t('csvImport.resultSkipped', { skipped: outcome.duplicates, errors: outcome.errors })}
      </p>
      <div className={styles.resultActions}>
        <AppLink className={styles.primaryLink} href="/transactions">
          {t('csvImport.seeTransactions')}
          <Icon name="chevR" size={14} />
        </AppLink>
        <AppLink className={styles.secondaryLink} href="/profile/data">
          {t('common.close')}
        </AppLink>
      </div>
    </section>
  );
}
