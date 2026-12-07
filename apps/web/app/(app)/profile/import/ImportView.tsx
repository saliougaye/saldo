'use client';

import type { CurrencyCode, ImportMapping, ImportMatchTarget } from '@saldo/core';
import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import {
  type ImportChoiceGroup,
  type ImportChoices,
  type LoadedImportFile,
  loadImportFile,
  matchesOf,
  NO_CHOICES,
} from '../../../../src/features/import/importFile';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { ImportMessages } from '../../../../src/i18n/importMessages';
import type { ImportPreview } from '../../../../src/server/write/import';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Crumb } from '../../../../src/ui/profile/Crumb';
import { ColumnsStep } from './ColumnsStep';
import { FileStep } from './FileStep';
import styles from './import.module.css';
import { PreviewStep } from './PreviewStep';
import { type ImportOutcome, ResultStep } from './ResultStep';
import { type ImportStep, StepList } from './StepList';

const DATA_HREF = '/profile/data';

export interface ImportEnv {
  t: Translate;
  /** `plural` of `@saldo/i18n/translate`, bound to the locale. */
  count: (key: string, count: number, vars?: Record<string, string | number>) => string;
  locale: AppLocale;
  currency: CurrencyCode;
}

/** E13: a reason of the server as a sentence. The first run reads it too (redesign 3.7c, C4). */
export function errorText(t: Translate, reason: string | null): string {
  if (reason !== null && (reason.startsWith('limit_') || reason === 'empty')) {
    return t(`csvImport.${reason}`);
  }
  return t('csvImport.failed');
}

/**
 * Profilo → Dati → Importa (redesign 3.6e). One island with four states (E6) in one card: File, Colonne,
 * Anteprima, then the result. A done step of the list goes back to it. The server plans the preview and the import (D19); this file holds only what the user picked.
 */
export function ImportView({
  locale,
  currency,
  messages,
}: {
  locale: AppLocale;
  currency: CurrencyCode;
  messages: ImportMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const env = useMemo(
    (): ImportEnv => ({
      t,
      count: (key, value, vars) => plural(t, locale, key, value, vars),
      locale,
      currency,
    }),
    [t, locale, currency],
  );
  return (
    <div className={styles.page}>
      <Crumb href={DATA_HREF} label={t('web.data.title')} />
      <AsyncSection
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <ImportFlow env={env} />
      </AsyncSection>
    </div>
  );
}

function ImportFlow({ env }: { env: ImportEnv }) {
  const { t } = env;
  const trpc = useTRPC();
  const router = useRouter();
  const finance = useFinanceInvalidation();
  const { profile } = useProfileInvalidation();
  const { data: start } = useSuspenseQuery(trpc.profile.import.start.queryOptions());
  const preview = useMutation(trpc.profile.import.preview.mutationOptions());
  const apply = useMutation(trpc.profile.import.confirm.mutationOptions());

  const [step, setStep] = useState<ImportStep>('file');
  const [file, setFile] = useState<LoadedImportFile | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [choices, setChoices] = useState<ImportChoices>(NO_CHOICES);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  // The answer of the last preview that succeeded. Not `preview.data`: a new `mutate` empties it while it runs.
  const [shown, setShown] = useState<ImportPreview | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const firstStep = useRef(true);

  // The heading of each step takes the focus when the step opens (Lessons: focus on open), and the card comes to
  // the top of the window: after «Importa» the page was left scrolled down, with the result above the viewport
  // (bug of the visual review). The card's `scroll-margin-top` keeps it clear of the sticky top bar.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect runs on each change of step.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    cardRef.current?.scrollIntoView({ block: 'start' });
  }, [step]);

  const strings = {
    close: t('common.close'),
    back: t('common.back'),
    cancel: t('common.cancel'),
    escHint: t('web.form.escHint'),
  };
  const cancel = () => router.push(DATA_HREF);

  const load = (name: string, text: string) => {
    const loaded = loadImportFile(name, text);
    if (!loaded.ok) {
      setError(errorText(t, loaded.error === 'empty' ? 'empty' : `limit_${loaded.error}`));
      return;
    }
    setError(null);
    setFile(loaded.file);
    setMapping(loaded.mapping);
    setChoices(NO_CHOICES);
    setShown(null);
    setStep('columns'); // E7
  };

  const runPreview = (nextChoices: ImportChoices, onFailed?: () => void) => {
    if (file === null || mapping === null) return;
    setError(null);
    preview.mutate(
      { text: file.text, mapping, matches: matchesOf(nextChoices) },
      {
        onSuccess: (result) => {
          setShown(result.preview);
          setStep('preview');
        },
        onError: (caught) => {
          onFailed?.();
          setError(errorText(t, reasonOf(caught)));
        },
      },
    );
  };

  /** A choice of «Valori nel file»: the preview plans again with it. A failed preview keeps the last choices. */
  const choose = (group: ImportChoiceGroup, key: string, target: ImportMatchTarget) => {
    const previous = choices;
    const next = { ...choices, [group]: { ...choices[group], [key]: target } };
    setChoices(next);
    runPreview(next, () => setChoices(previous));
  };

  const confirm = () => {
    if (file === null || mapping === null) return;
    setError(null);
    apply.mutate(
      { text: file.text, mapping, matches: matchesOf(choices) },
      {
        onSuccess: (result) => {
          setOutcome({
            imported: result.imported,
            duplicates: result.duplicates,
            errors: result.errors,
          });
          setStep('done');
          void Promise.all([finance(), profile()]);
        },
        onError: (caught) => setError(errorText(t, reasonOf(caught))),
      },
    );
  };

  const card = (body: ReactNode) => (
    <div ref={cardRef} className={styles.card}>
      {body}
    </div>
  );

  if (step === 'done' && outcome !== null) {
    return card(<ResultStep env={env} outcome={outcome} headingRef={headingRef} />);
  }

  const errorLine =
    error === null ? null : (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );

  if (step === 'preview' && shown !== null) {
    return card(
      <FormFrame
        title={t('csvImport.title')}
        submitLabel={t('csvImport.confirm', { count: shown.summary.imported })}
        onSubmit={confirm}
        onCancel={cancel}
        submitDisabled={shown.summary.imported === 0 || preview.isPending}
        busy={apply.isPending}
        strings={strings}
        headingRef={headingRef}
      >
        <StepList env={env} current="preview" onStep={setStep} />
        <PreviewStep
          env={env}
          preview={shown}
          choices={choices}
          busy={preview.isPending || apply.isPending}
          onChoose={choose}
        />
        {errorLine}
      </FormFrame>,
    );
  }

  if (step === 'columns' && file !== null && mapping !== null) {
    return card(
      <FormFrame
        title={t('csvImport.title')}
        submitLabel={t('csvImport.seePreview')}
        onSubmit={() => {
          setChoices(NO_CHOICES);
          runPreview(NO_CHOICES);
        }}
        onCancel={cancel}
        submitDisabled={mapping.columns.date === null || mapping.columns.amount === null}
        busy={preview.isPending}
        strings={strings}
        headingRef={headingRef}
      >
        <StepList env={env} current="columns" onStep={setStep} />
        <ColumnsStep
          env={env}
          file={file}
          mapping={mapping}
          accounts={start.accounts}
          onMapping={setMapping}
          onChangeFile={() => setStep('file')}
        />
        {errorLine}
      </FormFrame>,
    );
  }

  return card(
    <FormFrame
      title={t('csvImport.title')}
      submitLabel={t('common.continue')}
      onSubmit={() => setStep('columns')}
      onCancel={cancel}
      submitDisabled={file === null}
      strings={strings}
      headingRef={headingRef}
    >
      <StepList env={env} current="file" />
      <FileStep
        env={env}
        file={file}
        onLoad={load}
        onError={(reason) => setError(errorText(t, reason))}
      />
      {errorLine}
    </FormFrame>,
  );
}
