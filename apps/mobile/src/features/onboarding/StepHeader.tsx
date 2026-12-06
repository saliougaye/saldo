import type { StepPosition } from '@saldo/core';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../theme/Icon';
import { stepEntering } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { StepSegments } from './StepSegments';

/** The blocks of a step, in the order they arrive. Content below the header starts at `content`. */
export const CHUNK = { segments: 0, title: 1, body: 2, content: 3 } as const;

export interface StepHeaderProps {
  /**
   * The dots (`firstRunStepPosition` of `@saldo/core`). Null or omitted on the welcome, the server step and
   * «Tutto pronto», which have none (redesign 3.7, A1).
   */
  step?: StepPosition | null;
  title: string;
  body: string;
  /**
   * The «‹ Indietro» row on top (mockup `.xtop`, redesign 3.7 D1). The button shows only when there is a screen to
   * go back to. `false` drops the row: the welcome, «Tutto pronto» (A2) and the chooser after a sign-in have no
   * way back.
   */
  back?: boolean;
}

/**
 * The top of every onboarding screen (§6.29): «‹ Indietro», the 2px segments, then the title one word at a time,
 * then the body, each block arriving after the previous one. The Stack's fade takes the old screen away; the big
 * button is the footer's ({@link StepFooter}). Pair with {@link StepChunk} for the content underneath.
 */
export function StepHeader({ step, title, body, back = true }: StepHeaderProps) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const words = title.split(' ');
  const size = theme.fontSize.display;
  const numbered = step !== undefined && step !== null;
  return (
    <View style={{ paddingBottom: 16 }}>
      {back ? (
        <View
          style={{
            minHeight: theme.layout.minHitTarget,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          {router.canGoBack() ? (
            <Pressable
              testID="back-button"
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => ({
                minHeight: theme.layout.minHitTarget,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 2,
                paddingEnd: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="chevL" size={16} color={theme.palette.textMuted} />
              <Text size="footnote" color="textMuted">
                {t('common.back')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {step === undefined || step === null ? null : (
        <Animated.View entering={stepEntering(CHUNK.segments)}>
          <StepSegments
            current={step.current}
            total={step.total}
            label={t('onboarding.step', { current: step.current, total: step.total })}
          />
        </Animated.View>
      )}
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          // A word's worth of space at this size: the row lays the words out, not the text.
          columnGap: Math.round(size * 0.24),
          // The title sits low: the eye lands on it, not on the strip above.
          marginTop: numbered ? 44 : 24,
        }}
      >
        {words.map((word, index) => (
          <Animated.View
            // Words repeat ("il", "di") and never reorder: the position is the identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
            key={`${index}-${word}`}
            testID="step-word"
            entering={stepEntering(CHUNK.title, index)}
          >
            <Text size="display" weight="semibold" tracking="tighter">
              {word}
            </Text>
          </Animated.View>
        ))}
      </View>
      <Animated.View entering={stepEntering(CHUNK.body)} style={{ marginTop: 24 }}>
        <Text color="textMuted">{body}</Text>
      </Animated.View>
    </View>
  );
}

export interface StepChunkProps {
  /** Position in the entrance; content starts at `CHUNK.content`. */
  index?: number;
  children: ReactNode;
}

/** A block of step content arriving after the header. */
export function StepChunk({ index = CHUNK.content, children }: StepChunkProps) {
  return <Animated.View entering={stepEntering(index)}>{children}</Animated.View>;
}
