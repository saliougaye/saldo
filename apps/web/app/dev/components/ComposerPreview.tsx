// apps/web/app/dev/components/ComposerPreview.tsx
'use client';

import { type PayeeSuggestion, payeeSuggestions, type TransactionFormValues } from '@saldo/core';
import { useState } from 'react';
import { AddSheet } from '../../../src/ui/composer/AddSheet';
import { Composer } from '../../../src/ui/composer/Composer';
import type { ComposerProps } from '../../../src/ui/composer/types';

/* Sample data only: a development tool, so its strings are not in i18n. */
const SEG = (index: number) => `var(--color-segments-${index})`;
const HISTORY = [
  {
    kind: 'expense',
    date: '2026-11-18',
    description: 'Mercato rionale',
    accountId: 'cash',
    categoryId: 'spesa',
  },
  {
    kind: 'expense',
    date: '2026-11-17',
    description: 'Bar Centrale',
    accountId: 'cash',
    categoryId: 'ristoranti',
  },
  {
    kind: 'expense',
    date: '2026-11-16',
    description: 'Esselunga',
    accountId: 'card',
    categoryId: 'spesa',
  },
] as const;
const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];

export function ComposerPreview() {
  const [last, setLast] = useState<string>('');
  const props: ComposerProps = {
    today: '2026-11-19',
    def: { kind: 'cycle', startDay: 27 },
    currency: 'EUR',
    minorDigits: 2,
    locale: 'it',
    accounts: [
      {
        id: 'main',
        name: 'Conto principale',
        icon: 'landmark',
        colour: SEG(0),
        balanceLabel: '4620,15 €',
      },
      { id: 'card', name: 'Carta', icon: 'card', colour: SEG(1), balanceLabel: '−791,69 €' },
      { id: 'cash', name: 'Contanti', icon: 'wallet', colour: SEG(2), balanceLabel: '85,00 €' },
    ],
    categories: [
      { id: 'spesa', name: 'Spesa', icon: 'cart', colour: SEG(0) },
      { id: 'ristoranti', name: 'Ristoranti', icon: 'utensils', colour: SEG(1) },
      { id: 'trasporti', name: 'Trasporti', icon: 'car', colour: SEG(2) },
      { id: 'casa', name: 'Casa', icon: 'house', colour: SEG(3) },
      { id: 'shopping', name: 'Shopping', icon: 'bag', colour: SEG(4) },
    ],
    tags: [
      { id: 't1', name: 'vacanza' },
      { id: 't2', name: 'lavoro' },
    ],
    defaultAccountId: 'card',
    suggest: (query) => payeeSuggestions(HISTORY, query),
    recent: HISTORY.slice(0, 2).map(
      (tx): PayeeSuggestion => ({ ...tx, count: 1, lastDate: tx.date }),
    ),
    onCreateTag: async (name) => `new-${name}`,
    onSubmit: async (values: TransactionFormValues, note: string) => {
      setLast(JSON.stringify({ ...values, note }));
      return true;
    },
    strings: {
      bar: 'Aggiungi una spesa…',
      amount: 'Importo',
      expense: 'Uscita',
      income: 'Entrata',
      switchToIncome: 'Rendi entrata',
      switchToExpense: 'Rendi uscita',
      where: 'Dove — es. Esselunga',
      whereShort: 'Dove',
      category: 'Categoria',
      account: 'Conto',
      tag: 'Tag',
      note: 'Nota',
      notePlaceholder: 'Aggiungi una nota',
      add: 'Aggiungi',
      cancel: 'Annulla',
      today: 'Oggi',
      yesterday: 'Ieri',
      previousMonth: 'Mese precedente',
      nextMonth: 'Mese successivo',
      periodLine: (date) =>
        date >= '2026-10-27' ? 'Periodo in corso, 27 ott – 26 nov.' : 'Va nel periodo precedente.',
      newTagPlaceholder: 'Nuovo tag',
      createTag: (name) => `Crea «${name}»`,
      missing: {
        amount: 'Inserisci un importo.',
        account: 'Scegli il conto.',
        category: 'Scegli la categoria.',
      },
      shortDate: (date) =>
        `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]?.slice(0, 3) ?? ''}`,
      monthTitle: (year, month) => `${MONTHS[month - 1] ?? ''} ${year}`,
      weekdays: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
    },
  };
  return (
    <section>
      <Composer {...props} />
      <AddSheet {...props} />
      <pre style={{ whiteSpace: 'pre-wrap' }}>{last}</pre>
    </section>
  );
}
