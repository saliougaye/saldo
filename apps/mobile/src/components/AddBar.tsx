// apps/mobile/src/components/AddBar.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '../theme/Icon';
import { EASE, useMotion } from '../theme/motion';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

/** A recent payee of the bar: its name, and the icon of its category (mockup «🛒 Mercato»). */
export interface AddBarRecent {
  description: string;
  icon?: IconName;
}

/** Pixels of scroll that count as a direction: a resting finger must not flip the bar back and forth. */
const SLACK = 6;
/** The widest a recent payee chip grows, in points. */
const RECENT_CHIP_MAX = 112;
/** Near the top the bar always shows in full. */
const TOP = 40;

/**
 * docs/redesign.md 2.3: the add bar becomes the floating button while the list scrolls down, and comes back when
 * it scrolls up. Give `onScroll` to an `Animated.ScrollView` / `Animated.FlatList` and `collapsed` to `AddBar`.
 */
export function useAddBarScroll(): {
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  collapsed: SharedValue<number>;
} {
  const collapsed = useSharedValue(0);
  const last = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    const delta = y - last.get();
    if (Math.abs(delta) < SLACK) return;
    collapsed.set(delta > 0 && y > TOP ? 1 : 0);
    last.set(y);
  });
  return { onScroll, collapsed };
}

/**
 * «Aggiungi una spesa…» above the tab bar, with the recent payees as chips (mockup `.addbar`). Collapsed, it is
 * the 56 px ink floating button. One `Pressable`: the whole bar opens the add sheet; a recent chip opens it
 * filled with that payee.
 */
export function AddBar({
  collapsed,
  label,
  recent,
  onPress,
  onPressRecent,
  testID = 'home-add-bar',
}: {
  collapsed: SharedValue<number>;
  /** The tab's own id for the end-to-end flows: `home-add-bar`, `transactions-add-bar`. Chips add `-recent-N`. */
  testID?: string;
  label: string;
  recent: readonly AddBarRecent[];
  onPress: () => void;
  onPressRecent: (description: string) => void;
}) {
  const theme = useTheme();
  // A worklet cannot call `duration` (a JS function): read the number here, on the JS thread.
  const ms = useMotion().duration(240);
  const { width } = useWindowDimensions();
  const full = width - 24;
  const fab = theme.layout.fabSize;
  const progress = useDerivedValue(() =>
    withTiming(collapsed.get(), { duration: ms, easing: EASE }),
  );

  const shell = useAnimatedStyle(() => ({
    width: interpolate(progress.get(), [0, 1], [full, fab]),
    height: interpolate(progress.get(), [0, 1], [52, fab]),
    borderRadius: interpolate(progress.get(), [0, 1], [theme.radii.dialog, theme.radii.fab]),
    backgroundColor: interpolateColor(
      progress.get(),
      [0, 1],
      [theme.palette.card, theme.palette.text],
    ),
    borderColor: interpolateColor(
      progress.get(),
      [0, 1],
      [theme.palette.borderStrong, theme.palette.text],
    ),
  }));
  const text = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.4], [1, 0], 'clamp'),
    transform: [{ translateX: interpolate(progress.get(), [0, 1], [0, 10]) }],
  }));
  const inkIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const lightIcon = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          right: 12,
          bottom: theme.layout.fabLift,
          overflow: 'hidden',
          borderWidth: 1,
          shadowColor: theme.palette.shadow,
          shadowOpacity: 0.25,
          shadowRadius: 15,
          shadowOffset: { width: 0, height: 10 },
          elevation: 6,
        },
        shell,
      ]}
    >
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <View style={{ width: 54, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute' }, inkIcon]}>
            <Icon name="plus" size={20} color={theme.palette.text} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute' }, lightIcon]}>
            <Icon name="plus" size={20} color={theme.palette.bg} />
          </Animated.View>
        </View>
        <Animated.View
          style={[
            { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
            text,
          ]}
        >
          <Text color="textFaint" numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}>
            {recent.slice(0, 2).map(({ description, icon }, index) => (
              <Pressable
                key={description}
                testID={`${testID}-recent-${index}`}
                onPress={() => onPressRecent(description)}
                accessibilityRole="button"
                accessibilityLabel={description}
                hitSlop={4}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  // A long payee is cut, so «Aggiungi una spesa…» keeps its room (mockup «Mercato», «Bar»).
                  maxWidth: RECENT_CHIP_MAX,
                  height: 28,
                  paddingHorizontal: 10,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.palette.raised,
                }}
              >
                {icon === undefined ? null : (
                  <Icon name={icon} size={13} color={theme.palette.textMuted} />
                )}
                <Text size="figureNote" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {description}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
