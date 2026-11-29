import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomValues, randomUUID } from 'expo-crypto';
import { fetch as expoFetch } from 'expo/fetch';
import type { MeasurementRuntime, Result } from '@zyphrate/speedtest-sdk';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

type Theme = 'system' | 'dark' | 'light';
type Preferences = { origin: string; theme: Theme };
const initial: Preferences = {
  origin: process.env.EXPO_PUBLIC_MEASUREMENT_ORIGIN || '',
  theme: 'system',
};
const State = createContext({
  prefs: initial,
  rows: [] as Result[],
  dark: true,
  update: async (_prefs: Preferences) => {},
  record: async (_row: Result) => {},
  error: '',
});
export function AppState({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(initial);
  const [rows, setRows] = useState<Result[]>([]);
  const [error, setError] = useState('');
  const scheme = useColorScheme();
  useEffect(() => {
    AsyncStorage.multiGet(['preferences', 'results'])
      .then((pairs) => {
        if (pairs[0][1]) setPrefs(JSON.parse(pairs[0][1]));
        if (pairs[1][1]) setRows(JSON.parse(pairs[1][1]));
      })
      .catch(() => setError('Could not read device storage.'));
  }, []);
  async function update(next: Preferences) {
    await AsyncStorage.setItem('preferences', JSON.stringify(next));
    setPrefs(next);
  }
  async function record(row: Result) {
    const next = [row, ...rows].slice(0, 100);
    await AsyncStorage.setItem('results', JSON.stringify(next));
    setRows(next);
  }
  return (
    <State.Provider
      value={{
        prefs,
        rows,
        update,
        record,
        error,
        dark:
          prefs.theme === 'dark' ||
          (prefs.theme === 'system' && scheme !== 'light'),
      }}
    >
      {children}
    </State.Provider>
  );
}
export const useApp = () => useContext(State);
export const runtime: MeasurementRuntime = {
  fetch: expoFetch as unknown as typeof fetch,
  randomFill: (data) => {
    getRandomValues(data);
  },
  uuid: randomUUID,
  timeout(ms) {
    if (typeof AbortSignal.timeout === 'function')
      return AbortSignal.timeout(ms);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  },
  any(signals) {
    if (typeof AbortSignal.any === 'function') return AbortSignal.any(signals);
    const controller = new AbortController();
    const abort = () => {
      for (const signal of signals) signal.removeEventListener('abort', abort);
      controller.abort();
    };
    if (signals.some((signal) => signal.aborted)) abort();
    else
      for (const signal of signals)
        signal.addEventListener('abort', abort, { once: true });
    return controller.signal;
  },
};
