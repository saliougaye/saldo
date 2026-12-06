import type { CurrencyCode, FirstRunSummary, LocalDate } from '@saldo/core';
import { type AppLocale, formatPeriodRange } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { accountTypeColorIndex, accountTypeIcons, type IconName } from '@saldo/ui';
import { AmountText } from '../../src/ui/AmountText';
import { IconBox } from '../../src/ui/IconBox';
import { ProgressBar } from '../../src/ui/ProgressBar';
import own from './firstRun.module.css';

/**
 * The live Home preview of the first run (redesign 3.7, E6, A5; mockup `preview()`). The figure is the faint 0 that
 * Home shows on a period with no row; the account row and the category icons follow the answers. On the import path
 * the accounts and the categories come from the file, so only the period part shows (C8).
 */
export function FirstRunPreview({
  t,
  locale,
  currency,
  today,
  summary,
  withAccount,
}: {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  today: LocalDate;
  summary: FirstRunSummary;
  withAccount: boolean;
}) {
  return (
    <section className={own.preview} aria-label={t('onboarding.previewTitle')}>
      <p className={own.previewEyebrow}>{t('onboarding.previewTitle')}</p>
      <div className={own.previewCard}>
        <p className={own.previewRange}>
          <span>{formatPeriodRange(summary.range, locale, today)}</span>
          <span>{t('home.dayOf', { elapsed: summary.elapsed, length: summary.length })}</span>
        </p>
        <p className={own.previewLabel}>{t('home.remaining')}</p>
        <span className={own.previewFigure}>
          <AmountText minor={0} currency={currency} locale={locale} size="heroCard" muted />
        </span>
        <ProgressBar ratio={0} />
        <p className={own.previewNote}>{t('home.noMovementNote')}</p>
        {withAccount ? (
          <div className={own.previewDetail}>
            <div className={own.previewAccount}>
              <IconBox
                name={accountTypeIcons[summary.account.type]}
                colorIndex={accountTypeColorIndex[summary.account.type]}
              />
              <span className={own.previewAccountName}>{summary.account.name}</span>
              <AmountText
                minor={summary.account.balance}
                currency={currency}
                locale={locale}
                size="body"
              />
            </div>
            {/* The icons repeat the categories step: a picture, not a list to read. */}
            <ul className={own.previewIcons} aria-hidden="true">
              {summary.categories.map((category) => (
                <li key={category.key}>
                  <IconBox name={category.icon as IconName} colorIndex={category.colorIndex} />
                </li>
              ))}
              {summary.moreCategories > 0 ? (
                <li className={own.previewMore}>
                  {t('onboarding.previewMore', { count: summary.moreCategories })}
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </div>
      <p className={own.previewHint}>{t('onboarding.previewHint')}</p>
    </section>
  );
}
