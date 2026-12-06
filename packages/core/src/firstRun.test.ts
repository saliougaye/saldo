import { describe, expect, it } from 'vitest';
import {
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  nextFirstRunStep,
  previousFirstRunStep,
} from './firstRun';

describe('firstRunSteps', () => {
  it('lists the fresh path of the web, with the cycle day only for the pay cycle', () => {
    expect(firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'month' })).toEqual([
      'start',
      'period',
      'account',
      'balance',
      'categories',
      'done',
    ]);
    expect(firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'cycle' })).toEqual([
      'start',
      'period',
      'cycleDay',
      'account',
      'balance',
      'categories',
      'done',
    ]);
  });

  it('puts the permissions before done on the phone', () => {
    expect(firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'week' })).toEqual([
      'start',
      'period',
      'account',
      'balance',
      'categories',
      'permissions',
      'done',
    ]);
  });

  it('replaces account, balance and categories with the import steps on the import path', () => {
    expect(firstRunSteps({ platform: 'phone', path: 'import', periodKind: 'cycle' })).toEqual([
      'start',
      'period',
      'cycleDay',
      'importCurrency',
      'importFile',
      'importBalances',
      'permissions',
      'done',
    ]);
    expect(firstRunSteps({ platform: 'web', path: 'import', periodKind: 'year' })).toEqual([
      'start',
      'period',
      'importCurrency',
      'importFile',
      'importBalances',
      'done',
    ]);
  });
});

describe('firstRunStepPosition', () => {
  const steps = firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'cycle' });

  it('counts every step but done, the chooser included', () => {
    expect(firstRunStepPosition(steps, 'start')).toEqual({ current: 1, total: 6 });
    expect(firstRunStepPosition(steps, 'cycleDay')).toEqual({ current: 3, total: 6 });
    expect(firstRunStepPosition(steps, 'categories')).toEqual({ current: 6, total: 6 });
  });

  it('gives no position to done or to a step that the path does not have', () => {
    expect(firstRunStepPosition(steps, 'done')).toBeNull();
    expect(firstRunStepPosition(steps, 'permissions')).toBeNull();
  });
});

describe('firstRunStepAction', () => {
  it('finishes on the step before done and goes home on done', () => {
    const web = firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'month' });
    expect(firstRunStepAction(web, 'balance')).toBe('next');
    expect(firstRunStepAction(web, 'categories')).toBe('finish');
    expect(firstRunStepAction(web, 'done')).toBe('home');

    const phone = firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'month' });
    expect(firstRunStepAction(phone, 'categories')).toBe('next');
    expect(firstRunStepAction(phone, 'permissions')).toBe('finish');

    const webImport = firstRunSteps({ platform: 'web', path: 'import', periodKind: 'month' });
    expect(firstRunStepAction(webImport, 'importBalances')).toBe('finish');
  });
});

describe('nextFirstRunStep and previousFirstRunStep', () => {
  const steps = firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'cycle' });

  it('walk the list', () => {
    expect(nextFirstRunStep(steps, 'period')).toBe('cycleDay');
    expect(nextFirstRunStep(steps, 'permissions')).toBe('done');
    expect(previousFirstRunStep(steps, 'account')).toBe('cycleDay');
  });

  it('have no step before the chooser, none before done and none after done', () => {
    expect(previousFirstRunStep(steps, 'start')).toBeNull();
    expect(previousFirstRunStep(steps, 'done')).toBeNull();
    expect(nextFirstRunStep(steps, 'done')).toBeNull();
  });

  it('answer null for a step that the path does not have', () => {
    expect(nextFirstRunStep(steps, 'importFile')).toBeNull();
    expect(previousFirstRunStep(steps, 'importFile')).toBeNull();
  });
});
