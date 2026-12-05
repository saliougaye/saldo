'use client';

import type { CardBoxView } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/**
 * The credit card box of a detail (mockup `.dcc`): what the open cycle has accrued, the next charge and the
 * statement it takes, «Saldato» once it is paid, and «Salda carta» into the new-transaction form. The note of the
 * card's days under it.
 */
export function CreditBox({ card }: { card: CardBoxView }) {
  const { t, currency, locale } = useAccounts();
  return (
    <>
      <div className={styles.creditBox}>
        {card.accrued === null ? null : (
          <div className={styles.creditCell}>
            <span className={styles.label}>{t('accounts.accruedInCycle')}</span>
            <b>
              <AmountText minor={card.accrued} currency={currency} locale={locale} />
            </b>
            {card.accruedSince === null ? null : (
              <span className={styles.small}>
                {t('accounts.since', { date: card.accruedSince })}
              </span>
            )}
          </div>
        )}
        {card.nextCharge === null ? null : (
          <div className={styles.creditCell}>
            <span className={styles.label}>{t('accounts.nextCharge')}</span>
            <b>{card.due === null ? card.nextCharge : card.due.date}</b>
            <span className={styles.small}>
              {[
                card.paymentAccount === null
                  ? null
                  : t('accounts.chargeFrom', { account: card.paymentAccount }),
                card.due === null ? null : t('accounts.statementShort'),
              ]
                .filter((part) => part !== null)
                .join(' · ')}
            </span>
            {card.due === null ? null : (
              <span className={styles.creditDue}>
                <AmountText minor={card.due.amount} currency={currency} locale={locale} />
              </span>
            )}
            {card.paid ? (
              <span className={styles.paid}>
                <Icon name="check" size={14} />
                {t('accounts.paidShort')}
              </span>
            ) : null}
          </div>
        )}
        {card.settleHref === null ? null : (
          <Link className={styles.ghostButton} href={card.settleHref}>
            {t('accounts.settleCard')}
          </Link>
        )}
      </div>
      {card.note === null ? null : <p className={styles.creditNote}>{card.note}</p>}
    </>
  );
}
