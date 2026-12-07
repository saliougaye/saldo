'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import { tagsUrl } from '../../../../src/features/tags/tagsUrl';
import type { TagMessages } from '../../../../src/i18n/tagMessages';
import { AmountText } from '../../../../src/ui/AmountText';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { ListRow } from '../../../../src/ui/ListRow';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { TagFormCard } from './TagFormCard';
import styles from './tags.module.css';
import { TagsContext, type TagsEnv, useTags } from './tagsContext';

export const NEW_ROW = 'new';

/** Profilo → Tag (redesign 3.6): the list, or a form in place of it. */
export function TagsView({ locale, messages }: { locale: AppLocale; messages: TagMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(tagsUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): TagsEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        returnTo.current = rowKey ?? NEW_ROW;
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <TagsContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : state.kind}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? <TagsList returnTo={returnTo} /> : <TagFormCard state={state} />}
      </AsyncSection>
    </TagsContext.Provider>
  );
}

function TagsList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, plural: count, open, locale } = useTags();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.tags.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const holder = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`);
    const target = holder?.querySelector<HTMLElement>('button') ?? holder;
    if (target === null || target === undefined) {
      if (isFetching) return;
      list.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
    } else {
      target.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching]);

  return (
    <div ref={list} className={styles.page}>
      <SettingsCard
        title={t('tags.title')}
        headingId={headingId}
        action={
          <button
            type="button"
            className={profileCss.link}
            data-row={NEW_ROW}
            onClick={() => open({ kind: 'new' })}
          >
            <Icon name="plus" size={14} />
            {t('tags.newTag')}
          </button>
        }
      >
        {data.rows.length === 0 ? (
          <EmptyState title={t('tags.empty')} body={t('tags.emptyBody')} />
        ) : (
          data.rows.map((row) => (
            <div key={row.tag.id} data-row={row.tag.id} data-name={row.tag.name}>
              <ListRow
                icon="tag"
                title={row.tag.name}
                subtitle={count('tags.uses', row.uses)}
                trailing={
                  <>
                    {/* What the tag spent, over every date up to today (core `tagSpendListView`). */}
                    <AmountText
                      minor={row.spent}
                      currency={data.currency}
                      locale={locale}
                      size="body"
                    />
                    <Icon name="chevR" size={15} className={styles.chevron} />
                  </>
                }
                onPress={() => open({ kind: 'edit', id: row.tag.id })}
              />
            </div>
          ))
        )}
        <p className={profileCss.cardNote}>{t('tags.footnote')}</p>
      </SettingsCard>
    </div>
  );
}
