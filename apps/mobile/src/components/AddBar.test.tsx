import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import { type Metrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../theme/ThemeProvider';
import { AddBar } from './AddBar';

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function Bar({
  onPress,
  onPressRecent,
}: {
  onPress: () => void;
  onPressRecent: (description: string) => void;
}) {
  const collapsed = useSharedValue(0);
  return (
    <AddBar
      collapsed={collapsed}
      label="Add an expense…"
      recent={[{ description: 'Esselunga', icon: 'cart' }, { description: 'Trenord' }]}
      onPress={onPress}
      onPressRecent={onPressRecent}
    />
  );
}

async function renderBar() {
  const onPress = jest.fn();
  const onPressRecent = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider preference="light">
        <Bar onPress={onPress} onPressRecent={onPressRecent} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return { onPress, onPressRecent };
}

describe('AddBar', () => {
  /**
   * Regression, round 2 R3: the chips were buttons inside the bar's button. With the label squeezed, the bar's
   * centre fell on the first chip, so a tap on «Add an expense…» (and VoiceOver's activation at the centre) opened
   * the sheet filled with that payee. The bar and the chips are now separate buttons, side by side.
   */
  it('opens the empty sheet from the bar, and a payee only from its own chip', async () => {
    const { onPress, onPressRecent } = await renderBar();
    const bar = screen.getByTestId('home-add-bar');
    expect(within(bar).queryByTestId('home-add-bar-recent-0')).toBeNull();

    await fireEvent.press(bar);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPressRecent).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('home-add-bar-recent-0'));
    expect(onPressRecent).toHaveBeenCalledWith('Esselunga');
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
