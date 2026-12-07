import type { IconName } from '@saldo/ui';
import { ActivityIndicator, Pressable, type PressableProps, View } from 'react-native';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  loading?: boolean;
}

/**
 * Filled action button, in ink (mockup `.btn-ink`, the web's primary button): the text colour of the theme, not the
 * softer `accent`. Disabled and loading both block presses (§13 accessibility).
 */
export function PrimaryButton({ label, loading = false, disabled, ...rest }: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled === true || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      {...rest}
      style={({ pressed }) => ({
        minHeight: theme.layout.minHitTarget,
        borderRadius: theme.radii.button,
        backgroundColor: theme.palette.text,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        opacity: inactive ? 0.4 : pressed ? 0.85 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={theme.palette.onAccent} />
      ) : (
        <Text weight="medium" color="onAccent" size="headline" tracking="tight">
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export interface SmallButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /** `ink` is the one action a block wants first; `ghost` is every other one (mockup `.btn-ink`, `.btn-ghost`). */
  tone?: 'ink' | 'ghost';
  icon?: IconName;
}

/**
 * The 30 pt button of redesign v2, inside a card or a row: «Imposta», «Registra», «Tutte le transazioni». The
 * visual is small; `hitSlop` keeps the 44 pt target.
 */
export function SmallButton({ label, tone = 'ghost', icon, disabled, ...rest }: SmallButtonProps) {
  const theme = useTheme();
  const ink = tone === 'ink';
  const inactive = disabled === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive }}
      disabled={inactive}
      hitSlop={7}
      {...rest}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        height: 30,
        paddingHorizontal: 11,
        borderRadius: theme.radii.chipSmall,
        backgroundColor: ink ? theme.palette.text : 'transparent',
        borderWidth: ink ? 0 : 1,
        borderColor: theme.palette.borderStrong,
        opacity: inactive ? 0.4 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {icon === undefined ? null : (
        <Icon name={icon} size={14} color={ink ? theme.palette.onAccent : theme.palette.text} />
      )}
      <Text size="footnote" weight="medium" color={ink ? 'onAccent' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Outlined action button, used next to a primary one. */
export function SecondaryButton({ label, disabled, ...rest }: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive }}
      disabled={inactive}
      {...rest}
      style={({ pressed }) => ({
        minHeight: theme.layout.minHitTarget,
        borderRadius: theme.radii.button,
        borderWidth: 1,
        borderColor: theme.palette.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        opacity: inactive ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <View>
        <Text weight="medium" size="headline" tracking="tight">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
