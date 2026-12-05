import { describe, expect, test } from 'vitest';
import { nameList } from './formText';
import { en } from './locales/en';
import { it } from './locales/it';
import { makeTranslator } from './translate';

describe('nameList', () => {
  const t = makeTranslator(it);

  test('joins the names with commas and the catalog’s «e» before the last', () => {
    expect(nameList([], t)).toBe('');
    expect(nameList(['Spesa'], t)).toBe('Spesa');
    expect(nameList(['Spesa', 'Svago'], t)).toBe('Spesa e Svago');
    expect(nameList(['Spesa', 'Svago', 'Casa'], t)).toBe('Spesa, Svago e Casa');
  });

  test('takes the conjunction of the locale', () => {
    expect(nameList(['Food', 'Fun', 'Home'], makeTranslator(en))).toBe('Food, Fun and Home');
  });
});
