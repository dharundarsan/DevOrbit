import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { stitchPalettes, useTheme } from './theme';
import { Icon } from './ui';

// Native sizes from the Direction B v3 token set. Keep the design cache out of Metro.
const surfaces = {
  light: { lowest: '#FFFFFF', container: '#C9B3FD', onContainer: '#544183', success: '#14532D', warning: '#855000' },
  dark: { lowest: '#0F0D15', container: '#513E7F', onContainer: '#C3ADF7', success: '#4ADE80', warning: '#FFB869' },
};
const colors = Object.fromEntries(Object.entries(stitchPalettes).map(([mode, palette]) =>
  [mode, { ...palette, ...surfaces[mode] }]));
export const useColors = () => colors[useTheme().mode];
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 6, base: 8, md: 12, lg: 16, full: 999 };
const font = (fontFamily, fontSize, lineHeight, letterSpacing = 0) => ({ fontFamily, fontSize, lineHeight, letterSpacing });
const type = StyleSheet.create({
  display: font('SpaceGroteskBold', 28, 34, -0.25), headline: font('SpaceGrotesk', 22, 28, -0.15),
  title: font('SpaceGrotesk', 16, 24), body: font('Geist', 14, 20), small: font('Geist', 12, 16, 0.1),
  action: font('GeistSemiBold', 14, 20), label: font('GeistMedium', 12, 16, 0.2),
  caption: font('GeistMedium', 11, 14, 0.4), mono: font('SpaceMono', 12, 16),
});
export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 0, gap: space.xs },
  stack: { gap: space.sm },
  page: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.md, gap: space.lg, paddingBottom: space.xl },
  card: { padding: space.md, borderRadius: radius.lg, gap: 12 },
  target: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});

export function Copy({ kind = 'body', tone = 'text', heading, style, ...props }) {
  const c = useColors();
  return <Text accessibilityRole={heading ? 'header' : undefined} {...props}
    style={[type[kind], { color: c[tone], flexShrink: 1 }, style]} />;
}

export function Surface({ featured, style, children, ...props }) {
  const c = useColors();
  return <View {...props} style={[layout.card, { backgroundColor: c.lowest, borderColor: featured ? c.accent : c.edge,
    borderWidth: featured ? 2 : 1 }, style]}>{children}</View>;
}

export function Tap({ style, disabled, children, ...props }) {
  return <Pressable accessibilityRole="button" disabled={disabled} {...props}
    style={({ pressed }) => [layout.target, style, { opacity: disabled ? 0.48 : pressed ? 0.7 : 1 }]}>
    {children}
  </Pressable>;
}

export function Action({ icon, primary, compact, children, style, ...props }) {
  const c = useColors();
  const tone = primary ? 'accentInk' : 'text';
  return <Tap {...props} style={[layout.row, { backgroundColor: primary ? c.accent : c.panel,
    paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: primary ? c.accent : c.edge,
    borderRadius: compact ? radius.full : radius.md }, style]}>
    {icon && <Icon name={icon} size={17} tint={c[tone]} />}
    <Copy kind={compact ? 'label' : 'action'} tone={tone} style={{ textAlign: 'center' }}>{children}</Copy>
  </Tap>;
}

export function Badge({ children }) {
  const c = useColors();
  return <Copy kind="caption" tone="onContainer" style={{ backgroundColor: c.container, borderRadius: radius.base,
    paddingHorizontal: space.sm, paddingVertical: 3 }}>{children}</Copy>;
}

export function useWorkspaceClock() {
  const focused = useIsFocused();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!focused) return;
    const update = () => setNow(new Date());
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, [focused]);
  return now;
}
