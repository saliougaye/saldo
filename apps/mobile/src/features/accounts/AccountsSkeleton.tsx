import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { Skeleton, SkeletonRow } from '../../components/Skeleton';
import { useTheme } from '../../theme/ThemeProvider';

/** The height of the worth card while it loads (mockup `skel`, phone). */
const WORTH_HEIGHT = 240;

/**
 * Conti while the accounts and their whole history are read (redesign 3.4, mockup `skel`): a block in place of the
 * worth card, then two group cards of rows.
 */
export function AccountsSkeleton() {
  const { t } = useTranslation();
  const theme = useTheme();
  const group = (rows: number, key: string) => (
    <Card key={key} style={{ gap: 12 }}>
      <Skeleton width="30%" height={14} />
      {Array.from({ length: rows }, (_, index) => `${key}-${index + 1}`).map((row) => (
        <SkeletonRow key={row} />
      ))}
    </Card>
  );
  return (
    <View
      style={{ gap: theme.layout.cardGap }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      <Skeleton width="100%" height={WORTH_HEIGHT} radius={theme.radii.card} />
      {group(3, 'spending')}
      {group(2, 'savings')}
    </View>
  );
}
