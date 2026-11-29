import { Pressable, ScrollView, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { useApp } from './state';
export function usePalette() {
  const { dark } = useApp();
  return dark
    ? {
        background: '#080808',
        surface: '#151515',
        text: '#f2f2ee',
        muted: '#aaaaa7',
        accent: '#d6e682',
        buttonInk: '#15190b',
      }
    : {
        background: '#f4f4f0',
        surface: '#fff',
        text: '#191a16',
        muted: '#4f5049',
        accent: '#495c16',
        buttonInk: '#ffffff',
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
  const colors = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={action}
      disabled={disabled}
      style={{
        padding: 13,
        backgroundColor: disabled ? colors.surface : colors.accent,
        borderRadius: 8,
      }}
    >
      <Text style={{ textAlign: 'center', fontWeight: '700', color: disabled ? colors.muted : colors.buttonInk }}>
        {label}
      </Text>
    </Pressable>
  );
}
