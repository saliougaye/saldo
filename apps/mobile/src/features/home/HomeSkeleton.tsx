import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { HERO_LINE } from '../../components/DetailSkeleton';
import { Skeleton, SkeletonRow } from '../../components/Skeleton';
import { useTheme } from '../../theme/ThemeProvider';

const CHIPS = [150, 150, 60] as const;
const ROWS = 4;
const WEEK = 7;

/**
 * Home, while the period and the six before it are still being read (mockup `home`, the loading branch). Each
 * block sits where its figure lands: the summary, three budget chips, one week of the calendar, four rows.
 */
export function HomeSkeleton() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{ gap: theme.layout.cardGap }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      <View style={{ gap: 10, paddingTop: 6, paddingBottom: 4 }}>
        <Skeleton width="38%" height={12} />
        <View style={{ height: HERO_LINE, justifyContent: 'center' }}>
          <Skeleton width="62%" height={40} radius={theme.radii.input} />
        </View>
        <Skeleton
          width="100%"
          height={theme.layout.progressHeightThick}
          radius={theme.radii.pill}
        />
        <Skeleton width="45%" height={10} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, overflow: 'hidden' }}>
        {CHIPS.map((width, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders with no identity
          <Skeleton key={index} width={width} height={70} radius={theme.radii.button} />
        ))}
      </View>

      <Card style={{ padding: 14, gap: 10 }}>
        <Skeleton width="45%" height={13} />
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {Array.from({ length: WEEK }, (_, index) => `day-${index}`).map((key) => (
            <View key={key} style={{ flex: 1 }}>
              <Skeleton width="100%" height={44} radius={theme.radii.chipSmall} />
            </View>
          ))}
        </View>
      </Card>

      <View style={{ paddingHorizontal: 8 }}>
        {Array.from({ length: ROWS }, (_, index) => `row-${index}`).map((key) => (
          <SkeletonRow key={key} />
        ))}
      </View>
    </View>
  );
}
