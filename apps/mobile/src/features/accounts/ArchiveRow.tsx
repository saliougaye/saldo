import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * «Archivio» at the foot of Conti (redesign 3.4, mockup `.arch`): the archived accounts and the closed goals, one
 * bordered row with the count. Hidden when the archive is empty.
 */
export function ArchiveRow({ count, onPress }: { count: number; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <Pressable
      testID="accounts-archive"
      accessibilityRole="button"
      accessibilityLabel={`${t('accounts.archiveTitle')}, ${t('accounts.archiveCount', { count })}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: theme.layout.minHitTarget + 4,
        paddingHorizontal: theme.layout.cardPadding,
        borderRadius: theme.radii.card,
        borderWidth: 1,
        borderColor: theme.palette.border,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name="archive" size={16} color={theme.palette.textMuted} />
      <Text color="textMuted" style={{ flex: 1 }}>
        {t('accounts.archiveTitle')}
      </Text>
      <Text color="textMuted" tabular>
        {String(count)}
      </Text>
      <Icon name="chevR" size={15} color={theme.palette.textFaint} />
    </Pressable>
  );
}
