import { type Tag, tagNameTaken } from '@saldo/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SecondaryButton } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorNote } from '../../components/ErrorNote';
import { ChipGroup, LiveSummary, RichLine, SheetRoute } from '../../components/form';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import {
  createTag,
  deleteTag,
  mergeTags,
  renameTag,
  undoDeleteTag,
  undoMergeTags,
} from '../../db/adminService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { useSettings, useTagsQuery } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useLeaveGone } from '../../navigation/leave';
import { Text } from '../../theme/Text';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

export interface TagSheetProps {
  /** Null for «Nuovo tag». */
  tag: Tag | null;
  /** The live transactions that carry the tag (core `tagListView`): the notes of the rename, merge and delete. */
  uses: number;
  /** What those transactions spent (`useTagList`): the box of an edit says it beside the count. */
  spent: number;
}

/**
 * The tag sheet of redesign 3.6 (§5.10, mockup `f-tag`): the name as typed (F10, D10), unique among live tags. An
 * edit also merges the tag into another one or deletes it, each behind a confirm and with «Annulla» in the toast
 * (D4). The writes rewrite the recurrence templates too (F11).
 */
export function TagSheet({ tag, uses, spent }: TagSheetProps) {
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const { t } = useTranslation();
  const toast = useToast();
  const repos = useRepositories();
  const { rows: tags } = useTagsQuery();
  const { format } = useHiddenMoney();
  const locale = useAppLocale();
  const currency = useSettings()?.currency ?? 'EUR';
  const [name, setName] = useState(tag?.name ?? '');
  const [confirm, setConfirm] = useState<'merge' | 'delete' | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const others = tag === null ? [] : tags.filter((row) => row.id !== tag.id);
  const target = others.find((row) => row.id === targetId);
  const missing =
    name.trim() === '' ? 'name' : tagNameTaken(tags, name, tag?.id ?? null) ? 'taken' : null;
  const unchanged = tag !== null && name.trim() === tag.name;

  /** A write that a race refused (the tag went, or another took its name): the sheet stays open. */
  const attempt = (write: () => void) => {
    try {
      write();
    } catch {
      setConfirm(null);
      setFailed(true);
    }
  };

  const submit = () => {
    if (missing !== null || unchanged) return;
    attempt(() => {
      if (tag === null) {
        const created = createTag(repos, name);
        router.back();
        toast.show(t('tags.createdToast', { name: created.name }));
        return;
      }
      renameTag(repos, tag.id, name);
      router.back();
      toast.show(t('transactions.changesSaved'));
    });
  };

  const merge = (source: Tag) => {
    if (target === undefined) return;
    attempt(() => {
      const undo = mergeTags(db, repos, source.id, target.id);
      setConfirm(null);
      leaveGone({ kind: 'tag', ids: [source.id] });
      toast.show(t('tags.mergedToast', { name: source.name, target: target.name }), {
        label: t('common.undo'),
        onPress: () => {
          if (!undoMergeTags(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
        },
      });
    });
  };

  const remove = (source: Tag) => {
    attempt(() => {
      const undo = deleteTag(db, repos, source.id);
      setConfirm(null);
      leaveGone({ kind: 'tag', ids: [source.id] });
      toast.show(t('tags.deletedToast', { name: source.name }), {
        label: t('common.undo'),
        onPress: () => {
          if (!undoDeleteTag(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
        },
      });
    });
  };

  return (
    <SheetRoute
      title={tag === null ? t('tags.newTag') : t('tags.editTag')}
      cancelLabel={t('common.cancel')}
      submitLabel={tag === null ? t('common.create') : t('common.save')}
      onCancel={() => router.back()}
      onSubmit={submit}
      submitDisabled={missing !== null || unchanged}
      submitTestID="tag-save"
    >
      {failed ? <ErrorNote message={t('common.retry')} /> : null}

      <View style={{ gap: 6 }}>
        <TextField
          testID="tag-edit-name"
          label={t('tags.name')}
          placeholder={t('tags.namePlaceholder')}
          value={name}
          onChangeText={(next) => {
            setName(next);
            setFailed(false);
          }}
          autoFocus
          autoCorrect={false}
        />
        {missing === null ? null : (
          <Text
            size="figureNote"
            color={missing === 'taken' ? 'accent' : 'textMuted'}
            testID="tag-name-error"
          >
            {t(`tags.missing_${missing}`)}
          </Text>
        )}
      </View>

      {tag === null || uses === 0 ? null : (
        // How much the tag carries, and what a rename touches (mockup `f-tag`).
        <LiveSummary>
          <RichLine
            message={{
              key: 'tags.usageNote',
              vars: { amount: format(spent, currency, locale) },
              count: uses,
            }}
          />
        </LiveSummary>
      )}

      {tag === null ? null : (
        <>
          {others.length === 0 ? null : (
            <SecondaryButton
              testID="tag-merge"
              label={t('tags.mergeInto')}
              onPress={() => setConfirm('merge')}
            />
          )}
          <SecondaryButton
            testID="tag-delete"
            label={t('tags.delete')}
            onPress={() => setConfirm('delete')}
          />

          <ConfirmDialog
            visible={confirm === 'merge'}
            title={t('tags.mergeTitle', { name: tag.name })}
            body={
              target === undefined
                ? undefined
                : uses === 0
                  ? t('tags.mergeNoteUnused', { name: tag.name, target: target.name })
                  : t('tags.mergeNote', { count: uses, name: tag.name, target: target.name })
            }
            confirmLabel={t('tags.merge')}
            cancelLabel={t('common.cancel')}
            confirmDisabled={target === undefined}
            confirmTestID="tag-merge-confirm"
            onConfirm={() => merge(tag)}
            onCancel={() => setConfirm(null)}
          >
            <ChipGroup
              options={others.map((row) => ({ value: row.id, label: row.name }))}
              selected={target === undefined ? [] : [target.id]}
              onToggle={setTargetId}
            />
          </ConfirmDialog>

          <ConfirmDialog
            visible={confirm === 'delete'}
            title={t('tags.deleteTitle', { name: tag.name })}
            body={uses === 0 ? t('tags.deleteNoteUnused') : t('tags.deleteNote', { count: uses })}
            confirmLabel={t('common.delete')}
            cancelLabel={t('common.cancel')}
            confirmTestID="tag-delete-confirm"
            onConfirm={() => remove(tag)}
            onCancel={() => setConfirm(null)}
          />
        </>
      )}
    </SheetRoute>
  );
}
