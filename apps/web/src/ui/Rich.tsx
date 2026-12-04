import { Fragment } from 'react';

interface Segment {
  key: string;
  text: string;
  strong: boolean;
}

/** The catalogs' one piece of markup: `<b>` around the figure that a sentence is about (§5.13). */
function segments(text: string): Segment[] {
  return text
    .split(/<b>|<\/b>/)
    .map((part, index) => ({ key: `${index}`, text: part, strong: index % 2 === 1 }));
}

/**
 * What `<Trans>` does on the phone, without i18next: a translated string with `<b>` in it, drawn with real
 * `<b>` elements. The text between the tags is never parsed as HTML.
 */
export function Rich({ text, strongClassName }: { text: string; strongClassName?: string }) {
  return (
    <>
      {segments(text).map((segment) =>
        segment.strong ? (
          <b className={strongClassName} key={segment.key}>
            {segment.text}
          </b>
        ) : (
          <Fragment key={segment.key}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}
