'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { Alert } from '../../../../src/ui/Alert';
import { Button } from '../../../../src/ui/Button';
import { TextField } from '../../../../src/ui/TextField';
import styles from './account.module.css';

interface Props {
  value: string;
  maxLength: number;
  /** The page with no editor open: where «Annulla» and a save go. */
  closeHref: string;
  strings: {
    field: string;
    hint: string;
    cancel: string;
    save: string;
    busy: string;
    empty: string;
    tooLong: string;
    failed: string;
  };
}

/**
 * Profilo → «Modifica» on the name, in place (B9): one field, saved by `profile.account.rename`. The top bar and
 * the menu show the name, so a save refreshes the profile queries and the server layout.
 */
export function NameForm({ value, maxLength, closeHref, strings }: Props) {
  const router = useRouter();
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const rename = useMutation(trpc.profile.account.rename.mutationOptions());
  const [name, setName] = useState(value);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = () => {
    if (rename.isPending) return;
    if (name.trim() === '') {
      setProblem(strings.empty);
      return;
    }
    rename.mutate(
      { name },
      {
        onSuccess: async () => {
          await invalidate.profile();
          router.push(closeHref);
          router.refresh();
        },
        onError: (error) => {
          const reason = reasonOf(error);
          setProblem(
            reason === 'empty'
              ? strings.empty
              : reason === 'tooLong'
                ? strings.tooLong
                : strings.failed,
          );
        },
      },
    );
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
      return;
    }
    if (event.key === 'Escape' && event.target instanceof HTMLInputElement) event.target.blur();
  };

  return (
    <form
      className={styles.form}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      noValidate
      data-owns-keys=""
    >
      <TextField
        label={strings.field}
        hint={strings.hint}
        value={name}
        maxLength={maxLength}
        autoComplete="name"
        autoFocus
        invalid={problem !== null}
        onChange={(event) => {
          setName(event.target.value);
          setProblem(null);
        }}
      />
      {problem === null ? null : <Alert body={problem} />}
      <div className={styles.buttons}>
        <Button variant="secondary" onClick={() => router.push(closeHref)}>
          {strings.cancel}
        </Button>
        <Button type="submit" busy={rename.isPending} busyLabel={strings.busy}>
          {strings.save}
        </Button>
      </div>
    </form>
  );
}
