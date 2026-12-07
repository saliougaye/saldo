'use client';

import { useFrame } from '../../../src/client/frame';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { AccountsView } from './AccountsView';

/**
 * Accounts' frame, drawn in the browser (spec 2026-12-07). The view reads the open card from the URL
 * (`useAccountsUrl`) and each card reads its own query.
 */
export function AccountsRoute({ messages }: { messages: AccountMessages }) {
  const { today, currency, locale, minorDigits } = useFrame();
  return (
    <BrowserSections>
      <AccountsView
        today={today}
        currency={currency}
        locale={locale}
        minorDigits={minorDigits}
        messages={messages}
      />
    </BrowserSections>
  );
}
