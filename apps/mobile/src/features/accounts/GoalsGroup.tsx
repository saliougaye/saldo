import {
  type GoalCardStatus,
  type GoalView,
  goalPresetParams,
  goalPresets,
  type MinorUnits,
} from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Card } from '../../components/Card';
import { IconBox } from '../../components/ListRow';
import { TargetRing } from '../../components/TargetRing';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { goalPresetText } from '../goals/goalPresetText';
import { useGoalText } from '../goals/useGoalText';
import { useHiddenAmounts } from '../hidden/hiddenAmounts';
import { MASK } from '../hidden/mask';
import { GroupHead } from './GroupHead';

/** The ring of a goal row (mockup `gring`, 40). */
const RING = 40;

/** The gap between the preset tiles (mockup `.ptiles`, 10). */
const TILE_GAP = 10;

/**
 * «Obiettivi» of Conti (redesign 3.4, mockup `goalsBox`): the open goals with their progress, or, without one, the
 * three presets and «Qualcos’altro?».
 */
export function GoalsGroup({
  goals,
  status,
  canAdd,
  emergency,
}: {
  goals: readonly GoalView[];
  status: GoalCardStatus;
  /** «Nuovo obiettivo»: a live account can hold a goal. */
  canAdd: boolean;
  emergency: MinorUnits | null;
}) {
  const theme = useTheme();
  const router = useRouter();
  const text = useGoalText();
  const { hidden } = useHiddenAmounts();
  const { t } = text;
  const create = () => router.push('/goal/new');
  // The width of the preset grid: each tile takes half of it, less the gap.
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const tileWidth = rowWidth === null ? null : (rowWidth - TILE_GAP) / 2;

  const meta = [
    status.behind === 0 ? null : { text: t('goals.behind', { count: status.behind }), late: true },
    status.expired === 0
      ? null
      : { text: t('goals.expired', { count: status.expired }), late: true },
    status.reached === 0
      ? null
      : { text: t('goals.reached', { count: status.reached }), late: false },
  ].filter((part) => part !== null);

  const newGoal = canAdd ? (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={create}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name="plus" size={14} color={theme.palette.text} />
      <Text size="footnote" weight="medium">
        {t('goals.newGoal')}
      </Text>
    </Pressable>
  ) : null;

  if (goals.length === 0) {
    // «Altro» is the «Qualcos’altro?» row below the presets (redesign 3.5).
    const presets = goalPresets({ text: goalPresetText(t), emergency }).filter(
      (preset) => preset.key !== 'other',
    );
    const hint = (key: (typeof presets)[number]['key'], amount: number | null) =>
      key === 'emergency'
        ? amount === null
          ? t('goals.presetEmergencyHintNone')
          : t('goals.presetEmergencyHint', { amount: text.money(amount) })
        : key === 'trip'
          ? t('goals.presetTripHint')
          : t('goals.presetPurchaseHint');
    return (
      <Card>
        <GroupHead title={t('goals.title')} />
        <Text size="footnote" color="textMuted" style={{ marginTop: 6 }}>
          {t('goals.emptyBody')}
        </Text>
        {canAdd ? (
          <>
            <View
              style={{ gap: TILE_GAP, marginTop: 12 }}
              onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
            >
              {pairs(presets).map((row) => (
                <View key={row[0].key} style={{ flexDirection: 'row', gap: TILE_GAP }}>
                  {row.map((preset) => (
                    <Pressable
                      key={preset.key}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({ pathname: '/goal/new', params: goalPresetParams(preset) })
                      }
                      style={({ pressed }) => ({
                        // Half the row each, measured: with `flex: 1` an odd last tile grew past its column
                        // (round 2 R2).
                        ...(tileWidth === null ? { flex: 1 } : { width: tileWidth }),
                        minWidth: 0,
                        alignItems: 'flex-start',
                        gap: 4,
                        padding: 14,
                        borderRadius: theme.radii.button,
                        borderWidth: 1,
                        borderColor: theme.palette.border,
                        transform: [{ scale: pressed ? 0.96 : 1 }],
                      })}
                    >
                      <View style={{ marginBottom: 6 }}>
                        <IconBox
                          name={preset.icon}
                          colour={theme.categoryColor(preset.colorIndex)}
                        />
                      </View>
                      <Text weight="semibold" numberOfLines={1}>
                        {preset.label}
                      </Text>
                      <Text size="footnote" color="textMuted" numberOfLines={3}>
                        {hint(preset.key, preset.amount)}
                      </Text>
                    </Pressable>
                  ))}
                  {/* An odd last tile keeps its column's width. */}
                  {row.length === 1 && tileWidth === null ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={create}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                minHeight: theme.layout.minHitTarget,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text size="footnote" weight="medium">
                {`${t('goals.somethingElse')} ${t('goals.create')}`}
              </Text>
              <Icon name="chevR" size={14} color={theme.palette.textMuted} />
            </Pressable>
          </>
        ) : null}
      </Card>
    );
  }

  return (
    <Card>
      <GroupHead
        title={t('goals.title')}
        meta={
          meta.length === 0 ? undefined : (
            <Text size="footnote" color="textMuted">
              {meta.map((part, index) => (
                <Text
                  key={part.text}
                  size="footnote"
                  color={part.late ? 'accent' : 'textMuted'}
                  weight={part.late ? 'medium' : 'regular'}
                >
                  {index === 0 ? part.text : ` · ${part.text}`}
                </Text>
              ))}
            </Text>
          )
        }
        trailing={newGoal}
      />
      <View style={{ marginTop: 4 }}>
        {goals.map((view) => {
          const tone = text.tone(view);
          const percent = hidden
            ? MASK
            : t('targets.percent', { value: Math.round(view.progress.ratio * 100) });
          return (
            <Pressable
              key={view.account.id}
              accessibilityRole="button"
              accessibilityLabel={text.label(view)}
              onPress={() =>
                router.push({ pathname: '/goal/[id]', params: { id: view.account.id } })
              }
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 62,
                paddingVertical: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <TargetRing
                size={RING}
                ratio={view.progress.ratio}
                pace={text.pace(view)}
                tone={tone}
                icon={view.account.icon as IconName}
                colour={theme.categoryColor(view.account.colorIndex)}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1}>{view.account.name}</Text>
                <Text size="footnote" color="textMuted" numberOfLines={1}>
                  {`${t('goals.savedOf', {
                    saved: text.money(view.progress.saved),
                    target: text.money(view.progress.target),
                  })} · ${text.meta(view)}`}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text weight="medium" tabular>
                  {percent}
                </Text>
                <Text
                  size="caption"
                  color={
                    tone === 'attention' ? 'accent' : tone === 'done' ? 'positive' : 'textMuted'
                  }
                  numberOfLines={1}
                >
                  {text.status(view)}
                </Text>
              </View>
              <Icon name="chevR" size={16} color={theme.palette.textFaint} />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

/** The presets two by two: the phone grid of the mockup (`.is-phone .ptiles`, two columns). */
function pairs<T>(items: readonly T[]): [T, ...T[]][] {
  const rows: [T, ...T[]][] = [];
  items.forEach((item, index) => {
    const last = rows[rows.length - 1];
    if (index % 2 === 1 && last !== undefined) last.push(item);
    else rows.push([item]);
  });
  return rows;
}
