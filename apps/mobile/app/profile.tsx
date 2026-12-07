import type { IconName } from '@saldo/ui';
import * as Application from 'expo-application';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { deleteAllAttachmentFiles } from '../src/attachments/localFiles';
import { useServer } from '../src/auth/ServerProvider';
import { Card } from '../src/components/Card';
import { ConfirmDialog } from '../src/components/ConfirmDialog';
import { ListRow } from '../src/components/ListRow';
import { Screen } from '../src/components/Screen';
import { BackButton } from '../src/components/ScreenHeader';
import { SectionLabel } from '../src/components/SectionLabel';
import { useToast } from '../src/components/Toast';
import { Toggle } from '../src/components/Toggle';
import { db } from '../src/db/client';
import { useDatabase } from '../src/db/DatabaseProvider';
import { seedDemoData } from '../src/db/demo';
import { useAccounts } from '../src/db/hooks';
import { runMaterialiser } from '../src/db/recurrenceService';
import { wipeDevice } from '../src/db/wipe';
import { usePeriod } from '../src/features/period/PeriodProvider';
import { initialsFrom } from '../src/features/profile/initials';
import { PROFILE_BACK } from '../src/features/profile/profileBack';
import { useProfileMenu } from '../src/features/profile/useProfileMenu';
import { startOver } from '../src/navigation/history';
import { Icon } from '../src/theme/Icon';
import { Text } from '../src/theme/Text';
import { useTheme } from '../src/theme/ThemeProvider';

/**
 * §6.8, redesign 3.6 (F2): one grouped list in one card, with a hint under an item and a count on the
 * trailing edge. Each item opens its own screen. The phone leaves out Passkey, Connettori and Admin (D7).
 */
export default function ProfileScreen() {
  const { user, disconnect } = useServer();
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { repos, kv } = useDatabase();
  const toast = useToast();
  const accounts = useAccounts();
  const { today, def } = usePeriod();
  const [lockEnabled, setLockEnabled] = useState(kv.get('appLockEnabled') === 'true');
  const [resetOpen, setResetOpen] = useState(false);

  const archived = accounts.filter((account) => account.archivedAt !== null).length;
  const menu = useProfileMenu();

  // A plain icon in a fixed column (redesign v2, mockup `menu`): the groups share one card, and the
  // icons line up down it.
  const lead = (name: IconName) => (
    <View style={{ width: theme.layout.iconBoxSmall, alignItems: 'center' }}>
      <Icon name={name} size={18} color={theme.palette.textMuted} />
    </View>
  );
  const count = (value: number) => (
    <Text color="textMuted" tabular>
      {String(value)}
    </Text>
  );
  const rows = { paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 };
  /** A group of the one menu card: its label inside the card, and a rule above every group but the first. */
  const group = (label: string | null, first = false) => (
    <>
      {first ? null : (
        <View
          style={{ height: 1, marginVertical: 6, backgroundColor: theme.palette.border }}
          accessibilityElementsHidden
        />
      )}
      {label === null ? null : (
        <View style={{ paddingTop: 8, paddingBottom: 2 }}>
          <SectionLabel>{label}</SectionLabel>
        </View>
      )}
    </>
  );
  return (
    <Screen refreshable>
      {/* Plain disc (F3): Home, Transazioni and Statistiche all open Profilo. */}
      <BackButton />
      <Text size="display" weight="semibold" tracking="tighter">
        {t('profile.title')}
      </Text>

      {user === null ? null : (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} testID="profile-who">
          <View
            style={{
              width: theme.layout.iconBoxLarge,
              height: theme.layout.iconBoxLarge,
              borderRadius: theme.layout.iconBoxLarge / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.palette.raised,
            }}
          >
            <Text size="title" weight="semibold">
              {initialsFrom(user.displayName)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="semibold" numberOfLines={1}>
              {user.displayName}
            </Text>
            <Text color="textMuted" numberOfLines={1}>
              {user.email}
            </Text>
          </View>
        </Card>
      )}

      {/* One card for every group (redesign v2, mockup `menu`), each label inside it. */}
      <Card padded={false}>
        <View style={rows}>
          {group(t('profile.groupAccount'), true)}
          <ListRow
            title={t('profile.server')}
            subtitle={user?.displayName ?? t('sync.notConnected')}
            leading={lead('server')}
            onPress={() => router.push({ pathname: '/profile/server', params: PROFILE_BACK })}
            testID="profile-server"
            chevron
          />
          <ListRow
            title={t('settings.preferences')}
            subtitle={menu.preferencesHint}
            leading={lead('sliders')}
            onPress={() => router.push('/profile/preferences')}
            testID="profile-preferences"
            chevron
          />
          <ListRow
            title={t('profile.permissions')}
            leading={lead('bell')}
            onPress={() => router.push({ pathname: '/profile/permissions', params: PROFILE_BACK })}
            testID="profile-permissions"
            chevron
          />
          <ListRow
            title={t('profile.appLock')}
            leading={lead('key')}
            testID="profile-app-lock"
            trailing={
              <Toggle
                value={lockEnabled}
                onChange={(next) => {
                  setLockEnabled(next);
                  kv.set('appLockEnabled', next ? 'true' : 'false');
                }}
                accessibilityLabel={t('profile.appLock')}
              />
            }
          />
          {group(t('profile.groupOrganise'))}
          <ListRow
            title={t('categories.title')}
            leading={lead('grid')}
            trailing={count(menu.categories)}
            onPress={() => router.push('/settings/categories')}
            testID="profile-categories"
            chevron
          />
          <ListRow
            title={t('tags.title')}
            leading={lead('tag')}
            trailing={count(menu.tags)}
            onPress={() => router.push('/settings/tags')}
            testID="profile-tags"
            chevron
          />
          <ListRow
            title={t('budgets.title')}
            leading={lead('target')}
            trailing={count(menu.budgets)}
            onPress={() => router.push({ pathname: '/budgets', params: PROFILE_BACK })}
            testID="profile-budgets"
            chevron
          />
          <ListRow
            title={t('recurrence.title')}
            subtitle={t('profile.hintRecurrences', { count: menu.recurrences })}
            leading={lead('repeat')}
            trailing={count(menu.recurrences)}
            onPress={() => router.push({ pathname: '/recurrences', params: PROFILE_BACK })}
            testID="profile-recurrences"
            chevron
          />
          <ListRow
            title={t('goals.title')}
            leading={lead('piggy')}
            trailing={count(menu.goals)}
            onPress={() => router.push({ pathname: '/goals', params: PROFILE_BACK })}
            testID="profile-goals"
            chevron
          />
          <ListRow
            title={t('profile.archivedAccounts')}
            leading={lead('archive')}
            trailing={count(archived)}
            onPress={() =>
              router.push({ pathname: '/settings/archived-accounts', params: PROFILE_BACK })
            }
            testID="profile-archived-accounts"
            chevron
          />
          {group(t('profile.groupConnections'))}
          <ListRow
            title={t('profile.importCsv')}
            leading={lead('upload')}
            onPress={() => router.push('/profile/import')}
            testID="profile-import"
            chevron
          />
          <ListRow
            title={t('profile.exportData')}
            leading={lead('download')}
            onPress={() => router.push({ pathname: '/profile/export', params: PROFILE_BACK })}
            testID="profile-export"
            chevron
          />
          <ListRow
            title={t('profile.restoreBackup')}
            subtitle={t('io.restoreHint')}
            leading={lead('inbox')}
            onPress={() => router.push({ pathname: '/profile/restore', params: PROFILE_BACK })}
            testID="profile-restore"
            chevron
          />
          <ListRow
            title={t('profile.deleteAllData')}
            leading={lead('trash')}
            onPress={() => router.push({ pathname: '/profile/delete-data', params: PROFILE_BACK })}
            testID="profile-delete-data"
            chevron
          />
          {group(null)}
          <ListRow
            title={t('guide.title')}
            leading={lead('info')}
            onPress={() => router.push('/guide')}
            testID="profile-guide"
            chevron
          />
          <ListRow
            title={t('settings.reviewOnboarding')}
            leading={lead('wrench')}
            onPress={() => router.push('/period')}
            testID="profile-review-setup"
            chevron
          />
        </View>
      </Card>

      {__DEV__ ? (
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 }}>
            <ListRow
              title={t('dev.loadDemo')}
              leading={lead('zap')}
              onPress={() => {
                seedDemoData(repos, { today, def, translate: (key) => t(`seed.${key}`) });
                runMaterialiser(db, repos, today, def);
                toast.show(t('dev.demoLoaded'));
              }}
            />
            <ListRow
              title={t('dev.resetDevice')}
              leading={lead('trash')}
              onPress={() => setResetOpen(true)}
            />
          </View>
        </Card>
      ) : null}

      <ConfirmDialog
        visible={resetOpen}
        title={t('dev.resetTitle')}
        body={t('dev.resetBody')}
        confirmLabel={t('dev.resetConfirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          setResetOpen(false);
          void (async () => {
            /**
             * Sign out **first**, while the session still exists: the token has to be handed back
             * to the server, and the scheduler has to stop before the rows under it disappear.
             * Then the bytes, then the rows — and the boot router takes it from there, because a
             * database with no settings row is what onboarding means (§6.29).
             */
            await disconnect();
            deleteAllAttachmentFiles();
            wipeDevice(db);
            startOver(router, '/');
          })();
        }}
        onCancel={() => setResetOpen(false)}
      />

      <Text size="caption" color="textFaint">
        {t('profile.version', { version: Application.nativeApplicationVersion ?? '0.1.0' })}
      </Text>
    </Screen>
  );
}
