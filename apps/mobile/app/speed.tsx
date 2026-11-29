import {
  MiB,
  modes,
  runTest,
  type Mode,
  type Result,
} from '@zyphrate/speedtest-sdk';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Share, Text, View } from 'react-native';
import { runtime, useApp } from '../lib/state';
import { Button, Copy, Panel, Screen, usePalette } from '../lib/ui';
export default function Speed() {
  const colors = usePalette();
  const { prefs, record } = useApp();
  const [mode, setMode] = useState<Mode>('standard');
  const [progress, setProgress] = useState({
    phase: 'Ready',
    mbps: 0,
    percent: 0,
  });
  const [result, setResult] = useState<Result>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') active.current?.abort();
    });
    return () => {
      listener.remove();
      active.current?.abort();
    };
  }, []);
  async function start() {
    if (!prefs.origin || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setResult(undefined);
    setError('');
    try {
      const measurement = await runTest({
        mode,
        serverId: 'auto',
        servers: [
          {
            id: new URL(prefs.origin).host,
            label: new URL(prefs.origin).hostname,
            url: prefs.origin,
          },
        ],
        signal: controller.signal,
        runtime,
        onProgress: setProgress,
      });
      setResult(measurement);
      setProgress({
        phase: 'Completed',
        mbps: measurement.downloadMbps,
        percent: 100,
      });
      try {
        await record(measurement);
      } catch {
        setError('Completed, but device storage could not save the result.');
      }
    } catch (cause) {
      setProgress({
        phase: controller.signal.aborted ? 'Cancelled' : 'Failed',
        mbps: 0,
        percent: 0,
      });
      if (!controller.signal.aborted) setError((cause as Error).message);
    } finally {
      active.current = null;
      setRunning(false);
    }
  }
  return (
    <Screen title="Speed test">
      <Panel>
        <Text
          accessibilityLabel={progress.phase}
          style={{ fontSize: 44, fontWeight: '700', color: colors.text }}
        >
          {progress.mbps.toFixed(1)} Mbps
        </Text>
        <Copy>{progress.phase}</Copy>
        <View
          style={{ height: 5, borderRadius: 4, backgroundColor: colors.muted }}
        >
          <View
            style={{
              height: 5,
              width: `${progress.percent}%`,
              borderRadius: 4,
              backgroundColor: colors.accent,
            }}
          />
        </View>
        {!prefs.origin ? (
          <Button
            label="Configure measurement origin"
            action={() => router.navigate('/settings')}
          />
        ) : (
          <>
            <Copy>
              {mode === 'saver' ? 'Data Saver' : 'Standard'} · up to{' '}
              {modes[mode].budget / MiB} MiB of payload
            </Copy>
            <Button
              disabled={running}
              label={
                mode === 'saver'
                  ? 'Use Standard profile'
                  : 'Use Data Saver profile'
              }
              action={() => setMode(mode === 'saver' ? 'standard' : 'saver')}
            />
            <Button
              label={running ? 'Cancel test' : 'Start test'}
              action={() => {
                if (running) active.current?.abort();
                else void start();
              }}
            />
          </>
        )}
        {error && <Copy>{error}</Copy>}
        {result && (
          <>
            <Copy>
              {result.downloadMbps.toFixed(1)} Mbps down ·{' '}
              {result.uploadMbps.toFixed(1)} Mbps up ·{' '}
              {result.idleMs.toFixed(1)} ms HTTP RTT. Packet loss unavailable.
            </Copy>
            <Copy>
              {result.confidence} confidence. {result.limitations.join(' ')}
            </Copy>
            <Button
              label="Share summary"
              action={() => {
                Share.share({
                  message: `Zyphrate: ${result.downloadMbps.toFixed(1)} Mbps down, ${result.uploadMbps.toFixed(1)} Mbps up, ${result.idleMs.toFixed(1)} ms HTTP RTT.`,
                }).catch(() => setError('Unable to share this summary.'));
              }}
            />
          </>
        )}
      </Panel>
    </Screen>
  );
}
