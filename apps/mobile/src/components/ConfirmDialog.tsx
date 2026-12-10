import { type ReactNode, useEffect, useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';
import { PrimaryButton, SecondaryButton } from './Button';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** A third answer, drawn between the two: for a question with two ways forward and one way out. */
  alternativeLabel?: string;
  onAlternative?: () => void;
  /** A field the question needs (the email of D32): drawn under the body, above the buttons. */
  children?: ReactNode;
  /** While the answer is in flight: the confirm spins and neither button can be pressed again. */
  busy?: boolean;
  /** The confirm stays off until the question is answered: «Chiudi obiettivo» before a choice (redesign 3.5). */
  confirmDisabled?: boolean;
  confirmTestID?: string;
  cancelTestID?: string;
  /**
   * Once the dialog has finished going away, as `Sheet.onDismissed`: what opens another `Modal` or a modal screen
   * waits for it, or iOS can drop the next presentation or freeze the screen.
   */
  onDismissed?: () => void;
}

/** Redesign v2 confirm sheet (docs/redesign.md 2.4): the question at the bottom, over a dimmed overlay. */
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  alternativeLabel,
  onAlternative,
  children,
  busy = false,
  confirmDisabled = false,
  confirmTestID,
  cancelTestID,
  onDismissed,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // `Modal`'s `onDismiss` is iOS-only, so Android is served by watching the flag go false (as in `Sheet`).
  const dismissed = useRef(onDismissed);
  dismissed.current = onDismissed;
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (Platform.OS !== 'ios' && wasVisible.current && !visible) dismissed.current?.();
    wasVisible.current = visible;
  }, [visible]);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      onDismiss={Platform.OS === 'ios' ? onDismissed : undefined}
      statusBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* The dimmed overlay (docs/redesign.md §0.2). A tap on it is «cancel», as on the web. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          onPress={busy ? undefined : onCancel}
          style={{ ...StyleSheet.absoluteFill, backgroundColor: theme.palette.dialogScrim }}
        />
        <View
          style={{
            gap: 10,
            paddingTop: 8,
            paddingHorizontal: theme.layout.screenPaddingX,
            paddingBottom: 28 + insets.bottom,
            borderTopLeftRadius: theme.radii.dialog,
            borderTopRightRadius: theme.radii.dialog,
            backgroundColor: theme.palette.surface,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: theme.layout.sheetHandleWidth,
              height: theme.layout.sheetHandleHeight,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.palette.borderStrong,
              marginBottom: 8,
            }}
          />
          <Text size="headline" weight="semibold" tracking="tight" accessibilityRole="header">
            {title}
          </Text>
          {body === undefined ? null : (
            <Text size="footnote" color="textMuted">
              {body}
            </Text>
          )}
          {children}
          {/* In thumb reach: the confirm first, «cancel» last. The confirm is the ink button, never red. */}
          <View style={{ gap: 8, marginTop: 10 }}>
            <PrimaryButton
              testID={confirmTestID}
              label={confirmLabel}
              loading={busy}
              disabled={confirmDisabled}
              onPress={onConfirm}
            />
            {alternativeLabel === undefined ? null : (
              <SecondaryButton label={alternativeLabel} disabled={busy} onPress={onAlternative} />
            )}
            <SecondaryButton
              testID={cancelTestID}
              label={cancelLabel}
              disabled={busy}
              onPress={onCancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
