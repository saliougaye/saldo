import { describe, expect, it } from 'vitest';
import { emptyGoalForm } from './goalForm';
import {
  applyGoalPreset,
  goalPrefill,
  goalPresetOf,
  goalPresetParams,
  goalPresets,
} from './goalPresets';

const TEXT = {
  emergency: 'Fondo emergenza',
  trip: 'Un viaggio',
  tripName: 'Viaggio',
  purchase: 'Un acquisto',
  other: 'Altro',
};

describe('goalPresets', () => {
  it('is emergency, trip, purchase and other (redesign 3.5)', () => {
    const presets = goalPresets({ text: TEXT, emergency: 480000 });
    expect(presets.map((preset) => [preset.key, preset.icon, preset.colorIndex])).toEqual([
      ['emergency', 'shield', 22],
      ['trip', 'plane', 10],
      ['purchase', 'bag', 7],
      ['other', 'target', 17],
    ]);
    expect(presets.map((preset) => preset.amount)).toEqual([480000, null, null, null]);
  });
});

describe('goalPrefill', () => {
  it('takes a name and a whole target in minor units', () => {
    expect(goalPrefill({ name: ' Vacanze ', target: '150000' }, 2)).toEqual({
      name: 'Vacanze',
      buffer: '1500',
    });
  });

  it('reads back what a preset puts in its link', () => {
    const [emergency, trip] = goalPresets({ text: TEXT, emergency: 450000 });
    if (emergency === undefined || trip === undefined) throw new Error('presets missing');
    expect(goalPrefill(goalPresetParams(emergency), 2)).toEqual({
      name: 'Fondo emergenza',
      buffer: '4500',
    });
    expect(goalPresetOf(goalPresetParams(trip))).toBe('trip');
    expect(goalPresetOf({ preset: 'boat' })).toBeNull();
    expect(goalPresetOf({ preset: ['trip', 'other'] })).toBeNull();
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

describe('applyGoalPreset', () => {
  const candidates = [
    { id: 'main', type: 'checking' as const },
    { id: 'dep', type: 'savings' as const },
  ];
  const context = { today: '2026-11-19', minorDigits: 2 as const, candidates };

  it('fills the emergency fund: name, target, a year, the savings account', () => {
    const [emergency] = goalPresets({ text: TEXT, emergency: 480000 });
    if (emergency === undefined) throw new Error('preset missing');
    expect(
      applyGoalPreset({ ...emptyGoalForm(), parentAccountId: 'main' }, emergency, context),
    ).toMatchObject({
      name: 'Fondo emergenza',
      icon: 'shield',
      colorIndex: 22,
      buffer: '4800',
      deadline: '2027-11-30',
      parentAccountId: 'dep',
    });
  });

  it('keeps a typed name and target when the preset has none', () => {
    const purchase = goalPresets({ text: TEXT, emergency: null })[2];
    if (purchase === undefined) throw new Error('preset missing');
    const typed = { ...emptyGoalForm(), name: 'Bici', buffer: '900', deadline: '2027-05-31' };
    expect(applyGoalPreset(typed, purchase, context)).toMatchObject({
      name: 'Bici',
      buffer: '900',
      deadline: null,
      icon: 'bag',
    });
  });

  it('«Altro» keeps the deadline', () => {
    const other = goalPresets({ text: TEXT, emergency: null })[3];
    if (other === undefined) throw new Error('preset missing');
    const typed = { ...emptyGoalForm(), deadline: '2027-05-31' };
    expect(applyGoalPreset(typed, other, context).deadline).toBe('2027-05-31');
  });
});
