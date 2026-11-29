import { Tabs } from 'expo-router';
import { AppState } from '../lib/state';
import { usePalette } from '../lib/ui';
function Navigation() {
  const colors = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.surface },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="speed" options={{ title: 'Speed' }} />
      <Tabs.Screen name="network" options={{ title: 'Network' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
export default function Layout() {
  return (
    <AppState>
      <Navigation />
    </AppState>
  );
}
