import type { CurrencyCode } from '@saldo/core';
import { formatMoneyWhole, formatPeriodRange } from '@saldo/i18n';
import { expect, test } from './fixtures';
import { monthOf, previousMonth, readLedger, summary } from './support/ledgerRows';
import { createMember } from './support/members';
import { appLocale, literal } from './support/txPage';

test.describe('Period picker', () => {
  test('the name of the period jumps to a closed month of another page, and the keys move it', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Selettore',
      email: 'period-picker@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const current = monthOf(ledger.today);
    // Two months back: in January and February this is on the page of the year before.
    const target = previousMonth(previousMonth(current));
    const label = formatPeriodRange(target, lang, ledger.today);
    const spent = formatMoneyWhole(
      summary(ledger, target).spent,
      ledger.currency as CurrencyCode,
      lang,
    );

    await page.goto('/home');
    const trigger = page.getByRole('button', { name: t('web.periodPicker.open') });
    await trigger.click();
    const picker = page.getByRole('dialog', { name: t('web.periodPicker.open') });
    await expect(picker).toBeVisible();
    await expect(picker.getByText(t('web.periodPicker.running'), { exact: true })).toBeVisible();
    if (target.start.slice(0, 4) !== ledger.today.slice(0, 4)) {
      await picker.getByRole('button', { name: t('web.periodPicker.previousYear') }).click();
    }
    const cell = picker.getByRole('link', { name: new RegExp(`^${literal(label).source}:`) });
    await expect(cell).toContainText(spent);
    await cell.click();

    await expect(page).toHaveURL(new RegExp(`[?&]p=${target.start}`));
    await expect(picker).toHaveCount(0);
    await expect(trigger).toContainText(label);

    // The keys: the period on screen has the focus, → is the month after it, Enter opens it.
    await trigger.click();
    await expect(
      picker.getByRole('link', { name: new RegExp(`^${literal(label).source}:`) }),
    ).toBeFocused();
    await page.keyboard.press('ArrowRight');
    const after = previousMonth(current);
    await expect(
      picker.getByRole('link', {
        name: new RegExp(`^${literal(formatPeriodRange(after, lang, ledger.today)).source}:`),
      }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // «Oggi» goes back to the current period.
    await trigger.click();
    await picker.getByRole('link', { name: t('web.periodPicker.today') }).click();
    await expect(page).not.toHaveURL(/[?&]p=/);
    await expect(trigger).toContainText(formatPeriodRange(current, lang, ledger.today));
    await member.context.close();
  });
});
