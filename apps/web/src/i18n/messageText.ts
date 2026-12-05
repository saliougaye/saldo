import type { AppLocale } from '@saldo/i18n/format';
import type { accountDraftMessage } from '@saldo/i18n/formText';
import { plural, type Translate } from '@saldo/i18n/translate';

/** A sentence of `@saldo/i18n/formText`: a key, its variables, and a count for a plural. */
export type RichMessage = ReturnType<typeof accountDraftMessage>;

/** A `RichMessage` as the string that `<Rich>` draws: `richText` of `@saldo/i18n`, which a client cannot import. */
export function messageText(message: RichMessage, t: Translate, locale: AppLocale): string {
  return message.count === undefined
    ? t(message.key, message.vars)
    : plural(t, locale, message.key, message.count, message.vars);
}
