// apps/mobile/src/components/form/RichLine.tsx
import type { RichMessage } from '@saldo/i18n';
import { Trans, useTranslation } from 'react-i18next';
import { Text } from '../../theme/Text';

const BOLD = { b: <Text weight="semibold" color="text" /> };

/**
 * A sentence of `@saldo/i18n` (`goalDraftMessage`, `accountDraftMessage`, `budgetDraftMessages`) with its `<b>`.
 * It renders inline: put it inside a `Text`, as `LiveSummary` does.
 */
export function RichLine({ message }: { message: RichMessage }) {
  const { t } = useTranslation();
  return (
    <Trans
      t={t}
      i18nKey={message.key}
      values={message.vars}
      count={message.count}
      components={BOLD}
    />
  );
}
