// apps/mobile/src/components/AddBar.tsx
import type { IconName } from '@saldo/ui';
import { useCallback, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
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
const RECENT_CHIP_MAX = 104;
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
 * the 56 px ink floating button. The bar and each chip are separate buttons, side by side: a tap on the bar
 * (its label, its «+», its centre) opens the empty add sheet; only a tap on a chip opens it filled with that
 * payee. The label keeps its full width; a chip without room is left out (web `7a0bb21a`).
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
  // The floating button hides the chips: VoiceOver and taps must not reach them.
  const [mini, setMini] = useState(false);
  useAnimatedReaction(
    () => collapsed.get() > 0.5,
    (now, before) => {
      if (now !== before) runOnJS(setMini)(now);
    },
  );
  // A chip that wraps to a second line has no room on the first: it is clipped, and left out of taps and VoiceOver.
  const [wrapped, setWrapped] = useState<ReadonlySet<number>>(new Set());
  const onChipLayout = useCallback((index: number, y: number) => {
    setWrapped((now) => {
      const out = y > 0;
      if (now.has(index) === out) return now;
      const next = new Set(now);
      if (out) next.add(index);
      else next.delete(index);
      return next;
    });
  }, []);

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
  const chips = recent.slice(0, 2);

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          right: 12,
          bottom: theme.layout.fabLift,
          flexDirection: 'row',
          alignItems: 'center',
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
      {/* The bar: it never shrinks below «+» and its label; collapsed, the shell clips it to the «+». */}
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          flexGrow: 1,
          flexShrink: 0,
          alignSelf: 'stretch',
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
        <Animated.View style={[{ paddingRight: 10 }, text]}>
          <Text color="textFaint" numberOfLines={1}>
            {label}
          </Text>
        </Animated.View>
      </Pressable>
      {chips.length === 0 || mini ? null : (
        <Animated.View
          style={[
            {
              flexShrink: 1,
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              columnGap: 6,
              rowGap: 6,
              height: 28,
              marginRight: 8,
              overflow: 'hidden',
            },
            text,
          ]}
        >
          {chips.map(({ description, icon }, index) => {
            const out = wrapped.has(index);
            return (
              <Pressable
                key={description}
                testID={`${testID}-recent-${index}`}
                onPress={() => onPressRecent(description)}
                onLayout={(event) => onChipLayout(index, event.nativeEvent.layout.y)}
                disabled={out}
                accessibilityRole="button"
                accessibilityLabel={description}
                accessibilityElementsHidden={out}
                importantForAccessibility={out ? 'no-hide-descendants' : 'auto'}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  // A long payee is cut (mockup «Mercato», «Bar»).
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
                {/* The first word, as the mockup («Trenord» for «Trenord biglietti»); VoiceOver reads it whole. */}
                <Text size="figureNote" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {description.split(' ')[0]}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>
      )}
    </Animated.View>
  );
}
