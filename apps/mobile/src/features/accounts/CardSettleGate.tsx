import {
  type Account,
  addDays,
  type CardSettlePrompt,
  cardSettlePrompts,
  creditSettlementDraft,
  type LocalDate,
  needsCardSettleChoice,
  todayLocal,
} from '@saldo/core';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../components/Toast';
import { useDatabase } from '../../db/DatabaseProvider';
import { useAccountsQuery, useSettings, useTransactionsInRangeQuery } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { enterTabs } from '../../navigation/history';
import { CardSettleSheet } from './CardSettleSheet';
import { markAsked, readAsked } from './cardSettleAsked';
import { clearCardSettleRequest, useCardSettleRequest } from './cardSettleRequests';
import { SETTLEMENT_LOOKAHEAD_DAYS, settleDescriptionValues, settlementParams } from './settlement';

/** The routes of the four tabs. A pushed screen never gets a sheet over it (C2). */
const TAB_PATHS: ReadonlySet<string> = new Set(['/', '/transactions', '/stats', '/accounts']);

/**
 * The screens that may hold unsaved input: the transaction screens, the forms that create or edit an account, a
 * budget, a category, a goal, a tag or a recurrence, and the profile flows with fields or steps. A tapped reminder
 * never closes them to show the prompt: it pushes the card detail over them, as before the prompt existed.
 */
const FORM_PATHS: readonly RegExp[] = [
  /^\/transaction\//,
  /^\/account\/(new$|edit\/)/,
  /^\/budget\//,
  /^\/(category|goal|tag)\/(new$|edit\/)/,
  /^\/recurrence\//,
  /^\/profile\/(import|restore|delete-data|server)$/,
];

function isFormPath(pathname: string): boolean {
  return FORM_PATHS.some((pattern) => pattern.test(pathname));
}

/**
 * How long a tab must stay on screen, with no recap or intro, before a sheet opens. A modal screen (the «Salda
 * carta» form) or the intro is still animating away at that moment, and iOS drops a `Modal` presented over a
 * dismissing one.
 */
const TAB_SETTLE_MS = 600;

/** The latest a dismissal can take. Past it the gate moves on, so a lost `onDismiss` cannot jam it. */
const DISMISS_FALLBACK_MS = 1000;

/** How long the gate waits for the «Salda carta» form to take the screen before it may ask again. */
const PUSH_HOLD_MS = 3000;

type Shown =
  | { kind: 'ask' }
  | {
      kind: 'prompt';
      prompt: CardSettlePrompt;
      card: Account;
      paymentName: string | null;
    };

/**
 * The card settle prompt (§5.3, spec 2026-12-10-card-settle-prompt). On a credit card's charge day and the two
 * days after it, the first time a tab is on screen, it asks whether to record the payment of the statement: one
 * card at a time, in the order of the accounts list (C6). Before the first prompt it asks once whether to ask at
 * all (C8). A tapped charge-day reminder reaches it through `cardSettleRequests` (C5).
 *
 * Mounted in the tabs layout after `IntroGate`, and held while the recap or the intro is on screen (`blocked`).
 * «Registra il saldo» opens the «Salda carta» form; nothing is written until the user saves it (U3).
 */
export function CardSettleGate({ blocked }: { blocked: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const locale = useAppLocale();
  const { kv, repos } = useDatabase();
  const settings = useSettings();
  const { today, foreground } = useForeground();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(
    '1970-01-01',
    addDays(today, SETTLEMENT_LOOKAHEAD_DAYS),
  );
  const pathname = usePathname();
  const onTabRoute = TAB_PATHS.has(pathname);
  // Started again on every return to the foreground: the lock can replace the tabs in that moment (`startOver`).
  const onTab = useSettled(onTabRoute && !blocked, TAB_SETTLE_MS, foreground);
  const request = useCardSettleRequest();
  const [shown, setShown] = useState<Shown | null>(null);
  const [visible, setVisible] = useState(false);
  const afterDismiss = useRef<(() => void) | null>(null);
  const fallback = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True from an answer until the sheet has gone: a second tap, or a late `onDismiss`, does nothing.
  const closing = useRef(false);
  // The request the gate went back to the tabs for, so it does so once.
  const returningFor = useRef<string | null>(null);
  // The ask comes once per launch at most, even if the settings row is slow to show the answer.
  const askedChoice = useRef(false);
  // After «Registra il saldo», until the form has taken the screen: the route is still a tab for a moment, and the
  // next card must wait for the user to come back (C6).
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    if (!onTabRoute) {
      setHeld(false);
      return;
    }
    const timer = setTimeout(() => setHeld(false), PUSH_HOLD_MS);
    return () => clearTimeout(timer);
  }, [held, onTabRoute]);
  const loaded = accountsLoaded && rowsLoaded && settings !== null;

  const open = useCallback((next: Shown) => {
    setShown(next);
    setVisible(true);
  }, []);

  const promptFor = useCallback(
    (prompt: CardSettlePrompt): Shown | null => {
      const card = accounts.find((account) => account.id === prompt.accountId);
      if (card === undefined) return null;
      const payment = prompt.payment;
      const paymentName =
        payment === null
          ? null
          : (accounts.find((account) => account.id === payment.accountId)?.name ?? null);
      return { kind: 'prompt', prompt, card, paymentName };
    },
    [accounts],
  );

  useEffect(() => {
    if (!loaded || settings === null || blocked || held || shown !== null) return;
    if (request !== null) {
      const prompt =
        settings.cardSettlePrompt === true
          ? cardSettlePrompts(accounts, rows, today, {}).find(
              (candidate) => candidate.accountId === request,
            )
          : undefined;
      const next = prompt === undefined ? null : promptFor(prompt);
      if (next === null || (!onTabRoute && isFormPath(pathname))) {
        // Paid, out of its window, the setting is off, or a form is open: the tap opens the card detail, as before.
        returningFor.current = null;
        clearCardSettleRequest();
        router.push({ pathname: '/account/[id]', params: { id: request } });
        return;
      }
      if (!onTabRoute) {
        // iOS restored a pushed screen: back to the tabs, where the prompt may open.
        if (returningFor.current !== request) {
          returningFor.current = request;
          enterTabs(router);
        }
        return;
      }
      if (!onTab) return;
      returningFor.current = null;
      clearCardSettleRequest();
      open(next);
      return;
    }
    if (!onTab) return;
    if (!askedChoice.current && needsCardSettleChoice(settings, accounts)) {
      askedChoice.current = true;
      open({ kind: 'ask' });
      return;
    }
    if (settings.cardSettlePrompt !== true) return;
    for (const prompt of cardSettlePrompts(accounts, rows, today, readAsked(kv))) {
      const next = promptFor(prompt);
      if (next === null) continue;
      open(next);
      return;
    }
  }, [
    loaded,
    settings,
    blocked,
    held,
    shown,
    request,
    onTab,
    onTabRoute,
    pathname,
    accounts,
    rows,
    today,
    kv,
    router,
    open,
    promptFor,
  ]);

  // A tap on the reminder of the card already on screen asks nothing new.
  useEffect(() => {
    if (shown?.kind === 'prompt' && request === shown.prompt.accountId) clearCardSettleRequest();
  }, [shown, request]);

  useEffect(
    () => () => {
      if (fallback.current !== null) clearTimeout(fallback.current);
    },
    [],
  );

  const onDismissed = useCallback(() => {
    if (!closing.current) return;
    closing.current = false;
    if (fallback.current !== null) clearTimeout(fallback.current);
    fallback.current = null;
    const then = afterDismiss.current;
    afterDismiss.current = null;
    setShown(null);
    then?.();
  }, []);

  /** Closes the sheet; `then` runs once it has gone, so a pushed form or the next sheet never meets it. */
  const close = (then: () => void) => {
    if (closing.current) return;
    closing.current = true;
    afterDismiss.current = then;
    setVisible(false);
    if (fallback.current !== null) clearTimeout(fallback.current);
    fallback.current = setTimeout(onDismissed, DISMISS_FALLBACK_MS);
  };

  if (shown === null) return null;

  if (shown.kind === 'ask') {
    return (
      <ConfirmDialog
        visible={visible}
        title={t('accounts.settleAskTitle')}
        body={t('accounts.settleAskBody')}
        confirmLabel={t('accounts.settleAskYes')}
        cancelLabel={t('accounts.settleAskNo')}
        confirmTestID="card-settle-ask-yes"
        cancelTestID="card-settle-ask-no"
        onConfirm={() => {
          repos.settings.update({ cardSettlePrompt: true });
          close(() => {});
        }}
        onCancel={() => {
          // «No, grazie», the overlay and back all answer no (C8).
          repos.settings.update({ cardSettlePrompt: false });
          close(() => toast.show(t('accounts.settleAskOffToast')));
        }}
        onDismissed={onDismissed}
      />
    );
  }

  const { prompt, card } = shown;
  return (
    <CardSettleSheet
      visible={visible}
      prompt={prompt}
      card={card}
      paymentName={shown.paymentName}
      currency={settings?.currency ?? 'EUR'}
      locale={locale}
      onConfirm={() => {
        if (closing.current) return;
        markAsked(kv, prompt.key, today);
        const draft = creditSettlementDraft(card, accounts, rows, today);
        const params = settlementParams(
          draft,
          t(
            'accounts.settleDescription',
            settleDescriptionValues(card.name, draft.statementDate, locale),
          ),
        );
        close(() => {
          setHeld(true);
          router.push({ pathname: '/transaction/new', params });
        });
      }}
      onLater={() => {
        if (closing.current) return;
        markAsked(kv, prompt.key, today);
        // Another card's sheet opens next and would hide the toast: only the last «Non ora» of the run shows it.
        const more = cardSettlePrompts(accounts, rows, today, readAsked(kv)).some((next) =>
          accounts.some((account) => account.id === next.accountId),
        );
        const message =
          prompt.day === 0
            ? t('accounts.settlePromptLaterToast0')
            : prompt.day === 1
              ? t('accounts.settlePromptLaterToast1')
              : t('accounts.settlePromptLaterToast2');
        close(() => {
          if (!more) toast.show(message);
        });
      }}
      onDismissed={onDismissed}
    />
  );
}

/**
 * Today, read again whenever the app comes back to the foreground (an app left open overnight asks on the new day),
 * and a counter of those returns.
 */
function useForeground(): { today: LocalDate; foreground: number } {
  const [today, setToday] = useState(() => todayLocal());
  const [foreground, setForeground] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status !== 'active') return;
      setToday(todayLocal());
      setForeground((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);
  return { today, foreground };
}

/** True once `flag` has stayed true for `ms`. A new `epoch` starts the wait again. */
function useSettled(flag: boolean, ms: number, epoch: number): boolean {
  const [settled, setSettled] = useState<number | null>(null);
  useEffect(() => {
    setSettled(null);
    if (!flag) return;
    const timer = setTimeout(() => setSettled(epoch), ms);
    return () => clearTimeout(timer);
  }, [flag, ms, epoch]);
  // Compared with the epoch, so the render that brings a new one is already unsettled.
  return flag && settled === epoch;
}
