import { describe, expect, it } from 'vitest';
import {
  registerStepAfter,
  registerStepBefore,
  registerStepForError,
  registerStepPosition,
  registerSteps,
} from './registerSteps';

describe('registerSteps', () => {
  it('asks the invite first, then who, then the passkey (E1)', () => {
    expect(registerSteps(true)).toEqual(['invite', 'identity', 'passkey']);
  });

  it('has no invite step on a server that does not ask for one', () => {
    expect(registerSteps(false)).toEqual(['identity', 'passkey']);
  });
});

describe('register navigation', () => {
  const steps = registerSteps(true);

  it('moves forward and back', () => {
    expect(registerStepAfter(steps, 'invite')).toBe('identity');
    expect(registerStepAfter(steps, 'passkey')).toBeNull();
    expect(registerStepBefore(steps, 'identity')).toBe('invite');
    expect(registerStepBefore(steps, 'invite')).toBeNull();
  });

  it('answers null for a step that the server does not have', () => {
    expect(registerStepAfter(registerSteps(false), 'invite')).toBeNull();
    expect(registerStepBefore(registerSteps(false), 'invite')).toBeNull();
  });

  it('numbers the dots', () => {
    expect(registerStepPosition(steps, 'identity')).toEqual({ current: 2, total: 3 });
    expect(registerStepPosition(registerSteps(false), 'identity')).toEqual({
      current: 1,
      total: 2,
    });
    expect(registerStepPosition(registerSteps(false), 'invite')).toBeNull();
  });
});

describe('registerStepForError', () => {
  const steps = registerSteps(true);

  it('sends each refusal to the step that caused it', () => {
    expect(registerStepForError('invalid_invite', steps)).toBe('invite');
    expect(registerStepForError('email_taken', steps)).toBe('identity');
    expect(registerStepForError('email_required', steps)).toBe('identity');
    expect(registerStepForError('display_name_required', steps)).toBe('identity');
  });

  it('sends an invite refusal to the first step when the server stopped asking for one', () => {
    expect(registerStepForError('invalid_invite', registerSteps(false))).toBe('identity');
  });

  it('keeps anything else on the passkey step, where the ceremony runs', () => {
    expect(registerStepForError(undefined, steps)).toBe('passkey');
    expect(registerStepForError('registration_closed', steps)).toBe('passkey');
    expect(registerStepForError('toString', steps)).toBe('passkey');
  });
});
