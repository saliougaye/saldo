import { View } from 'react-native';
import { Text } from '../theme/Text';

/** A failed import or restore: the message alone says what went wrong. */
export function ErrorNote({ message }: { message: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Text size="footnote" color="accent" style={{ textAlign: 'center' }}>
        {message}
      </Text>
    </View>
  );
}
