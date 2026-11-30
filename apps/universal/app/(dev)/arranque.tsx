import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { spacing } from '@rsvp/design-tokens';
import { useTheme } from '@rsvp/ui';
import { useT } from '../../src/platform/providers';
import { BootCurtain } from '../../src/welcome/boot-curtain';
import { WelcomeScreen } from '../../src/welcome/welcome-screen';

/**
 * M5 · replays the launch curtain of iOS/Android over the first-launch welcome, in a browser (the web build never shows the
 * curtain: it has no native splash to continue). `?listo=<ms>` is when the app reports ready (default 0: data already there).
 * Development builds only, like the other demos of (dev); the captures of the PR are recorded here.
 */
export default function BootDemo(): ReactNode {
  const { palette } = useTheme();
  const t = useT();
  const { listo } = useLocalSearchParams<{ listo?: string }>();
  const delay = Number(listo ?? 0);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(delay === 0);
  const replay = (): void => {
    setReady(delay === 0);
    setRun((value) => value + 1);
    if (delay > 0) setTimeout(() => setReady(true), delay);
  };
  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas }}>
      <WelcomeScreen onFinish={() => undefined} />
      <Pressable testID="boot-replay" accessibilityRole="button" accessibilityLabel={t('welcome.replay')} onPress={replay} style={{ position: 'absolute', left: spacing[2], bottom: spacing[2], minHeight: 44, minWidth: 44, justifyContent: 'center', opacity: 0.01 }}>
        <Text style={{ color: palette.text }}>↻</Text>
      </Pressable>
      <BootCurtain key={run} ready={ready} enabled />
    </View>
  );
}
