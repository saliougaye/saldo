import { COMMON_CURRENCY_CODES, CURRENCY_CODES, type CurrencyCode } from '@saldo/core';
import { catalogs, currencyName } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { onboardingMessages } from '../../src/i18n/onboardingMessages';
import { userI18n } from '../../src/i18n/server';
import { requireWebUser } from '../../src/server/auth/currentUser';
import { env } from '../../src/server/env';
import { pageInstanceInfo } from '../../src/server/page/instanceSettings';
import { loadUserData } from '../../src/server/userData/load';
import { todayFor } from '../../src/server/userData/today';
import { FirstRunFlow } from './FirstRunFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.3, redesign 3.7c: a web-first account's first screen. Every page under `(app)` sends an account with no
 * settings here (`readFrame`), and this one sends an onboarded account home — a phone may have finished it
 * meanwhile. The island has no query (C10): the page gives it plain data and its string group.
 */
export default async function OnboardingPage() {
  const user = await requireWebUser();
  const data = await loadUserData(user.id);
  if (data.settings !== null) redirect('/home');
  const { t, locale } = await userI18n(user.id);
  const instance = await pageInstanceInfo();
  // No settings, so no zone of theirs yet: the instance's, for the preview and the timeline only.
  const { today } = todayFor(null, env().defaultTimeZone, new Date());

  const common: readonly CurrencyCode[] = COMMON_CURRENCY_CODES;
  const currencies = [
    ...common.map((code) => ({ code, group: t('currencyPicker.common') })),
    ...CURRENCY_CODES.filter((code) => !common.includes(code)).map((code) => ({
      code,
      group: t('currencyPicker.all'),
    })),
  ].map(({ code, group }) => ({ value: code, label: currencyName(code, locale), group }));

  return (
    <FirstRunFlow
      instance={instance}
      locale={locale}
      today={today}
      currencies={currencies}
      messages={onboardingMessages(catalogs[locale])}
    />
  );
}
