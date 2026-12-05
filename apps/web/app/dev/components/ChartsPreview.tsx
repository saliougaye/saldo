// apps/web/app/dev/components/ChartsPreview.tsx
'use client';

import { addDays, type LocalDate, parseLocalDate } from '@saldo/core';
import { formatMoney } from '@saldo/i18n/format';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { DailyBarsChart, type DailyBarsDay } from '../../../src/ui/charts/DailyBarsChart';
import { DeltaBars } from '../../../src/ui/charts/DeltaBars';
import { DonutChart } from '../../../src/ui/charts/DonutChart';
import { HeatCalendar } from '../../../src/ui/charts/HeatCalendar';
import { PeriodsChart, type PeriodsChartPeriod } from '../../../src/ui/charts/PeriodsChart';
import { SankeyChart } from '../../../src/ui/charts/SankeyChart';
import { TagBars } from '../../../src/ui/charts/TagBars';

/* Sample text and the numbers of `statistiche.html` only: this page is a development tool, not a screen. */
const format = (minor: number) => formatMoney(minor, 'EUR', 'it');
const signed = (minor: number) => formatMoney(minor, 'EUR', 'it', 'always');
const eur = (euros: number) => euros * 100;
const category = (index: number) => `var(--category-${index})`;
const OTHER = 'var(--color-segment-other)';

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

const PERIODS: PeriodsChartPeriod[] = [
  { key: '05', label: 'mag', current: false, value: eur(1700), tick: eur(2310), forecast: null },
  { key: '06', label: 'giu', current: false, value: eur(1650), tick: eur(2310), forecast: null },
  { key: '07', label: 'lug', current: false, value: eur(1500), tick: eur(2310), forecast: null },
  { key: '08', label: 'ago', current: false, value: eur(1580), tick: eur(2310), forecast: null },
  { key: '09', label: 'set', current: false, value: eur(1530), tick: eur(2310), forecast: null },
  { key: '10', label: 'ott', current: false, value: eur(1640), tick: eur(2310), forecast: null },
  {
    key: '11',
    label: 'nov',
    current: true,
    value: eur(1567),
    tick: eur(2310),
    forecast: { value: eur(2058), low: eur(1900), high: eur(2300) },
  },
  ...['dic', 'gen', 'feb'].map(
    (label): PeriodsChartPeriod => ({
      key: label,
      label,
      current: false,
      value: null,
      tick: null,
      forecast: { value: eur(1600), low: eur(1450), high: eur(1750) },
    }),
  ),
];

const SERIES = [
  { key: 'home', label: 'Casa', colour: category(1) },
  { key: 'groceries', label: 'Spesa', colour: category(0) },
  { key: 'shopping', label: 'Shopping', colour: category(7) },
  { key: 'transport', label: 'Trasporti', colour: category(2) },
  { key: 'restaurants', label: 'Ristoranti', colour: category(4) },
  { key: 'other', label: 'Altre', colour: OTHER },
];

const START: LocalDate = '2026-10-27';
const END: LocalDate = '2026-11-26';
const TODAY: LocalDate = '2026-11-19';

/** A fixed pseudo-random amount, so the preview is the same on every load. */
function sample(index: number, salt: number): number {
  return ((index * 37 + salt * 91) % 17) / 17;
}

function buildDays(): DailyBarsDay[] {
  const days: DailyBarsDay[] = [];
  for (let index = 0; index < 31; index += 1) {
    const date = addDays(START, index);
    const { day, month } = parseLocalDate(date);
    const future = date > TODAY;
    const segments =
      index === 0
        ? [
            { key: 'home', value: eur(650) },
            { key: 'transport', value: eur(39) },
          ]
        : [
            { key: 'groceries', value: Math.round(sample(index, 1) * eur(45)) },
            {
              key: 'shopping',
              value: index % 5 === 0 ? Math.round(sample(index, 2) * eur(60)) : 0,
            },
            {
              key: 'transport',
              value: index % 4 === 0 ? Math.round(sample(index, 3) * eur(30)) : 0,
            },
            {
              key: 'restaurants',
              value: index % 3 === 0 ? Math.round(sample(index, 4) * eur(25)) : 0,
            },
            { key: 'other', value: index % 6 === 0 ? Math.round(sample(index, 5) * eur(15)) : 0 },
          ];
    days.push({
      key: date,
      label:
        date === TODAY
          ? 'oggi'
          : index === 0
            ? '27 ott'
            : date === '2026-11-01'
              ? '1 nov'
              : index % 4 === 0 && day !== 31 && Math.abs(index - 23) > 1
                ? String(day)
                : '',
      title: `${day} ${MONTHS[month - 1] ?? ''}`,
      today: date === TODAY,
      future,
      segments: future ? [] : segments,
    });
  }
  return days;
}

const DAYS = buildDays();

const DONUT = [
  { key: 'home', label: 'Casa', value: eur(650), colour: category(1) },
  { key: 'groceries', label: 'Spesa', value: eur(309), colour: category(0), note: '+7 €' },
  { key: 'shopping', label: 'Shopping', value: eur(230), colour: category(7), note: '+149 €' },
  { key: 'transport', label: 'Trasporti', value: eur(166), colour: category(2) },
  { key: 'restaurants', label: 'Ristoranti', value: eur(143), colour: category(4) },
  { key: 'utilities', label: 'Utenze', value: eur(28), colour: category(3) },
  { key: 'other', label: 'Altre', value: eur(41), colour: OTHER },
];

const DELTAS = [
  {
    key: 'shopping',
    label: 'Shopping',
    colour: category(7),
    delta: eur(149),
    usual: eur(81),
    actual: eur(230),
  },
  {
    key: 'restaurants',
    label: 'Ristoranti',
    colour: category(4),
    delta: eur(47),
    usual: eur(96),
    actual: eur(143),
  },
  {
    key: 'leisure',
    label: 'Tempo libero',
    colour: category(8),
    delta: -eur(26),
    usual: eur(44),
    actual: eur(18),
  },
  {
    key: 'health',
    label: 'Salute',
    colour: category(5),
    delta: eur(8),
    usual: eur(30),
    actual: eur(38),
  },
  {
    key: 'groceries',
    label: 'Spesa',
    colour: category(0),
    delta: eur(7),
    usual: eur(302),
    actual: eur(309),
  },
  {
    key: 'transport',
    label: 'Trasporti',
    colour: category(2),
    delta: eur(2),
    usual: eur(164),
    actual: eur(166),
  },
  { key: 'gifts', label: 'Regali', colour: category(9), delta: null, usual: null, actual: eur(35) },
];

function Section({
  title,
  children,
  narrow,
}: {
  title: string;
  children: ReactNode;
  narrow?: boolean;
}) {
  const style: CSSProperties = {
    background: 'var(--color-card)',
    borderRadius: 'var(--radius-card)',
    padding: 16,
    minWidth: 0,
    maxWidth: narrow ? 390 : undefined,
  };
  return (
    <section style={style}>
      <h3 style={{ fontWeight: 600, marginBottom: 12 }}>{title}</h3>
      {children}
    </section>
  );
}

export function ChartsPreview() {
  const [day, setDay] = useState<string | null>('2026-11-12');
  const [donut, setDonut] = useState<string | null>(null);
  const [delta, setDelta] = useState<string | null>(null);
  const [period, setPeriod] = useState<string>('11');
  const [series, setSeries] = useState<string | null>(null);
  const toggle = (current: string | null, key: string) => (current === key ? null : key);

  const totals: Record<LocalDate, number> = {};
  const topCategory: Record<LocalDate, string> = {};
  for (const entry of DAYS) {
    totals[entry.key] = entry.segments.reduce((sum, s) => sum + s.value, 0);
    const top = [...entry.segments].sort((a, b) => b.value - a.value)[0];
    const colour = SERIES.find((s) => s.key === top?.key)?.colour;
    if (colour !== undefined) topCategory[entry.key] = colour;
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Section title="Periodi">
        <PeriodsChart
          periods={PERIODS}
          usual={eur(1617)}
          format={format}
          strings={{
            title: 'Periodi',
            spent: 'Uscite',
            income: 'Entrate',
            usual: 'Il solito',
            forecast: 'Stima',
            forecastLabel: (formatted) => `${formatted} a fine`,
            range: 'Tra',
          }}
        />
      </Section>
      <Section title="Periodi — colonne cliccabili, stima tratteggiata">
        <PeriodsChart
          periods={PERIODS.map((entry) =>
            entry.current
              ? { ...entry, forecast: null, outline: eur(2058), title: '27 ott – 26 nov' }
              : entry,
          )}
          usual={eur(1617)}
          format={format}
          selectedKey={period}
          onSelect={setPeriod}
          strings={{
            title: 'Periodi',
            spent: 'Uscite',
            income: 'Entrate',
            usual: 'Il solito 1617 €',
            forecast: 'Previsione',
            forecastLabel: (formatted) => `≈ ${formatted}`,
            range: 'Tra',
          }}
        />
      </Section>
      <Section title="Periodi — Restano">
        <PeriodsChart
          periods={PERIODS.map((entry) => {
            const left = (entry.tick ?? 0) - (entry.value ?? entry.forecast?.value ?? 0);
            return entry.value === null
              ? {
                  ...entry,
                  value: null,
                  tick: null,
                  forecast: { value: left, low: left, high: left },
                }
              : entry.current
                ? { ...entry, value: eur(252), tick: null, forecast: null, outline: eur(743) }
                : { ...entry, value: left, tick: null, forecast: null };
          })}
          usual={null}
          format={signed}
          mode="left"
          selectedKey={period}
          onSelect={setPeriod}
          strings={{
            title: 'Periodi',
            spent: 'Uscite',
            income: 'Entrate',
            usual: 'Il solito',
            forecast: 'Previsione',
            forecastLabel: (formatted) => `≈ ${formatted}`,
            range: 'Tra',
            left: 'restano',
            short: 'mancano',
            estimate: 'stima',
          }}
        />
      </Section>
      <Section title="Periodi — una categoria">
        <PeriodsChart
          periods={PERIODS.map((entry) => ({
            ...entry,
            tick: null,
            value: entry.value === null ? null : Math.round(entry.value / 5),
            forecast:
              entry.forecast === null || entry.current
                ? null
                : { value: eur(310), low: eur(310), high: eur(310) },
          }))}
          usual={eur(302)}
          format={format}
          colour={category(0)}
          selectedKey={period}
          onSelect={setPeriod}
          strings={{
            title: 'Spesa per periodo',
            spent: 'Uscite',
            income: 'Entrate',
            usual: 'Il solito 302 €',
            forecast: 'Previsione',
            forecastLabel: (formatted) => `≈ ${formatted}`,
            range: 'Tra',
            series: 'Spesa',
          }}
        />
      </Section>
      <Section title="Giorno per giorno">
        <DailyBarsChart
          days={DAYS}
          series={SERIES.map((entry) =>
            entry.key === 'other' ? { ...entry, toggles: false } : entry,
          )}
          format={format}
          selectedDay={day}
          onSelectDay={(key) => setDay(toggle(day, key))}
          onToggleSeries={(key) => setSeries(toggle(series, key))}
          pressedSeries={series}
          strings={{
            title: 'Giorno per giorno',
            total: 'Totale',
            hint: 'Clicca un giorno per vedere le spese',
          }}
        />
      </Section>
      <Section title="Giorno per giorno (calendario)" narrow>
        <HeatCalendar
          start={START}
          end={END}
          today={TODAY}
          totals={totals}
          topCategory={topCategory}
          format={format}
          selectedDay={day}
          onSelectDay={setDay}
          strings={{
            title: 'Giorno per giorno',
            less: 'meno',
            more: 'più',
            weekdays: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
            hint: 'Tocca un giorno per vedere le spese',
            dayLabel: (date) =>
              `${parseLocalDate(date).day} ${MONTHS[parseLocalDate(date).month - 1] ?? ''}`,
            monthShort: (date) => (MONTHS[parseLocalDate(date).month - 1] ?? '').slice(0, 3),
          }}
        />
      </Section>
      <Section title="Dove vanno i soldi">
        <SankeyChart
          income={{ label: 'Entrate', value: eur(2310) }}
          middle={[
            { key: 'fixed', label: 'Fisse', value: eur(728) },
            { key: 'variable', label: 'Variabili', value: eur(839) },
            { key: 'left', label: 'Restano', value: eur(743) },
          ]}
          categories={[
            { key: 'home', label: 'Casa', value: eur(650), colour: category(1), from: 'fixed' },
            {
              key: 'transport',
              label: 'Trasporti',
              value: eur(78),
              colour: category(2),
              from: 'fixed',
            },
            {
              key: 'groceries',
              label: 'Spesa',
              value: eur(309),
              colour: category(0),
              from: 'variable',
            },
            {
              key: 'shopping',
              label: 'Shopping',
              value: eur(230),
              colour: category(7),
              from: 'variable',
            },
            {
              key: 'restaurants',
              label: 'Ristoranti',
              value: eur(143),
              colour: category(4),
              from: 'variable',
            },
            {
              key: 'leisure',
              label: 'Tempo libero',
              value: eur(18),
              colour: category(8),
              from: 'variable',
            },
            { key: 'other', label: 'Altre (4)', value: eur(139), colour: OTHER, from: 'variable' },
          ]}
          format={format}
          strings={{
            title: 'Dove vanno i soldi',
            share: '46% fisse',
            from: 'Da',
            to: 'A',
            amount: 'Importo',
          }}
        />
      </Section>
      <Section title="Dove vanno i soldi — fisse e variabili, risparmi, filtro">
        <SankeyChart
          income={{
            label: 'Entrate + risparmi',
            value: eur(1400),
            savings: { label: 'Dai risparmi', value: eur(167) },
          }}
          middle={[
            { key: 'fixed', label: 'Fisse', value: eur(728) },
            { key: 'variable', label: 'Variabili', value: eur(839) },
          ]}
          categories={[
            {
              key: 'home',
              label: 'Casa',
              value: eur(650),
              colour: category(1),
              fixed: eur(650),
              variable: 0,
            },
            {
              key: 'transport',
              label: 'Trasporti',
              value: eur(166),
              colour: category(2),
              fixed: eur(78),
              variable: eur(88),
            },
            {
              key: 'groceries',
              label: 'Spesa',
              value: eur(309),
              colour: category(0),
              fixed: 0,
              variable: eur(309),
            },
            {
              key: 'shopping',
              label: 'Shopping',
              value: eur(230),
              colour: category(7),
              fixed: 0,
              variable: eur(230),
            },
            {
              key: 'other',
              label: 'Altre (4)',
              value: eur(212),
              colour: OTHER,
              fixed: 0,
              variable: eur(212),
              selectable: false,
              note: 'Ristoranti, Salute, Regali, Utenze',
            },
          ]}
          format={format}
          selected={donut}
          onSelect={(key) => setDonut(toggle(donut, key))}
          height={320}
          strings={{
            title: 'Dove vanno i soldi',
            from: 'Da',
            to: 'A',
            amount: 'Importo',
            ofTotal: 'Sul totale',
            includes: 'Comprende',
          }}
        />
      </Section>
      <Section title="Dove sono andati — 128 px, 6 righe" narrow>
        <DonutChart
          items={DONUT.map((item) =>
            item.key === 'other' ? { ...item, selectable: false } : item,
          )}
          total={eur(1567)}
          format={format}
          selected={donut}
          onSelect={(key) => setDonut(toggle(donut, key))}
          size={128}
          listLimit={6}
          strings={{ title: 'Dove sono andati', centre: 'uscite' }}
        />
      </Section>
      <Section title="Dove sono andati" narrow>
        <DonutChart
          items={DONUT}
          total={eur(1567)}
          format={format}
          selected={donut}
          onSelect={(key) => setDonut(donut === key ? null : key)}
          strings={{ title: 'Dove sono andati', centre: 'uscite' }}
        />
      </Section>
      <Section title="Rispetto al solito" narrow>
        <DeltaBars
          rows={DELTAS}
          format={signed}
          noise={eur(5)}
          total={eur(190)}
          more="e altre 2 categorie"
          selected={delta}
          onSelect={(key) => setDelta(delta === key ? null : key)}
          strings={{
            title: 'Rispetto al solito',
            total: (formatted) => `In tutto ${formatted}`,
            isNew: 'nuova',
            same: '=',
            soFar: 'finora',
            usualSoFar: 'di solito a oggi',
            gap: 'scarto',
          }}
        />
      </Section>
      <Section title="Per tag" narrow>
        <TagBars
          rows={[
            { key: 'car', label: '#auto', count: '3 voci', value: eur(127), href: '/transactions' },
            { key: 'friends', label: '#amici', count: '2 voci', value: eur(83) },
            { key: 'work', label: '#lavoro', count: '1 voce', value: eur(39) },
          ]}
          format={format}
          foot="26 voci senza tag · 1318 €"
        />
      </Section>
    </div>
  );
}
