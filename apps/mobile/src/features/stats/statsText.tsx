import type { ReactNode } from 'react';
import { Text, type TextProps } from '../../theme/Text';

/** A character no translation holds: it marks where the amount goes in a translated sentence. */
const SLOT = '\u0000';

/**
 * A translated sentence with one amount drawn in its own colour («+190 € rispetto al solito a oggi»): the
 * sentence is translated with a marker in place of the amount, then split around it. The catalog keeps the
 * whole sentence, so each language puts the amount where its grammar wants it.
 */
export function withAmount(
  translate: (amount: string) => string,
  amount: string,
  style: Pick<TextProps, 'color' | 'weight' | 'size'>,
): ReactNode {
  const [before = '', after = ''] = translate(SLOT).split(SLOT);
  return (
    <>
      {before}
      <Text size={style.size ?? 'figureNote'} color={style.color} weight={style.weight} tabular>
        {amount}
      </Text>
      {after}
    </>
  );
}
