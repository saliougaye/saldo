import { describe, expect, it } from 'vitest';
import { matchRange } from './highlight';

describe('matchRange', () => {
  // The search matches as `normalizeText` does (no accents, no case, one space); the range is in the
  // characters of the title as written, so the <mark> covers «Caffè», not a shifted slice.
  it('maps a match of the normalised text back to the characters of the title', () => {
    const slice = (title: string, query: string) => {
      const range = matchRange(title, query);
      return range === null ? null : title.slice(range.start, range.end);
    };
    expect(slice('Bar Caffè Nero', 'CAFFE')).toBe('Caffè');
    expect(slice('Bar  Caffè', 'r caf')).toBe('r  Caf');
    // A decomposed accent stays with its letter.
    expect(slice('Café latte', 'café')).toBe('Café');
    expect(slice('Affitto', 'caffè')).toBeNull();
    expect(slice('Affitto', '   ')).toBeNull();
  });
});
