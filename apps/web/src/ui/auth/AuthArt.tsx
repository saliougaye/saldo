import type { Translate } from '@saldo/i18n/translate';
import { BrandMark } from '../BrandMark';
import { Icon } from '../Icon';
import kit from './authUi.module.css';

/**
 * The right column of sign in, recover, register and setup (mockup `.xart`): what Saldo offers. The mark is the
 * app icon, as in the bar (B16). A server page passes its `t`; a client island passes `makeTranslator(authMessages)`.
 */
export function AuthArt({ t }: { t: Translate }) {
  return (
    <div className={kit.art}>
      <span className={kit.artMark}>
        <BrandMark size={26} />
      </span>
      <p className={kit.artName}>Saldo</p>
      <p className={kit.artBody}>{t('web.auth.artBody')}</p>
      <ul className={kit.artList}>
        <li>
          <Icon name="key" size={15} />
          {t('web.auth.artPasskey')}
        </li>
        <li>
          <Icon name="phone" size={15} />
          {t('web.auth.artSync')}
        </li>
        <li>
          <Icon name="shield" size={15} />
          {t('web.auth.artOwnServer')}
        </li>
      </ul>
    </div>
  );
}
