'use client';

import { formatMonthLong, formatPeriodTick } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { DetailSection } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { BalanceLine } from '../../../src/ui/charts/BalanceLine';
import { EmptyState } from '../../../src/ui/EmptyState';
import { FigureAmount, FigureCard } from '../../../src/ui/FigureCard';
import { Icon } from '../../../src/ui/Icon';
import { IconBox, paletteIndex } from '../../../src/ui/IconBox';
import { ArchiveAccount } from './ArchiveAccount';
import { ArchivedAccountDetail } from './ArchivedAccountDetail';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';
import { CreditBox } from './CreditBox';
import { GoalsSplit } from './GoalsSplit';
import { RecentRows } from './RecentRows';

/**
 * The detail of an account (mockup `detailOf`, desktop): the head, what it holds or owes, the goals split, the
 * flows of the period, the card box, the 8-month line, the shortcuts into Transactions, the last rows and the
 * archive. An archived account opens its read-only detail.
 */
export function AccountDetail({ id }: { id: string }) {
  const { t } = useAccounts();
  const trpc = useTRPC();
  const { data: detail } = useSuspenseQuery(trpc.accounts.detail.queryOptions({ id }));
  if (detail === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  if (detail.archived) return <ArchivedAccountDetail detail={detail} />;
  return <LiveDetail detail={detail} />;
}

/** The head of every detail: the icon in its colour, the name and one line, then what the card adds. */
export function DetailHead({
  headingId,
  icon,
  colorIndex,
  title,
  subtitle,
  trailing,
}: {
  headingId: string;
  icon: string;
  colorIndex: number;
  title: string;
  subtitle: string;
  trailing?: ReactNode;
}) {
  const heading = useDetailHeading();
  return (
    <div className={styles.detailHead}>
      <IconBox name={icon as IconName} colorIndex={colorIndex} />
      <div className={styles.detailHeadText}>
        <h2 className={styles.detailTitle} id={headingId} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <span className={styles.detailSub}>{subtitle}</span>
      </div>
      {trailing}
    </div>
  );
}

function LiveDetail({ detail }: { detail: DetailSection }) {
  const { t, plural, currency, locale, url, sectionStrings, focus } = useAccounts();
  const headingId = useId();
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <DetailHead
        headingId={headingId}
        icon={detail.icon}
        colorIndex={detail.colorIndex}
        title={detail.name}
        subtitle={detail.subtitle}
        trailing={
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t('accounts.editAccount')}
            onClick={() => {
              focus.requestDetail();
              url.select({ kind: 'account', id: detail.id, view: 'edit' });
            }}
          >
            <Icon name="pencil" size={16} />
          </button>
        }
      />

      <div className={styles.hero}>
        <span className={styles.label}>
          {detail.hero.label === 'toRepay' ? t('accounts.toRepay') : t('accounts.balance')}
        </span>
        {/* A card's debt reads below zero, in the accent (mockup `.dcc`): «−791,69 €». */}
        <span className={detail.hero.label === 'toRepay' ? styles.over : undefined}>
          <AmountText
            minor={
              detail.hero.label === 'toRepay' ? -Math.abs(detail.hero.amount) : detail.hero.amount
            }
            currency={currency}
            locale={locale}
            size="large"
            faintCents
          />
        </span>
        {detail.goals.length === 0 ? null : (
          <GoalsSplit goals={detail.goals} free={detail.free} inGoals={detail.inGoals} />
        )}
      </div>

      <div className={styles.figures}>
        <FigureCard
          icon="arrowUR"
          tone="positive"
          label={t('home.income')}
          value={<FigureAmount minor={detail.flows.income} currency={currency} locale={locale} />}
          lines={[detail.flows.range]}
        />
        <FigureCard
          icon="arrowDL"
          label={t('home.expenses')}
          value={<FigureAmount minor={detail.flows.expenses} currency={currency} locale={locale} />}
          lines={[detail.flows.range]}
        />
      </div>

      {detail.card === null ? null : <CreditBox card={detail.card} />}

      <div className={styles.trend}>
        <span className={styles.label}>{t('accounts.monthsDelta')}</span>
        <AsyncSection
          skeleton={<span className={styles.sk} style={{ height: 130 }} />}
          strings={sectionStrings}
        >
          <Trend id={detail.id} colorIndex={detail.colorIndex} />
        </AsyncSection>
      </div>

      <div className={styles.actions}>
        <Link className={styles.ghostButton} href={detail.links.transfer}>
          <Icon name="swap" size={15} />
          {t('accounts.transfer')}
        </Link>
        <button
          type="button"
          className={styles.ghostButton}
          onClick={() => {
            focus.requestDetail();
            url.select({ kind: 'account', id: detail.id, view: 'tx' });
          }}
        >
          <Icon name="plus" size={15} />
          {t('transactions.newTransaction')}
        </button>
      </div>

      <RecentRows
        title={t('accounts.lastTransactions')}
        rows={detail.recent}
        empty={t('transactions.empty')}
      />

      <div className={styles.foot}>
        {detail.canArchive ? (
          <ArchiveAccount id={detail.id} name={detail.name} updatedAt={detail.updatedAt} />
        ) : (
          <span className={styles.muted}>
            {plural('accounts.closeGoalsFirst', detail.openGoals)}
          </span>
        )}
      </div>
    </section>
  );
}

/** «Ultimi 8 mesi»: the line in the account's colour, `over` below zero. */
function Trend({ id, colorIndex }: { id: string; colorIndex: number }) {
  const { t, plural, locale, money, major, minorDigits } = useAccounts();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.accounts.trend.queryOptions({ id }));
  if (data === null || data.points.length < 2) return null;
  const monthLabels = data.months.map((month) => formatPeriodTick(month, 'month', locale));
  return (
    <BalanceLine
      points={data.points}
      monthLabels={monthLabels}
      colour={data.negative ? 'var(--color-accent)' : `var(--category-${paletteIndex(colorIndex)})`}
      label={plural('accounts.trendLabel', data.points.length)}
      minorDigits={minorDigits}
      format={{
        axis: (minor) => major(minor, 'negative'),
        money: (minor) => money(minor),
        signed: (minor) => money(minor, 'always'),
      }}
      strings={{
        title: (index) => {
          const month = data.months[index];
          return month === undefined
            ? ''
            : t('accounts.monthEnd', { month: formatMonthLong(month, locale) });
        },
        balance: t('txForm.balance'),
        vsPrevious: t('accounts.vsPreviousMonth'),
        month: t('home.calendarMonth'),
      }}
    />
  );
}
