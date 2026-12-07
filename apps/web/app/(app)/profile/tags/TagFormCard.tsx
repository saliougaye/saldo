'use client';

import { type CurrencyCode, type TagSpendRow, tagNameTaken } from '@saldo/core';
import { formatMoney } from '@saldo/i18n/format';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import type { TagsState } from '../../../../src/features/tags/tagsUrl';
import { tagWriteErrors } from '../../../../src/features/tags/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { Alert } from '../../../../src/ui/Alert';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { Rich } from '../../../../src/ui/Rich';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './tags.module.css';
import { useTags } from './tagsContext';

type FormState = Exclude<TagsState, { kind: 'list' }>;

function TagsCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useTags();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('tags.title')}
    </button>
  );
}

/** «Nuovo tag» and «Modifica tag» (mockup `tagsPage`), in place of the list. */
export function TagFormCard({ state }: { state: FormState }) {
  const { t } = useTags();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.tags.list.queryOptions());
  if (state.kind === 'new')
    return <TagForm rows={data.rows} existing={null} currency={data.currency} />;
  const existing = data.rows.find((row) => row.tag.id === state.id);
  if (existing === undefined) {
    return (
      <div className={styles.page}>
        <TagsCrumb rowKey={null} />
        <EmptyState title={t('web.tags.error_notFound')} />
      </div>
    );
  }
  return <TagForm rows={data.rows} existing={existing} currency={data.currency} />;
}

type Confirm = 'merge' | 'delete' | null;

function TagForm({
  rows,
  existing,
  currency,
}: {
  rows: readonly TagSpendRow[];
  existing: TagSpendRow | null;
  currency: CurrencyCode;
}) {
  const { t, plural: count, close, takeFocus, messages, locale } = useTags();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const create = useMutation(trpc.profile.tags.create.mutationOptions());
  const rename = useMutation(trpc.profile.tags.rename.mutationOptions());
  const merge = useMutation(trpc.profile.tags.merge.mutationOptions());
  const remove = useMutation(trpc.profile.tags.delete.mutationOptions());
  const undoMerge = useMutation(trpc.profile.tags.undoMerge.mutationOptions());
  const undoDelete = useMutation(trpc.profile.tags.undoDelete.mutationOptions());
  const heading = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState(existing?.tag.name ?? '');
  const [problem, setProblem] = useState<'missing' | 'taken' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  const tags = rows.map((row) => row.tag);
  const errors = tagWriteErrors(messages.web.tags, messages.tags.missing_taken);
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);
  /** «Annulla» of a merge or a delete: a `taken` name has its own line (C8). */
  const undoFailed = (failure: unknown) =>
    toast.show({
      message: reasonOf(failure) === 'taken' ? t('tags.missing_taken') : t('common.undoFailed'),
    });

  const submit = async () => {
    const trimmed = name.trim();
    if (trimmed === '') return setProblem('missing');
    if (tagNameTaken(tags, trimmed, existing?.tag.id ?? null)) return setProblem('taken');
    setError(null);
    try {
      if (existing === null) {
        const created = await create.mutateAsync({ name: trimmed });
        await refresh();
        close(created.id);
        toast.show({ message: t('tags.createdToast', { name: trimmed }) });
      } else {
        await rename.mutateAsync({
          id: existing.tag.id,
          name: trimmed,
          expectedUpdatedAt: existing.tag.updatedAt,
        });
        await refresh();
        close(existing.tag.id);
        toast.show({ message: t('transactions.changesSaved') });
      }
    } catch (failure) {
      if (reasonOf(failure) === 'taken') setProblem('taken');
      else setError(errorOf(failure));
    }
  };

  const confirmMerge = async () => {
    if (existing === null || target === null) return;
    const into = rows.find((row) => row.tag.id === target);
    let token: Awaited<ReturnType<typeof merge.mutateAsync>>['undo'];
    try {
      token = (
        await merge.mutateAsync({
          sourceId: existing.tag.id,
          targetId: target,
          expectedUpdatedAt: existing.tag.updatedAt,
        })
      ).undo;
    } catch (failure) {
      setConfirmError(errorOf(failure));
      return;
    }
    await refresh();
    setConfirm(null);
    close(target);
    toast.show({
      message: t('tags.mergedToast', { name: existing.tag.name, target: into?.tag.name ?? '' }),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoMerge
            .mutateAsync(token)
            .then(refresh, undoFailed)
            .catch(() => undefined);
        },
      },
    });
  };

  const confirmDelete = async () => {
    if (existing === null) return;
    let token: Awaited<ReturnType<typeof remove.mutateAsync>>['undo'];
    try {
      token = (
        await remove.mutateAsync({ id: existing.tag.id, expectedUpdatedAt: existing.tag.updatedAt })
      ).undo;
    } catch (failure) {
      setConfirmError(errorOf(failure));
      return;
    }
    await refresh();
    setConfirm(null);
    close(null);
    toast.show({
      message: t('tags.deletedToast', { name: existing.tag.name }),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoDelete
            .mutateAsync(token)
            .then(refresh, undoFailed)
            .catch(() => undefined);
        },
      },
    });
  };

  const others = rows.filter((row) => row.tag.id !== existing?.tag.id);
  const into = rows.find((row) => row.tag.id === target) ?? null;
  const uses = existing?.uses ?? 0;
  const back = existing?.tag.id ?? null;
  const open = (which: Exclude<Confirm, null>) => {
    setTarget(null);
    setConfirmError(null);
    setConfirm(which);
  };

  return (
    <div className={styles.page}>
      <TagsCrumb rowKey={back} />
      <div className={styles.formCard}>
        <FormFrame
          title={t(existing === null ? 'tags.newTag' : 'tags.editTag')}
          submitLabel={t(existing === null ? 'common.create' : 'common.save')}
          onSubmit={() => void submit()}
          onCancel={() => close(back)}
          busy={create.isPending || rename.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          {...(existing === null
            ? {}
            : {
                danger: (
                  <span className={styles.dangerGroup}>
                    {others.length === 0 ? null : (
                      <button
                        type="button"
                        className={styles.dangerButton}
                        onClick={() => open('merge')}
                      >
                        {t('tags.mergeInto')}
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => open('delete')}
                    >
                      <Icon name="trash" size={14} />
                      {t('tags.delete')}
                    </button>
                  </span>
                ),
              })}
        >
          <Field label={t('tags.name')}>
            {(id) => (
              <TextInput
                id={id}
                value={name}
                maxLength={40}
                placeholder={t('tags.namePlaceholder')}
                aria-invalid={problem !== null}
                onChange={(event) => {
                  setName(event.target.value);
                  setProblem(null);
                }}
              />
            )}
          </Field>
          {problem === null ? null : (
            <Alert body={t(problem === 'missing' ? 'tags.missing_name' : 'tags.missing_taken')} />
          )}
          {existing !== null && uses > 0 ? (
            // How much the tag carries, and what a rename touches (mockup `f-tag`, profilo G19).
            <p className={styles.usage}>
              <Rich
                text={count('tags.usageNote', uses, {
                  amount: formatMoney(existing.spent, currency, locale),
                })}
              />
            </p>
          ) : null}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      {existing === null ? null : (
        <>
          <ConfirmDialog
            open={confirm === 'merge'}
            onOpenChange={(next) => {
              if (!merge.isPending && !next) setConfirm(null);
            }}
            title={t('tags.mergeTitle', { name: existing.tag.name })}
            body={
              into === null
                ? t('tags.mergeInto')
                : uses === 0
                  ? t('tags.mergeNoteUnused', { name: existing.tag.name, target: into.tag.name })
                  : count('tags.mergeNote', uses, {
                      name: existing.tag.name,
                      target: into.tag.name,
                    })
            }
            confirmLabel={t('tags.merge')}
            cancelLabel={t('common.cancel')}
            busy={merge.isPending}
            confirmDisabled={target === null}
            {...(confirmError === null ? {} : { error: confirmError })}
            onConfirm={() => void confirmMerge()}
          >
            <ChipGroup
              label={t('tags.mergeInto')}
              options={others.map((row) => ({
                value: row.tag.id,
                label: row.tag.name,
                icon: 'tag',
              }))}
              selected={target === null ? [] : [target]}
              onToggle={(value) => setTarget(value)}
            />
          </ConfirmDialog>
          <ConfirmDialog
            open={confirm === 'delete'}
            onOpenChange={(next) => {
              if (!remove.isPending && !next) setConfirm(null);
            }}
            title={t('tags.deleteTitle', { name: existing.tag.name })}
            body={uses === 0 ? t('tags.deleteNoteUnused') : count('tags.deleteNote', uses)}
            confirmLabel={t('tags.delete')}
            cancelLabel={t('common.cancel')}
            busy={remove.isPending}
            {...(confirmError === null ? {} : { error: confirmError })}
            onConfirm={() => void confirmDelete()}
          />
        </>
      )}
    </div>
  );
}
