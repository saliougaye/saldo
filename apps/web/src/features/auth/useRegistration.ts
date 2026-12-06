'use client';

import {
  type RegisterStep,
  registerStepAfter,
  registerStepBefore,
  registerStepForError,
  registerSteps,
} from '@saldo/core';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { authClient } from '../../client/authClient';
import { log } from '../../client/log';
import { type AuthMessage, describeAuthError, fieldForErrorCode } from './authErrors';
import { registrationContextJson } from './registrationBody';

/** The field that a refusal marks (`aria-invalid`). */
export type RegisterField = 'name' | 'email' | 'invite';

/** A refusal, the step it belongs to, and the field it is about («ogni errore sta nel passo dove nasce», §17.1.7). */
export interface Refusal {
  step: RegisterStep;
  field: RegisterField | null;
  message: AuthMessage;
}

export interface RegistrationOptions {
  requiresInvite: boolean;
  /** `/register?invite=CODE` (E2): step 1 is filled and checked at once. Empty: nothing to check. */
  initialInvite: string;
  /** After the ceremony left a session here. `credentialId` is the new passkey's, when the browser gave it. */
  onCreated: (credentialId: string | undefined) => void | Promise<void>;
}

export interface Registration {
  steps: readonly RegisterStep[];
  step: RegisterStep;
  name: string;
  email: string;
  invite: string;
  setName: (value: string) => void;
  setEmail: (value: string) => void;
  setInvite: (value: string) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  /** The refusal of the step on screen, or null. */
  shown: Refusal | null;
  /** The heading of each step: it takes the focus when the step changes. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** The refusal line: it takes the focus when it shows (E18). */
  errorRef: RefObject<HTMLDivElement | null>;
  refuse: (code: string | undefined) => void;
  clear: () => void;
  back: () => void;
  submitInvite: () => Promise<void>;
  submitIdentity: () => void;
  createPasskey: () => Promise<void>;
}

/**
 * «Registrati» on `/register` and on the phone's browser page `/auth/mobile` (redesign 3.7, E1, B7). The step order
 * and the owner of each refusal come from `@saldo/core`. The invite check here is a convenience: the server checks
 * the code again before the ceremony and before the email (`resolveRegistration`), and the registration spends it.
 */
export function useRegistration({
  requiresInvite,
  initialInvite,
  onCreated,
}: RegistrationOptions): Registration {
  const steps = registerSteps(requiresInvite);
  const [step, setStep] = useState<RegisterStep>(steps[0] ?? 'identity');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [invite, setInviteValue] = useState(initialInvite.toUpperCase());
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const shown = refusal !== null && refusal.step === step ? refusal : null;

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  // The step whose heading had the focus last. A new step moves the focus to its heading. A refusal moves it to
  // the refusal line, also when the refusal sends the person back to an earlier step.
  const focusedStep = useRef(step);
  useEffect(() => {
    if (shown !== null) {
      focusedStep.current = step;
      errorRef.current?.focus();
      return;
    }
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    headingRef.current?.focus();
  }, [step, shown]);

  const refuse = (code: string | undefined) => {
    const owner = registerStepForError(code, steps);
    setRefusal({ step: owner, field: fieldForErrorCode(code), message: describeAuthError(code) });
    setStep(owner);
    setBusy(false);
  };

  const clear = () => setRefusal(null);

  const back = () => {
    setRefusal(null);
    const previous = registerStepBefore(steps, step);
    if (previous !== null) setStep(previous);
  };

  /**
   * Step 1. §17.1.7: the code is checked before anything else, so nobody types their name or puts a finger on a
   * sensor to be told afterwards that the code was wrong.
   */
  const submitInvite = async () => {
    setRefusal(null);
    setBusy(true);
    const { error } = await authClient.$fetch<{ valid: boolean }>('/invite/check', {
      method: 'POST',
      body: { invite },
    });
    setBusy(false);
    if (error !== null) {
      const code = 'code' in error ? error.code : undefined;
      log('auth', 'the check endpoint did not accept the invite code', {
        status: error.status,
        code,
      });
      // Only the endpoint's own answer means «this code is wrong». A rate limit, a 500 or a browser
      // that could not reach the server say nothing about the code, and refusing here would trap
      // somebody holding a valid one on a step with no way out. `resolveUser` checks it again before
      // the ceremony, so letting them through costs nothing: the gate is there, not here.
      if (code === 'invalid_invite' || error.status === 403) {
        refuse('invalid_invite');
        return;
      }
    }
    setStep(registerStepAfter(steps, 'invite') ?? 'identity');
  };

  /** The who step. The server validates both too; this only names the field before the next screen. */
  const submitIdentity = () => {
    setRefusal(null);
    if (name.trim().length === 0) {
      refuse('display_name_required');
      return;
    }
    if (!email.includes('@')) {
      refuse('email_required');
      return;
    }
    setStep(registerStepAfter(steps, 'identity') ?? 'passkey');
  };

  /** The passkey step: the ceremony. `createSession: true` leaves this browser signed in. */
  const createPasskey = async () => {
    setRefusal(null);
    setBusy(true);
    log('auth', 'creating a passkey for a new account', { withInvite: requiresInvite });
    const result = await authClient.passkey.addPasskey({
      context: registrationContextJson({
        name: name.trim(),
        email: email.trim(),
        invite: requiresInvite ? invite : null,
      }),
      createSession: true,
      returnWebAuthnResponse: true,
    });
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the server refused the registration', { status: failure?.status, code });
      refuse(typeof code === 'string' ? code : undefined);
      return;
    }
    await onCreated('webauthn' in result ? result.webauthn?.response.id : undefined);
  };

  // E2: a code in the link is checked once, as the page opens, through the same rate-limited endpoint.
  const checkedOnLoad = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per page, with the code that the link carried.
  useEffect(() => {
    if (checkedOnLoad.current) return;
    checkedOnLoad.current = true;
    if (requiresInvite && initialInvite.trim() !== '') void submitInvite();
  }, []);

  return {
    steps,
    step,
    name,
    email,
    invite,
    setName,
    setEmail,
    setInvite: (value) => setInviteValue(value.toUpperCase()),
    busy,
    setBusy,
    shown,
    headingRef,
    errorRef,
    refuse,
    clear,
    back,
    submitInvite,
    submitIdentity,
    createPasskey,
  };
}
