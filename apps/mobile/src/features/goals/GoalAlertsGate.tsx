import { type GoalSpan, type GoalView, goalReachedSpans } from '@saldo/core';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useDatabase } from '../../db/DatabaseProvider';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { usePeriod } from '../period/PeriodProvider';
import { goalAlertKey, pendingGoalAlerts } from './goalAlerts';

/**
 * The «raggiunto» notification of §5.14, once per goal, with the permission flow of the budget
 * alerts. The title is the goal's name; the body gives the target, how long the goal took and how
 * early it beat its deadline. With hidden amounts the body drops the target, as a lock-screen
 * banner is what hiding is for.
 */
export function GoalAlertsGate({ views }: { views: readonly GoalView[] }) {
  const { t } = useTranslation();
  const { kv } = useDatabase();
  const { hidden, format: money } = useHiddenMoney();
  const locale = useAppLocale();
  const settings = useSettings();
  const { today } = usePeriod();
  const currency = settings?.currency ?? 'EUR';

  useEffect(() => {
    const took = (span: GoalSpan): string =>
      span.unit === 'day'
        ? t('goals.tookDay', { count: span.count })
        : t('goals.tookMonth', { count: span.count });
    const early = (span: GoalSpan): string =>
      span.unit === 'day'
        ? t('goals.earlyDay', { count: span.count })
        : t('goals.earlyMonth', { count: span.count });
    const body = (view: GoalView): string => {
      const reachedOn = view.progress.reachedOn ?? today;
      const spans = goalReachedSpans(
        {
          // A goal view always has a start date (`goalViews`); the fallback only satisfies types.
          goalStartDate: view.account.goalStartDate ?? reachedOn,
          goalDeadline: view.account.goalDeadline ?? null,
        },
        reachedOn,
      );
      const amount = money(view.progress.target, currency, locale);
      if (spans.took === null) {
        return hidden ? t('goals.reachedBodyHidden') : t('goals.reachedBody', { amount });
      }
      if (spans.early === null) {
        const args = { amount, took: took(spans.took) };
        return hidden ? t('goals.reachedBodyInHidden', args) : t('goals.reachedBodyIn', args);
      }
      const args = { amount, took: took(spans.took), early: early(spans.early) };
      return hidden ? t('goals.reachedBodyEarlyHidden', args) : t('goals.reachedBodyEarly', args);
    };
    const pending = pendingGoalAlerts(views, kv);
    if (pending.length === 0) return;
    let cancelled = false;
    void (async () => {
      const permission = await Notifications.getPermissionsAsync();
      const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
      if (!granted || cancelled) return;
      for (const view of pending) {
        // Marked first: this effect re-runs on every write, and a second run must not find the
        // goal still pending while the first is awaiting the scheduler.
        kv.set(goalAlertKey(view.account.id), today);
        await Notifications.scheduleNotificationAsync({
          content: { title: view.account.name, body: body(view) },
          trigger: null,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [views, kv, t, hidden, money, currency, locale, today]);

  return null;
}
