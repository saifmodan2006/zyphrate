import { useState } from 'react';
import { TextInput } from 'react-native';
import { useApp } from '../lib/state';
import { Button, Copy, Panel, Screen, usePalette } from '../lib/ui';
export default function Settings() {
  const colors = usePalette();
  const { prefs, update } = useApp();
  const [origin, setOrigin] = useState<string>();
  const [status, setStatus] = useState('');
  async function save() {
    try {
      const url = new URL(origin ?? prefs.origin);
      if (
        url.protocol !== 'https:' ||
        url.pathname !== '/' ||
        url.search ||
        url.hash ||
        url.username ||
        url.password
      )
        throw new Error('Enter an HTTPS origin without a path or credentials.');
      await update({ ...prefs, origin: url.origin });
      setStatus('Origin saved.');
    } catch (error) {
      setStatus((error as Error).message);
    }
  }
  return (
    <Screen title="Settings">
      <Panel>
        <Copy>Measurement origin</Copy>
        <TextInput
          accessibilityLabel="Measurement origin"
          value={origin ?? prefs.origin}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          style={{
            color: colors.text,
            minHeight: 44,
            borderColor: colors.muted,
            borderWidth: 1,
            borderRadius: 8,
            padding: 8,
          }}
          onChangeText={setOrigin}
          placeholder="https://measure.example.org"
          placeholderTextColor={colors.muted}
        />
        <Button label="Save origin" action={() => void save()} />
        <Copy>Theme: {prefs.theme}</Copy>
        <Button
          label="Cycle theme"
          action={() => {
            update({
              ...prefs,
              theme:
                prefs.theme === 'system'
                  ? 'dark'
                  : prefs.theme === 'dark'
                    ? 'light'
                    : 'system',
            }).catch(() => setStatus('Theme could not be saved.'));
          }}
        />
        {status && <Copy>{status}</Copy>}
      </Panel>
    </Screen>
  );
}
