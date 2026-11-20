// apps/mobile/src/components/FigureCard.tsx
import type { IconName } from '@saldo/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export type FigureTone = 'ink' | 'positive' | 'muted';

/**
 * The figure card of redesign v2 (docs/redesign.md 2.2). `value` is the hero: pass an `AmountText` with
 * `size="figure"` so hidden mode keeps working. `compact` is the one-row «Spese fisse» card.
 */
export function FigureCard({
  icon,
  tone = 'ink',
  label,
  value,
  lines = [],
  compact = false,
  children,
}: {
  icon: IconName;
  tone?: FigureTone;
  label: string;
  value: ReactNode;
  lines?: readonly ReactNode[];
  compact?: boolean;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const color =
    tone === 'positive'
      ? theme.palette.positive
      : tone === 'muted'
        ? theme.palette.textMuted
        : theme.palette.text;
  const size = theme.layout.figureIconSmall;
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          // 12% of the tone, as on the web (`color-mix(… 12%, transparent)`): `1F` is 0x1F / 0xFF ≈ 12%.
          backgroundColor: `${color}1F`,
        }}
      >
        <Icon name={icon} size={15} color={color} />
      </View>
      <Text size="footnote" color="textMuted">
        {label}
      </Text>
    </View>
  );
  return (
    <View
      style={{
        gap: compact ? 4 : 6,
        paddingHorizontal: 14,
        paddingTop: compact ? 11 : 14,
        paddingBottom: compact ? 11 : 12,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.card,
        backgroundColor: theme.palette.card,
      }}
    >
      {compact ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>{head}</View>
          {value}
        </View>
      ) : (
        <>
          {head}
          {value}
        </>
      )}
      {lines.length === 0 ? null : (
        <View style={{ gap: 4, paddingTop: 2 }}>
          {lines.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines of one card
            <Text key={index} size="figureNote" color="textMuted">
              {line}
            </Text>
          ))}
        </View>
      )}
      {children}
    </View>
  );
}
