import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { Skeleton } from '../../components/Skeleton';
import { useTheme } from '../../theme/ThemeProvider';

/** The figure cards: the first three tall, «Spese fisse» a compact row (mockup `scelte`, loading). */
const FIGURES = [
  { key: 'spent', height: 118, compact: false },
  { key: 'income', height: 118, compact: false },
  { key: 'left', height: 118, compact: false },
  { key: 'fixed', height: 64, compact: true },
] as const;
/** «Periodi» and «Giorno per giorno», at about their real height. */
const CHART_HEIGHTS = [210, 250] as const;

/**
 * Statistics while its rows load (docs/redesign.md 3.3): the four figure cards and two chart blocks in the
 * shapes they take, so nothing jumps when the data lands.
 */
export function StatsSkeleton() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{ gap: theme.layout.cardGap }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      {FIGURES.map(({ key, height, compact }) => (
        <Card key={key} style={{ minHeight: height, gap: 10, padding: 14 }}>
          <Skeleton width="45%" height={12} />
          <Skeleton width={compact ? '30%' : '60%'} height={compact ? 14 : 28} />
          <Skeleton width={compact ? '100%' : '80%'} height={compact ? 6 : 10} />
        </Card>
      ))}
      {CHART_HEIGHTS.map((height) => (
        <Skeleton key={height} width="100%" height={height} radius={theme.radii.card} />
      ))}
    </View>
  );
}
