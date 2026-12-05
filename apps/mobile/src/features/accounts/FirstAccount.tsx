import { ACCOUNT_TYPES, type AccountType } from '@saldo/core';
import { accountTypeIcons } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Card } from '../../components/Card';
import { IconBox } from '../../components/ListRow';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { GroupHead } from './GroupHead';

/**
 * Conti without an account (redesign 3.4, mockup `firstAccount`): «Che conto vuoi aggiungere?» and one tile for each
 * type, in two columns. A tile opens the new account form on that type.
 */
export function FirstAccount({ onPick }: { onPick: (type: AccountType) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Card>
      <GroupHead title={t('accounts.whichType')} />
      <Text size="footnote" color="textMuted" style={{ marginTop: 6 }}>
        {t('accounts.whichTypeBody')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {ACCOUNT_TYPES.map((type) => (
          <Pressable
            key={type}
            accessibilityRole="button"
            onPress={() => onPick(type)}
            style={({ pressed }) => ({
              flexBasis: '47%',
              flexGrow: 1,
              gap: 6,
              padding: 12,
              borderRadius: theme.radii.input,
              borderWidth: 1,
              borderColor: theme.palette.border,
              backgroundColor: theme.palette.raised,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <IconBox name={accountTypeIcons[type]} colour={theme.palette.textMuted} small />
            <Text weight="medium" numberOfLines={1}>
              {t(`accountTypes.${type}`)}
            </Text>
            <Text size="caption" color="textMuted" numberOfLines={2}>
              {t(`accounts.typeHint.${type}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
