'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import styles from '../admin.module.css';

/** Admin → Istanza, redesign 3.6d: the facts as a `dl` (mockup `aIst`). No write. */
export function InstanceView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <InstanceFacts t={t} />
    </AsyncSection>
  );
}

function InstanceFacts({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.instance.get.queryOptions());
  return (
    <SettingsCard
      title={t('admin.nav.instance')}
      action={<span className={styles.meta}>{t('admin.instance.trailing')}</span>}
    >
      <SettingsCardBody>
        <dl className={styles.facts}>
          {data.rows.map((row) => (
            <div key={row.id}>
              <dt>{row.label}</dt>
              <dd>
                {row.value}
                {row.note === null ? null : <span className={styles.rowSub}> · {row.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </SettingsCardBody>
    </SettingsCard>
  );
}
