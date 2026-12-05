'use client';

import type { AccountType } from '@saldo/core';
import { accountTypeIcons } from '@saldo/ui';
import { useId } from 'react';
import { PickTileBody, pickTileClassName } from '../../../src/ui/PickTile';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** W11: the colour of each type's tile in «Che conto vuoi aggiungere?», as the design draws it. */
const TYPE_TILE_COLORS: Record<AccountType, number> = {
  checking: 5,
  debit_card: 17,
  credit_card: 10,
  cash: 13,
  savings: 15,
  investment: 4,
  pocket: 14,
};

/**
 * «Che conto vuoi aggiungere?» (mockup `firstAccount`): a tile for each type opens «Nuovo conto» with it. The
 * tiles are links to `?new&type=`, so a modified click opens the form in a new tab.
 */
export function FirstAccount({ types, columns }: { types: AccountType[]; columns: 1 | 3 }) {
  const { t, url, focus } = useAccounts();
  const headingId = useId();
  return (
    <section className={styles.first} aria-labelledby={headingId}>
      <h2 className={styles.firstTitle} id={headingId}>
        {t('accounts.whichType')}
      </h2>
      <p className={styles.lead}>{t('accounts.whichTypeBody')}</p>
      <div className={columns === 3 ? styles.tilesThree : styles.tilesOne}>
        {types.map((type) => (
          <a
            key={type}
            className={pickTileClassName}
            href={`/accounts?new&type=${type}`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
              event.preventDefault();
              focus.requestDetail();
              url.select({ kind: 'new', type });
            }}
          >
            <PickTileBody
              icon={accountTypeIcons[type]}
              colorIndex={TYPE_TILE_COLORS[type]}
              title={t(`accountTypes.${type}`)}
              hint={t(`accounts.typeHint.${type}`)}
            />
          </a>
        ))}
      </div>
    </section>
  );
}
