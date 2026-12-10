// apps/web/src/ui/composer/ComposerChips.tsx
'use client';

import { Popover } from '@base-ui/react';
import { canCreateTag, type LocalDate, tagSuggestions } from '@saldo/core';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { DatePicker } from '../DatePicker';
import { CategoryGrid } from '../form/CategoryGrid';
import { Icon } from '../Icon';
import { isSubmitShortcut } from '../submitShortcut';
import styles from './composer.module.css';
import { type ComposerProps, categoriesFor } from './types';
import type { ComposerState } from './useComposer';

/**
 * The chips under the composer line: Categoria, Conto (with balances), Data, Tag (many, «Nuovo tag»), Nota.
 * Each opens a popover with one click (docs/redesign.md 2.3). Choosing closes it.
 */
export function ComposerChips({
  state,
  props,
  dateRange,
  showNote,
  onToggleNote,
}: {
  state: ComposerState;
  props: ComposerProps;
  dateRange: { min: LocalDate; max: LocalDate };
  showNote: boolean;
  onToggleNote: () => void;
}) {
  const { values } = state;
  const { strings } = props;
  const category = props.categories.find((item) => item.id === values.categoryId);
  const account = props.accounts.find((item) => item.id === values.accountId);
  const [open, setOpen] = useState<'category' | 'account' | 'date' | 'tag' | null>(null);
  const [tagQuery, setTagQuery] = useState('');

  const chip = (
    key: 'category' | 'account' | 'date' | 'tag',
    label: ReactNode,
    set: boolean,
    popupClass: string | undefined,
    body: ReactNode,
    caret = true,
  ) => (
    <Popover.Root open={open === key} onOpenChange={(next) => setOpen(next ? key : null)}>
      <Popover.Trigger className={`${styles.chip} ${set ? styles.chipSet : ''}`}>
        {label}
        {caret ? <Icon name="chevD" size={12} className={styles.chipCaret} /> : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className={styles.positioner} sideOffset={6} align="start">
          <Popover.Popup className={`${styles.popup} ${popupClass}`}>{body}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );

  const createTag = async () => {
    const id = await props.onCreateTag(tagQuery.trim());
    if (id !== null) state.toggleTag(id);
    setTagQuery('');
  };

  const tagLabel =
    values.tagIds.length === 0
      ? `# ${strings.tag}`
      : values.tagIds
          .map((id) => props.tags.find((tag) => tag.id === id)?.name)
          .filter((name): name is string => name !== undefined)
          .map((name) => `#${name}`)
          .join(' ');

  return (
    <>
      {chip(
        'category',
        category === undefined ? (
          strings.category
        ) : (
          <>
            <span
              className={styles.chipCategoryIcon}
              style={{ '--chip-colour': category.colour } as CSSProperties}
            >
              <Icon name={category.icon} size={13} />
            </span>
            {category.name}
          </>
        ),
        category !== undefined,
        styles.popupCategories,
        <CategoryGrid
          label={strings.category}
          columns={3}
          categories={categoriesFor(props.categories, values.kind)}
          selected={values.categoryId}
          onSelect={(id) => {
            state.set({ categoryId: id });
            setOpen(null);
          }}
        />,
      )}
      {chip(
        'account',
        <>
          <Icon name={account?.icon ?? 'card'} size={14} />
          {account?.name ?? strings.account}
        </>,
        account !== undefined,
        styles.popupList,
        <div role="radiogroup" aria-label={strings.account}>
          {props.accounts.map((item) => (
            // biome-ignore lint/a11y/useSemanticElements: one choice of the radio group above
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === values.accountId}
              className={styles.item}
              onClick={() => {
                state.set({ accountId: item.id });
                setOpen(null);
              }}
            >
              <Icon name={item.icon} size={16} />
              <span className={styles.itemName}>{item.name}</span>
              <span className={styles.itemMeta}>{item.balanceLabel}</span>
              <span className={styles.check}>
                {item.id === values.accountId ? <Icon name="check" size={14} /> : null}
              </span>
            </button>
          ))}
        </div>,
      )}
      {chip(
        'date',
        <>
          <Icon name="cal" size={14} />
          {values.date === props.today ? strings.today : strings.shortDate(values.date)}
        </>,
        values.date !== props.today,
        styles.popupDate,
        <DatePicker
          value={values.date}
          onChange={(date) => {
            state.set({ date });
            setOpen(null);
          }}
          today={props.today}
          def={props.def}
          min={dateRange.min}
          max={dateRange.max}
          note={strings.periodLine(values.date)}
          strings={strings}
        />,
      )}
      {chip(
        'tag',
        tagLabel,
        values.tagIds.length > 0,
        styles.popupList,
        <div>
          {tagSuggestions(props.tags, [], tagQuery, [], 8)
            .concat(props.tags.filter((tag) => values.tagIds.includes(tag.id)))
            .filter((tag, index, all) => all.findIndex((other) => other.id === tag.id) === index)
            .map((tag) => (
              // biome-ignore lint/a11y/useSemanticElements: a styled button that toggles one tag, not a native checkbox
              <button
                key={tag.id}
                type="button"
                role="checkbox"
                aria-checked={values.tagIds.includes(tag.id)}
                className={styles.item}
                onClick={() => state.toggleTag(tag.id)}
              >
                <span className={styles.check}>
                  {values.tagIds.includes(tag.id) ? <Icon name="check" size={14} /> : null}
                </span>
                #{tag.name}
              </button>
            ))}
          {canCreateTag(props.tags, tagQuery) ? (
            <button type="button" className={styles.item} onClick={() => void createTag()}>
              <span className={styles.check}>
                <Icon name="plus" size={14} />
              </span>
              {strings.createTag(tagQuery.trim())}
            </button>
          ) : null}
          <div className={styles.newTag}>
            <Icon name="plus" size={14} />
            <input
              className={styles.newTagInput}
              value={tagQuery}
              placeholder={strings.newTagPlaceholder}
              aria-label={strings.newTagPlaceholder}
              onChange={(event) => setTagQuery(event.target.value)}
              onKeyDown={(event) => {
                // ⌘↵ is the composer's: it adds the row.
                if (
                  event.key === 'Enter' &&
                  !isSubmitShortcut(event) &&
                  canCreateTag(props.tags, tagQuery)
                ) {
                  event.preventDefault();
                  void createTag();
                }
              }}
            />
          </div>
        </div>,
        false,
      )}
      <button
        type="button"
        className={`${styles.chip} ${showNote || state.note !== '' ? styles.chipSet : ''}`}
        aria-expanded={showNote}
        onClick={onToggleNote}
      >
        <Icon name="pencil" size={14} />
        {strings.note}
      </button>
    </>
  );
}
