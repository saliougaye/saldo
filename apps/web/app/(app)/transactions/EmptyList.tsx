'use client';

import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import styles from './transactions.module.css';
import { useTransactions } from './transactionsContext';

/** Where the web says where a CSV import lives (Profilo → Dati): the web has no import of its own. */
const IMPORT_HREF = '/profile/data';

/**
 * The period has no row at all (mockup `emptyBlock`, W11): what the list is for, the button that opens the
 * composer (the add sheet on the phone), and the way to an import.
 */
export function EmptyList() {
  const { t, openAdd } = useTransactions();
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon} aria-hidden="true">
        <Icon name="list" size={22} />
      </span>
      <h2>{t('transactions.empty')}</h2>
      <p>{t('transactions.emptyBody')}</p>
      <button type="button" className={`${styles.button} ${styles.buttonInk}`} onClick={openAdd}>
        <Icon name="plus" size={15} />
        {t('transactions.quickAddTitle')}
      </button>
      <p className={styles.emptyFoot}>
        {t('transactions.importCsvPrompt')}{' '}
        <AppLink href={IMPORT_HREF}>{t('transactions.importCsv')}</AppLink>
      </p>
    </div>
  );
}
