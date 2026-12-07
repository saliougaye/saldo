import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { Skeleton, SkeletonRow } from '../../components/Skeleton';
import { useTheme } from '../../theme/ThemeProvider';

const ROWS = 3;

/** The Budgets list while it loads: the one card, with a row and a bar for each budget. */
export function BudgetsSkeleton() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View
      style={{ gap: theme.layout.cardGap }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      <Card style={{ gap: 14 }}>
        {Array.from({ length: ROWS }, (_, index) => `budget-${index + 1}`).map((key) => (
          <View key={key}>
            <SkeletonRow />
            <View style={{ marginTop: 8 }}>
              <Skeleton width="100%" height={theme.layout.progressHeight * 2} />
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}
