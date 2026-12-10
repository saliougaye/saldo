import { Tabs } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TabBar } from '../../src/components/TabBar';
import { CardRemindersGate } from '../../src/features/accounts/CardRemindersGate';
import { CardSettleGate } from '../../src/features/accounts/CardSettleGate';
import { useLeaveWhenDataGone } from '../../src/features/deleteData/useLeaveWhenDataGone';
import { IntroGate } from '../../src/features/guide/IntroGate';
import { useAppLock } from '../../src/features/lock/useAppLock';
import { PeriodRecapGate } from '../../src/features/recap/PeriodRecapGate';
import { useNotificationRoutes } from '../../src/navigation/useNotificationRoutes';

export default function TabsLayout() {
  const { t } = useTranslation();
  const [recapBusy, setRecapBusy] = useState(true);
  const [introBusy, setIntroBusy] = useState(true);
  useAppLock();
  useLeaveWhenDataGone();
  useNotificationRoutes();
  return (
    <>
      {/* Here rather than on Home: the reminders follow every write, whichever screen made it. */}
      <CardRemindersGate />
      {/* The recap of the period that just closed (§5.15), over whichever tab opens first. */}
      <PeriodRecapGate onBusyChange={setRecapBusy} />
      {/* The first-run intro (§6.40), after the recap when both are due. */}
      <IntroGate blocked={recapBusy} onBusyChange={setIntroBusy} />
      {/* The card settle prompt (§5.3), after the recap and the intro, only over a tab. */}
      <CardSettleGate blocked={recapBusy || introBusy} />
      <Tabs
        screenOptions={{ headerShown: false }}
        // Four tabs and no button (redesign v2, every phone mockup): Home and Transactions add through their
        // add bar, and the add sheet's «Trasf.» opens the full form.
        tabBar={(props) => (
          <TabBar {...props} label={(name) => t(`tabs.${name === 'index' ? 'home' : name}`)} />
        )}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
        <Tabs.Screen name="transactions" options={{ title: t('tabs.transactions') }} />
        <Tabs.Screen name="stats" options={{ title: t('tabs.stats') }} />
        <Tabs.Screen name="accounts" options={{ title: t('tabs.accounts') }} />
      </Tabs>
    </>
  );
}
