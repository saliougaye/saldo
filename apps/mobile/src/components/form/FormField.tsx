// apps/mobile/src/components/form/FormField.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';

/** A label over a control (mockup `.field`). The control is the existing `TextField` or `AmountInput`. */
export function FormField({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text size="figureNote" color="textMuted">
        {label}
        {aside === undefined ? null : `  ${aside}`}
      </Text>
      {children}
    </View>
  );
}
