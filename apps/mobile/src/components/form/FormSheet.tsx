// apps/mobile/src/components/form/FormSheet.tsx
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * A redesign v2 form on the phone (docs/redesign.md §0.2 and 2.6): a sheet almost the screen's height, with
 * «Annulla», the title and the submit («Crea», «Salva») on top, and the fields in a scroll under them.
 */
export function FormSheet({
  visible,
  title,
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
  submitDisabled = false,
  children,
}: {
  visible: boolean;
  title: string;
  cancelLabel: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: () => void;
  submitDisabled?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={{ flex: 1, backgroundColor: theme.palette.dialogScrim }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            marginTop: insets.top + theme.layout.formSheetTop - 44,
            borderTopLeftRadius: theme.radii.dialog,
            borderTopRightRadius: theme.radii.dialog,
            backgroundColor: theme.palette.card,
            overflow: 'hidden',
          }}
        >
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
            <Text
              weight="semibold"
              accessibilityRole="header"
              numberOfLines={1}
              style={{ flex: 1, textAlign: 'center' }}
            >
              {title}
            </Text>
            <Pressable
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
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              gap: theme.layout.formGap - 2,
              padding: theme.layout.screenPaddingX,
              paddingBottom: 40 + insets.bottom,
            }}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
