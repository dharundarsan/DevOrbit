import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from './theme';
import { Body, Card, Icon, Muted } from './ui';

export function PlanTabs({ items, value, onChange }) {
  const { color } = useTheme();
  return <View accessibilityLabel="Plan views" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.edge }}>
    {items.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }} onPress={() => onChange(id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 15, borderBottomWidth: 3, borderBottomColor: value === id ? color.accent : 'transparent' }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: value === id ? color.accent : color.secondary }}>{label}</Text>
    </Pressable>)}
  </View>;
}

export function PlanSurface({ children, highlighted = false, style }) {
  const { color, mode } = useTheme();
  return <Card style={[{ padding: 18, gap: 14, borderRadius: 12, backgroundColor: mode === 'dark' ? highlighted ? '#292138' : '#1D1A23' : color.panel, borderColor: highlighted ? color.featuredBorder : color.edge }, style]}>{children}</Card>;
}

export function PlanHeading({ title, detail, icon = 'plan', badge, onPress }) {
  const { color } = useTheme();
  const heading = <Body style={{ fontSize: 17, fontWeight: '700', lineHeight: 24 }}>{title}</Body>;
  return <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
    <View style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} /></View>
    <View style={{ flex: 1, gap: 5 }}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>{heading}</Pressable> : heading}{detail && <Muted style={{ fontSize: 12 }}>{detail}</Muted>}</View>
    {badge && <Text style={{ fontSize: 10, fontWeight: '600', color: color.accent, backgroundColor: color.accentSoft, borderRadius: 5, padding: 5 }}>{badge}</Text>}
  </View>;
}

export function SprintDays({ plan, day, entry, onChange }) {
  const { color } = useTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 5 }}>
    {plan.days.map((item, index) => {
      const done = entry && item.tasks.every((_, task) => entry.done[`${index}:${task}`]);
      return <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Day ${index + 1}, ${item.topic}`} accessibilityState={{ selected: day === index }} onPress={() => onChange(index)} style={{ minWidth: 49, minHeight: 59, borderRadius: 8, borderWidth: 1, borderColor: day === index ? color.accent : color.edge, backgroundColor: day === index ? color.accentSoft : color.raised, justifyContent: 'center', alignItems: 'center', gap: 5 }}>
        <Body style={{ fontSize: 13, fontWeight: '600' }}>D{index + 1}</Body>{done ? <Icon name="check" size={13} /> : <Muted style={{ fontSize: 10 }}>{day === index ? 'Now' : `${item.tasks.reduce((sum, task) => sum + Number(task.minutes || 0), 0)}m`}</Muted>}
      </Pressable>;
    })}
  </ScrollView>;
}
