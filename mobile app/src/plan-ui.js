import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from './theme';
import { Body, Card, Icon, Muted } from './ui';

export function PlanTabs({ items, value, onChange, pills = false }) {
  const { color } = useTheme();
  return <View accessibilityLabel="Plan views" style={{ flexDirection: 'row', gap: pills ? 8 : 4, padding: pills ? 0 : 4, borderWidth: pills ? 0 : 1, borderColor: color.edge, borderRadius: 12, backgroundColor: pills ? 'transparent' : color.panel }}>
    {items.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }} onPress={() => onChange(id)} style={{ flex: pills ? 0 : 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: pills ? 999 : 8, borderWidth: pills ? 1 : 0, borderColor: value === id ? color.accentSoft : color.edge, backgroundColor: value === id ? color.accentSoft : 'transparent' }}>
      <Text numberOfLines={1} style={{ fontSize: 12, fontFamily: 'GeistMedium', color: value === id ? color.accent : color.secondary }}>{label}</Text>
    </Pressable>)}
  </View>;
}

export function PlanSurface({ children, highlighted = false, style }) {
  const { color, mode } = useTheme();
  return <Card style={[{ padding: 16, gap: 12, borderRadius: highlighted ? 16 : 12, backgroundColor: mode === 'dark' ? highlighted ? '#211E27' : '#1D1A23' : color.panel, borderColor: highlighted ? color.featuredBorder : color.edge }, style]}>{children}</Card>;
}

export function PlanHeading({ title, detail, icon = 'plan', badge, onPress }) {
  const { color } = useTheme();
  const heading = <Body style={{ fontSize: 16, fontFamily: 'SpaceGrotesk', fontWeight: '400', lineHeight: 22 }}>{title}</Body>;
  return <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
    {icon && <View style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} /></View>}
    <View style={{ flex: 1, gap: 5 }}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>{heading}</Pressable> : heading}{detail && <Muted style={{ fontSize: 12 }}>{detail}</Muted>}</View>
    {badge && <Text style={{ fontSize: 10, fontFamily: 'GeistMedium', color: color.accent, backgroundColor: color.accentSoft, borderRadius: 5, padding: 5 }}>{badge}</Text>}
  </View>;
}

export function SprintDays({ plan, day, entry, onChange }) {
  const { color } = useTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 5 }}>
    {plan.days.map((item, index) => {
      const done = entry && item.tasks.every((_, task) => entry.done[`${index}:${task}`]);
      return <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Day ${index + 1}, ${item.topic}`} accessibilityState={{ selected: day === index }} onPress={() => onChange(index)} style={{ minWidth: 49, minHeight: 59, borderRadius: 8, borderWidth: 1, borderColor: day === index ? color.accent : color.edge, backgroundColor: day === index ? color.accentSoft : color.raised, justifyContent: 'center', alignItems: 'center', gap: 5 }}>
        <Body style={{ fontSize: 12, fontFamily: 'GeistMedium' }}>D{index + 1}</Body>{done ? <Icon name="check" size={13} /> : <Muted style={{ fontSize: 10 }}>{day === index ? 'Now' : `${item.tasks.reduce((sum, task) => sum + Number(task.minutes || 0), 0)}m`}</Muted>}
      </Pressable>;
    })}
  </ScrollView>;
}
