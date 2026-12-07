// apps/mobile/src/components/form/SheetRoute.tsx
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../Screen';

/**
 * A redesign v2 form on the phone (D18, docs/redesign.md §0.2): a modal route with «Annulla», the title and the
 * submit («Crea», «Salva») on top, and the fields in a scroll under them. A swipe down closes it, as «Annulla».
 *
 * The fields scroll in a `Screen`, which hosts Saldo's amount keypad: an `AmountInput` needs it.
 */
export function SheetRoute({
  title,
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
  submitDisabled = false,
  submitTestID,
  titleAccessory,
  children,
}: {
  title: string;
  /** Beside the title: the ⓘ of the concept the sheet is about (§5.16). */
  titleAccessory?: ReactNode;
  cancelLabel: string;
  /** Omitted on a step that only chooses, as «Che conto vuoi aggiungere?»: a tile moves on, so the header has no submit. */
  submitLabel?: string;
  onCancel: () => void;
  onSubmit?: () => void;
  submitDisabled?: boolean;
  submitTestID?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.palette.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: theme.layout.formSheetHeader,
          paddingHorizontal: 8,
          borderBottomWidth: 1,
          borderBottomColor: theme.palette.border,
        }}
      >
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          hitSlop={8}
          style={{ minWidth: 72, paddingHorizontal: 8, justifyContent: 'center' }}
        >
          <Text color="textMuted">{cancelLabel}</Text>
        </Pressable>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <Text
            weight="semibold"
            accessibilityRole="header"
            numberOfLines={1}
            style={{ flexShrink: 1, textAlign: 'center' }}
          >
            {title}
          </Text>
          {titleAccessory}
        </View>
        {submitLabel === undefined || onSubmit === undefined ? (
          // A step without a submit keeps a small edge, so the long title keeps its room.
          <View style={{ width: 8 }} />
        ) : (
          <Pressable
            testID={submitTestID}
            onPress={onSubmit}
            disabled={submitDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitDisabled }}
            hitSlop={8}
            style={{ minWidth: 72, paddingHorizontal: 8, alignItems: 'flex-end' }}
          >
            <Text weight="semibold" color={submitDisabled ? 'textFaint' : 'text'}>
              {submitLabel}
            </Text>
          </Pressable>
        )}
      </View>
      <Screen sheet>
        <View style={{ gap: theme.layout.formGap }}>{children}</View>
      </Screen>
    </View>
  );
}
