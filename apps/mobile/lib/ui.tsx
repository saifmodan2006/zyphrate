import { Pressable, ScrollView, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { useApp } from './state';
export function usePalette() {
  const { dark } = useApp();
  return dark
    ? {
        background: '#080d19',
        surface: '#101727',
        text: '#f5f7ff',
        muted: '#a0aec4',
        accent: '#37dce8',
      }
    : {
        background: '#f0f4fa',
        surface: '#fff',
        text: '#141e35',
        muted: '#435575',
        accent: '#006c78',
      };
}
export function Screen({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const colors = usePalette();
  const { error } = useApp();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 20, gap: 15 }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 30, fontWeight: '700', color: colors.text }}
      >
        {title}
      </Text>
      {error && <Copy>{error}</Copy>}
      {children}
    </ScrollView>
  );
}
export function Copy({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <Text style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>
      {children}
    </Text>
  );
}
export function Panel({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <View
      style={{
        padding: 16,
        gap: 10,
        borderRadius: 13,
        backgroundColor: colors.surface,
      }}
    >
      {children}
    </View>
  );
}
export function Button({
  label,
  action,
  disabled = false,
}: {
  label: string;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={action}
      disabled={disabled}
      style={{
        padding: 13,
        backgroundColor: disabled ? '#41446a' : '#5549dc',
        borderRadius: 8,
      }}
    >
      <Text style={{ textAlign: 'center', fontWeight: '700', color: '#fff' }}>
        {label}
      </Text>
    </Pressable>
  );
}
