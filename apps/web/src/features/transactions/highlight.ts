import { normalizeText } from '@saldo/core';

const MARKS = /[̀-ͯ]/g;

/**
 * Where the search text sits in a title, as `filterTransactions` matches it (`normalizeText`: no accents, no
 * case, one space): «caffe» marks «Caffè». The range is in the characters of the title, end excluded. Null
 * when the title does not hold the text: the row matched on its category or its account.
 */
export function matchRange(title: string, query: string): { start: number; end: number } | null {
  const needle = normalizeText(query);
  if (needle === '') return null;
  // The normalised title, and for each of its characters the index of the character it comes from.
  let text = '';
  const from: number[] = [];
  for (let index = 0; index < title.length; index += 1) {
    const char = title.charAt(index);
    if (/\s/.test(char)) {
      if (text.endsWith(' ')) continue;
      text += ' ';
      from.push(index);
      continue;
    }
    const plain = char.normalize('NFD').replace(MARKS, '').toLowerCase();
    for (const part of plain) {
      text += part;
      from.push(index);
    }
  }
  const at = text.indexOf(needle);
  if (at === -1) return null;
  const start = from[at];
  const last = from[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  // A decomposed accent («e» then U+0301) stays with its letter, inside the range.
  let end = last + 1;
  while (end < title.length && /\p{M}/u.test(title.charAt(end))) end += 1;
  return { start, end };
}
