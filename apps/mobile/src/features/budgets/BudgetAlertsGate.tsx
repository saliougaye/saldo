import type { BudgetView } from '@saldo/core';
import * as Notifications from 'expo-notifications';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useDatabase } from '../../db/DatabaseProvider';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { alertKey, type BudgetAlert, pendingBudgetAlerts } from './budgetAlerts';

/**
 * Sends the local notifications of §5.8 when a budget crosses its threshold, once per budget per
 * period. The period is marked as alerted only after the notification is scheduled, so a failure
 * leaves the budget eligible to alert again rather than silently swallowing it.
 *
 * The title names the budget; the body says what is left and for how many days. With hidden
 * amounts the body drops the figure rather than showing the mask, since the figure is its point.
 */
export function BudgetAlertsGate({
  views,
  children,
}: {
  views: readonly BudgetView[];
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { kv } = useDatabase();
  const { hidden, format: money } = useHiddenMoney();
  const locale = useAppLocale();
  const settings = useSettings();
  const currency = settings?.currency ?? 'EUR';

  useEffect(() => {
    const body = (alert: BudgetAlert): string => {
      const count = alert.daysLeft;
      if (!hidden && alert.over > 0) {
        return t('budgets.alertBodyOver', { amount: money(alert.over, currency, locale), count });
      }
      if (!hidden && alert.remaining > 0) {
        return t('budgets.alertBody', {
          pct: alert.percent,
          amount: money(alert.remaining, currency, locale),
          count,
        });
      }
      return t('budgets.alertBodyHidden', { pct: alert.percent, count });
    };

    const alerts = pendingBudgetAlerts(views, kv);
    if (alerts.length === 0) return;
    let cancelled = false;

    void (async () => {
      const permission = await Notifications.getPermissionsAsync();
      const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
      if (!granted || cancelled) return;
      for (const alert of alerts) {
        await Notifications.scheduleNotificationAsync({
          content: { title: t('budgets.alertTitle', { name: alert.name }), body: body(alert) },
          trigger: null,
        });
        const view = views.find((candidate) => candidate.budget.id === alert.budgetId);
        if (view !== undefined) kv.set(alertKey(alert.budgetId), view.range.start);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [views, kv, t, hidden, money, currency, locale]);

  return <>{children}</>;
}
