import { describe, expect, it } from 'vitest';
import { goalPrefill, goalPresetParams, goalPresets } from './goalPresets';

describe('goalPrefill', () => {
  it('takes a name and a whole target in minor units', () => {
    expect(goalPrefill({ name: ' Vacanze ', target: '150000' }, 2)).toEqual({
      name: 'Vacanze',
      buffer: '1500',
    });
  });

  it('reads back what a preset puts in its link', () => {
    const [emergency, holiday] = goalPresets({
      names: ['Fondo', 'Vacanze', 'Macchina'],
      emergency: 450000,
    });
    expect(emergency && goalPrefill(goalPresetParams(emergency), 2)).toEqual({
      name: 'Fondo',
      buffer: '4500',
    });
    expect(holiday && goalPrefill(goalPresetParams(holiday), 2)).toEqual({ name: 'Vacanze' });
  });

  it('cuts an oversize name to the account name limit, without splitting a character', () => {
    expect(goalPrefill({ name: 'x'.repeat(200) }, 2)).toEqual({ name: 'x'.repeat(60) });
    const name = goalPrefill({ name: `${'x'.repeat(59)}🚗` }, 2)?.name;
    expect(name).toBe('x'.repeat(59));
  });

  it('drops a target that is not a positive whole number the keypad can hold', () => {
    for (const target of [
      'abc',
      '0',
      '-5',
      '1.5',
      '1e5',
      '0x1F',
      ' 5',
      '',
      '100000000',
      '99999999999999999999',
    ]) {
      expect(goalPrefill({ target }, 2), target).toBeUndefined();
    }
    expect(goalPrefill({ target: '99999999' }, 2)).toEqual({ buffer: '999999.99' });
  });

  it('ignores a repeated param, an unknown preset and other keys', () => {
    expect(goalPrefill({ name: ['a', 'b'], target: ['100', '200'] }, 2)).toBeUndefined();
    expect(goalPrefill({ preset: 'boat', icon: 'car' }, 2)).toBeUndefined();
    expect(goalPrefill({ name: '   ' }, 2)).toBeUndefined();
  });
});
