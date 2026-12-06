'use client';

import {
  type AccountType,
  accountNameForType,
  amountBufferToMinor,
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunAccountType,
  type FirstRunPath,
  type FirstRunStep,
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  firstRunSummary,
  getCurrency,
  type ImportMapping,
  type LocalDate,
  minorToAmountBuffer,
  nextFirstRunStep,
  type PeriodKind,
  PICKABLE_SEED_CATEGORIES,
  previousFirstRunStep,
  sanitizeAmountInput,
} from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTRPC } from '../../src/client/trpc';
import { type LoadedImportFile, loadImportFile } from '../../src/features/import/importFile';
import { reasonOf } from '../../src/features/transactions/useTransactionForm';
import type { OnboardingMessages } from '../../src/i18n/onboardingMessages';
import type { InstanceInfo } from '../../src/server/instance';
import type { FirstRunImportPreview } from '../../src/server/write/onboarding';
import { BackButton, InlineError, StepDots } from '../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../src/ui/auth/AuthSplit';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { errorText, type ImportEnv } from '../(app)/profile/import/ImportView';
import { BalancesStep, ImportFileStep, type ImportStage } from './FirstRunImport';
import { FirstRunPreview } from './FirstRunPreview';
import {
  AccountStep,
  BalanceStep,
  CategoriesStep,
  type CurrencyOption,
  CurrencySelect,
  CycleDayStep,
  DoneStep,
  PeriodStep,
  StartStep,
  StepHeading,
} from './FirstRunSteps';

/** The browser's zone (§17.1.5), read when the user sends, never during a render. */
function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

interface Props {
  instance: InstanceInfo;
  locale: AppLocale;
  /** The server's «today» in the instance's zone: the user has no zone yet. */
  today: LocalDate;
  currencies: readonly CurrencyOption[];
  messages: OnboardingMessages;
}

/**
 * The web first run (redesign 3.7, E7–E13). The steps come from core (`firstRunSteps`, platform `'web'`); the
 * right column is the Home preview (`firstRunSummary`). The step before «Tutto pronto» writes through
 * `onboarding.finish`, in one transaction (A2, E13). No query: the page prefetches nothing (C10).
 */
export function FirstRunFlow({ instance, locale, today, currencies, messages }: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const trpc = useTRPC();
  const importPreview = useMutation(trpc.onboarding.importPreview.mutationOptions());
  const finish = useMutation(trpc.onboarding.finish.mutationOptions());
  const defaultName = useCallback(
    (type: AccountType) => t(`accounts.namePlaceholder.${type}`),
    [t],
  );

  const [path, setPath] = useState<FirstRunPath>('fresh');
  const [step, setStep] = useState<FirstRunStep>('start');
  const [periodKind, setPeriodKind] = useState<PeriodKind>(FIRST_RUN_DEFAULTS.periodKind);
  const [cycleStartDay, setCycleStartDay] = useState(FIRST_RUN_DEFAULTS.cycleStartDay);
  const [currency, setCurrency] = useState<CurrencyCode>(FIRST_RUN_DEFAULTS.currency);
  const [accountType, setAccountType] = useState<FirstRunAccountType>(
    FIRST_RUN_DEFAULTS.accountType,
  );
  const [accountName, setAccountName] = useState(() => defaultName(FIRST_RUN_DEFAULTS.accountType));
  const [balanceBuffer, setBalanceBuffer] = useState('');
  const [selected, setSelected] = useState<readonly string[]>(
    FIRST_RUN_DEFAULTS.selectedCategoryKeys,
  );
  const [restoreAsked, setRestoreAsked] = useState(false);
  const [importStage, setImportStage] = useState<ImportStage>('file');
  const [file, setFile] = useState<LoadedImportFile | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [preview, setPreview] = useState<FirstRunImportPreview | null>(null);
  const [balances, setBalances] = useState<Readonly<Record<string, string>>>({});
  const [imported, setImported] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const steps = useMemo(
    () => firstRunSteps({ platform: 'web', path, periodKind }),
    [path, periodKind],
  );
  const position = firstRunStepPosition(steps, step);
  const action = firstRunStepAction(steps, step);
  const busy = importPreview.isPending || finish.isPending;
  const { minorDigits } = getCurrency(currency);
  const env = useMemo(
    (): ImportEnv => ({
      t,
      count: (key, value, vars) => plural(t, locale, key, value, vars),
      locale,
      currency,
    }),
    [t, locale, currency],
  );
  const summary = firstRunSummary({
    periodKind,
    cycleStartDay,
    today,
    accountName,
    accountType,
    openingBalance: amountBufferToMinor(balanceBuffer, minorDigits),
    selectedCategoryKeys: selected,
    defaultName,
  });

  // The heading of each step and of each stage of the file step takes the focus (lesson «focus on the step
  // heading»). Not on the first render: the page has just loaded.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step and the stage are the trigger, not a read.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step, importStage]);
  // An error takes the focus when it shows (E18).
  useEffect(() => {
    if (error !== null) errorRef.current?.focus();
  }, [error]);

  const go = (next: FirstRunStep | null) => {
    if (next === null) return;
    setError(null);
    setStep(next);
  };

  const choosePath = (next: FirstRunPath) => {
    setPath(next);
    setRestoreAsked(false);
    setError(null);
    setStep('period');
  };

  const canGoBack = step === 'importFile' || previousFirstRunStep(steps, step) !== null;
  const back = () => {
    if (busy) return;
    setError(null);
    if (step === 'importFile' && importStage !== 'file') {
      setImportStage(importStage === 'preview' ? 'columns' : 'file');
      return;
    }
    go(previousFirstRunStep(steps, step));
  };

  /** A refused write (C4): another device finished first, or a reason to show. */
  const failed = (reason: string | null) => {
    if (reason === 'alreadyOnboarded') {
      router.replace('/home');
      return;
    }
    setError(path === 'import' ? errorText(t, reason) : t('web.form.error_unexpected'));
  };

  const changeCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    // The figure keeps only the decimals the new currency has: the server refuses a buffer its field could not type.
    const { minorDigits: digits } = getCurrency(next);
    setBalanceBuffer((buffer) => sanitizeAmountInput(buffer, digits, { allowNegative: true }));
    // A preview in the old currency counts the wrong rows: plan again from «Colonne». The balances of the import
    // path go with it: they were typed, or filled from the history, in the old currency's decimals.
    setPreview(null);
    setBalances({});
    setImportStage((stage) => (stage === 'preview' ? 'columns' : stage));
  };

  const load = (name: string, text: string) => {
    const loaded = loadImportFile(name, text);
    if (!loaded.ok) {
      setError(errorText(t, loaded.error === 'empty' ? 'empty' : `limit_${loaded.error}`));
      return;
    }
    setError(null);
    setFile(loaded.file);
    setMapping(loaded.mapping);
    setPreview(null);
    setImportStage('columns'); // 3.6e E7: a good file opens «Colonne» at once.
  };

  const runPreview = () => {
    if (file === null || mapping === null) return;
    setError(null);
    importPreview.mutate(
      { currency, timeZone: browserTimeZone(), text: file.text, mapping },
      {
        onSuccess: (result) => {
          setPreview(result.preview);
          setImportStage('preview');
        },
        onError: (caught) => failed(reasonOf(caught)),
      },
    );
  };

  const openBalances = (shown: FirstRunImportPreview) => {
    // A balance typed before a step back stays; a new account starts at what its history adds up to (C3).
    setBalances((current) =>
      Object.fromEntries(
        shown.balances.map((row) => [
          row.name,
          current[row.name] ?? minorToAmountBuffer(row.imported, minorDigits),
        ]),
      ),
    );
    go(nextFirstRunStep(steps, step));
  };

  const finishRun = () => {
    const common = { periodKind, cycleStartDay, currency, timeZone: browserTimeZone() };
    const onSuccess = (result: { imported: number }) => {
      setImported(result.imported);
      go(nextFirstRunStep(steps, step));
    };
    const onError = (caught: unknown) => failed(reasonOf(caught));
    setError(null);
    if (path === 'fresh') {
      finish.mutate(
        {
          path: 'fresh',
          ...common,
          accountName,
          accountType,
          balanceBuffer,
          // In the grid's order, not the order they were tapped in.
          selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey).filter(
            (key) => selected.includes(key),
          ),
        },
        { onSuccess, onError },
      );
      return;
    }
    if (file === null || mapping === null) return;
    finish.mutate(
      {
        path: 'import',
        ...common,
        text: file.text,
        mapping,
        balances: Object.entries(balances).map(([name, buffer]) => ({ name, buffer })),
      },
      { onSuccess, onError },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (action === 'home') {
      router.replace('/home');
      return;
    }
    if (action === 'finish') {
      finishRun();
      return;
    }
    if (step === 'importFile') {
      if (importStage === 'file') {
        if (file !== null) setImportStage('columns');
      } else if (importStage === 'columns') {
        runPreview();
      } else if (preview !== null) {
        openBalances(preview);
      }
      return;
    }
    go(nextFirstRunStep(steps, step));
  };

  const submitLabel =
    action === 'home'
      ? t('onboarding.goHome')
      : action === 'finish'
        ? t('common.start')
        : step === 'importFile' && importStage === 'columns'
          ? t('csvImport.seePreview')
          : t('common.continue');
  const submitDisabled =
    step === 'importFile' &&
    (importStage === 'file'
      ? file === null
      : importStage === 'columns'
        ? mapping === null || mapping.columns.date === null || mapping.columns.amount === null
        : preview === null || preview.summary.imported === 0);

  const heading = (title: string, body?: string) => (
    <StepHeading title={title} body={body} headingRef={headingRef} />
  );
  const range = {
    start: formatDayMonth(summary.range.start, locale),
    end: formatDayMonth(summary.range.end, locale),
  };

  let content: ReactNode;
  switch (step) {
    case 'start':
      content = (
        <StartStep
          t={t}
          heading={heading(t('onboarding.startTitle'), t('onboarding.startBody'))}
          restoreAsked={restoreAsked}
          onChoose={choosePath}
          onRestore={() => setRestoreAsked(true)}
        />
      );
      break;
    case 'period':
      content = (
        <PeriodStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.periodTitle'), t('onboarding.periodBody'))}
          periodKind={periodKind}
          cycleStartDay={cycleStartDay}
          today={today}
          onKind={setPeriodKind}
        />
      );
      break;
    case 'cycleDay':
      content = (
        <CycleDayStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.cycleTitle'), t('onboarding.cycleBody'))}
          cycleStartDay={cycleStartDay}
          today={today}
          onDay={setCycleStartDay}
        />
      );
      break;
    case 'account':
      content = (
        <AccountStep
          t={t}
          heading={heading(t('onboarding.accountTitle'), t('onboarding.accountBody'))}
          accountType={accountType}
          accountName={accountName}
          defaultName={defaultName(accountType)}
          onType={(type) => {
            setAccountName((name) =>
              accountNameForType({ name, from: accountType, to: type, defaultName }),
            );
            setAccountType(type);
          }}
          onName={setAccountName}
        />
      );
      break;
    case 'balance':
      content = (
        <BalanceStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.balanceTitle'), t('onboarding.balanceBody'))}
          currency={currency}
          currencies={currencies}
          buffer={balanceBuffer}
          onBuffer={setBalanceBuffer}
          onCurrency={changeCurrency}
        />
      );
      break;
    case 'categories':
      content = (
        <CategoriesStep
          t={t}
          heading={heading(t('onboarding.categoriesTitle'), t('onboarding.categoriesBody'))}
          selected={selected}
          onToggle={(key) =>
            setSelected((current) =>
              current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
            )
          }
        />
      );
      break;
    case 'importCurrency':
      content = (
        <>
          {heading(t('onboarding.importCurrencyTitle'), t('onboarding.importCurrencyBody'))}
          <CurrencySelect
            t={t}
            currencies={currencies}
            currency={currency}
            onCurrency={changeCurrency}
          />
        </>
      );
      break;
    case 'importFile':
      content = (
        <ImportFileStep
          env={env}
          heading={heading(t('onboarding.importFileTitle'), t('onboarding.importFileBody'))}
          stage={importStage}
          file={file}
          mapping={mapping}
          preview={preview}
          busy={busy}
          onLoad={load}
          onError={(reason) => setError(errorText(t, reason))}
          onMapping={setMapping}
          onChangeFile={() => setImportStage('file')}
        />
      );
      break;
    case 'importBalances':
      content = (
        <BalancesStep
          env={env}
          heading={heading(t('onboarding.importBalancesTitle'), t('onboarding.importBalancesBody'))}
          rows={preview?.balances ?? []}
          balances={balances}
          onBalance={(name, buffer) => setBalances((current) => ({ ...current, [name]: buffer }))}
        />
      );
      break;
    case 'done':
      content = (
        <DoneStep
          heading={heading(
            t('onboarding.doneTitle'),
            path === 'fresh'
              ? plural(t, locale, 'onboarding.doneBody', summary.categoryCount, {
                  account: summary.account.name,
                  amount: formatMoney(summary.account.balance, currency, locale),
                  ...range,
                })
              : plural(t, locale, 'onboarding.doneImportBody', imported, range),
          )}
        />
      );
      break;
    case 'permissions':
      // A phone step: `firstRunSteps` never gives it to the web.
      content = null;
      break;
  }

  return (
    <AuthSplit
      instance={instance}
      back={canGoBack ? <BackButton label={t('common.back')} onClick={back} /> : undefined}
      aside={
        <FirstRunPreview
          t={t}
          locale={locale}
          currency={currency}
          today={today}
          summary={summary}
          withAccount={path === 'fresh'}
        />
      }
      asideNarrow="above"
    >
      {position === null ? null : (
        <StepDots
          position={position}
          label={t('onboarding.step', { current: position.current, total: position.total })}
        />
      )}
      {/* One form, so Enter in a field is the big button of the step. */}
      <form className={kit.form} onSubmit={submit}>
        {content}
        {error === null ? null : <InlineError ref={errorRef} body={error} />}
        {step === 'start' ? null : (
          <Button
            type="submit"
            busy={busy}
            busyLabel={t('common.loading')}
            disabled={submitDisabled}
          >
            {submitLabel}
          </Button>
        )}
      </form>
    </AuthSplit>
  );
}
