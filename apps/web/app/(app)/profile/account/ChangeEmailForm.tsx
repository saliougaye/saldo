'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { authClient } from '../../../../src/client/authClient';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { log } from '../../../../src/client/log';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { Button } from '../../../../src/ui/Button';
import { TextField } from '../../../../src/ui/TextField';
import styles from './account.module.css';

export interface ChangeEmailStrings {
  label: string;
  send: string;
  working: string;
  /** «Waiting for you to confirm {email}», already interpolated; null when nothing is pending. */
  pending: string | null;
  /** The explanation under it, interpolated; null when nothing is pending. */
  sent: string | null;
  cancel: string;
  invalid: string;
  same: string;
  later: string;
  /** The sentence that asks for the passkey, shown when the session is too old. */
  reauth: string;
  reauthButton: string;
  reauthFailed: string;
  failed: string;
}

type Problem = 'invalid' | 'same' | 'later' | 'reauthFailed' | 'failed';

/**
 * Change of a real address. With a change pending the form is replaced by what is waited for and a
 * cancel button; the server says nothing about whether the address is free, so the line is the same
 * either way. Both calls are `profile.account` mutations with the account's own session.
 *
 * A session that no passkey ceremony created in the last 5 minutes cannot start the change. The form
 * then asks for the passkey with a button, not on its own: Safari refuses a WebAuthn prompt that no
 * click started. The ceremony makes a new session, and the same address goes out once more.
 */
export function ChangeEmailForm({ strings }: { strings: ChangeEmailStrings }) {
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const request = useMutation(trpc.profile.account.requestEmailChange.mutationOptions());
  const cancel = useMutation(trpc.profile.account.cancelEmailChange.mutationOptions());
  const [email, setEmail] = useState('');
  const [ceremony, setCeremony] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const busy = request.isPending || cancel.isPending || ceremony;

  const send = () => {
    setProblem(null);
    request.mutate(
      { email },
      {
        onSuccess: async () => {
          setEmail('');
          await invalidate.profile();
        },
        onError: (error) => {
          const reason = reasonOf(error);
          if (reason === 'reauth') {
            setReauth(true);
            return;
          }
          if (reason === 'invalid' || reason === 'same' || reason === 'later') {
            setProblem(reason);
            return;
          }
          log('auth', 'the email change was not accepted');
          setProblem('failed');
        },
      },
    );
  };

  const confirmWithPasskey = async () => {
    setCeremony(true);
    setProblem(null);
    const answer = await authClient.signIn.passkey().catch(() => null);
    setCeremony(false);
    setReauth(false);
    if (answer === null || answer.error !== null || answer.data === null) {
      log('auth', 'the passkey was not confirmed for the email change');
      setProblem('reauthFailed');
      return;
    }
    send();
  };

  if (strings.pending !== null) {
    return (
      <div className={styles.change}>
        <span className={styles.meta} role="status">
          {strings.pending}
        </span>
        {strings.sent === null ? null : <span className={styles.meta}>{strings.sent}</span>}
        <div className={styles.buttons}>
          <Button
            variant="secondary"
            busy={busy}
            busyLabel={strings.working}
            onClick={() =>
              cancel.mutate(undefined, {
                onSuccess: () => invalidate.profile(),
                onError: () => setProblem('failed'),
              })
            }
          >
            {strings.cancel}
          </Button>
        </div>
        {problem === null ? null : <span className={styles.meta}>{strings[problem]}</span>}
      </div>
    );
  }

  if (reauth) {
    return (
      <div className={styles.change}>
        <span className={styles.meta} role="status">
          {strings.reauth}
        </span>
        <div className={styles.buttons}>
          <Button
            variant="secondary"
            busy={busy}
            busyLabel={strings.working}
            onClick={() => void confirmWithPasskey()}
          >
            {strings.reauthButton}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className={styles.change}
      onSubmit={(event) => {
        event.preventDefault();
        if (email.trim() !== '' && !busy) send();
      }}
    >
      <TextField
        label={strings.label}
        type="email"
        name="newEmail"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        value={email}
        invalid={problem !== null}
        hint={problem === null ? undefined : strings[problem]}
        onChange={(event) => setEmail(event.target.value)}
      />
      <div className={styles.buttons}>
        <Button type="submit" busy={busy} busyLabel={strings.working}>
          {strings.send}
        </Button>
      </div>
    </form>
  );
}
