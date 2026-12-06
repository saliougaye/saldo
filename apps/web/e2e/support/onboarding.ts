import { expect, type Page } from '@playwright/test';
import type { Translate } from '@saldo/i18n';

/**
 * The default path through the first run (redesign 3.7c): «Da zero», the calendar month, a checking account with a
 * name and a balance, every category, «Inizia», then «Vai alla Home». Each step waits for its heading to take the
 * focus, so a fill never lands on the step before.
 */
export async function finishOnboarding(
  page: Page,
  t: Translate,
  account: { name: string; balance: string } = { name: 'Conto principale', balance: '1000' },
): Promise<void> {
  await page.getByRole('button', { name: t('onboarding.startFresh') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.accountTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountName')).fill(account.name);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.balanceTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountBalance')).fill(account.balance);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.categoriesTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.start') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();
}
