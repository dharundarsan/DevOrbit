import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Action, Badge, Copy, Tap, layout as s, useColors } from './native-design';
import { planProgress } from '../../shared/model.js';
import { useTheme } from './theme';
import { Body, Card, Icon, Muted, Progress } from './ui';

export function PlanTabs({ items, value, onChange, pills = false, wrapLabels = false }) {
  const { color } = useTheme();
  return <View accessibilityLabel="Plan views" style={{ flexDirection: 'row', gap: pills ? 8 : 4, padding: pills ? 0 : 4, borderWidth: pills ? 0 : 1, borderColor: color.edge, borderRadius: 12, backgroundColor: pills ? 'transparent' : color.panel }}>
    {items.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }} onPress={() => onChange(id)} style={{ flex: pills ? 0 : 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: wrapLabels ? 3 : 10, minHeight: 44, borderRadius: pills ? 999 : 8, borderWidth: pills ? 1 : 0, borderColor: value === id ? color.accentSoft : color.edge, backgroundColor: value === id ? color.accentSoft : 'transparent' }}>
      <Text numberOfLines={wrapLabels ? undefined : 1} style={{ textAlign: 'center', fontSize: 12, fontFamily: 'GeistMedium', color: value === id ? color.accent : color.secondary }}>{label}</Text>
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
    <View style={{ flex: 1, gap: 5 }}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>{heading}</Pressable> : heading}{detail && <Muted style={{ fontSize: 12 }}>{detail}</Muted>}</View>
    {badge && <Text style={{ fontSize: 10, fontFamily: 'GeistMedium', color: color.accent, backgroundColor: color.accentSoft, borderRadius: 5, padding: 5 }}>{badge}</Text>}
  </View>;
}

export function SprintDays({ plan, day, entry, onChange }) {
  const { color } = useTheme();
  const strip = React.useRef(null);
  React.useEffect(() => { strip.current?.scrollTo({ x: Math.max(0, day - 2) * 57, animated: false }); }, [day]);
  return <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 5 }}>
    {plan.days.map((item, index) => {
      const done = entry && item.tasks.every((_, task) => entry.done[`${index}:${task}`]);
      return <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Day ${index + 1}, ${item.topic}`} accessibilityState={{ selected: day === index }} onPress={() => onChange(index)} style={{ minWidth: 49, minHeight: 59, borderRadius: 8, borderWidth: 1, borderColor: day === index ? color.accent : color.edge, backgroundColor: day === index ? color.accentSoft : color.raised, justifyContent: 'center', alignItems: 'center', gap: 5 }}>
        <Body style={{ fontSize: 12, fontFamily: 'GeistMedium' }}>D{index + 1}</Body>{done ? <Icon name="check" size={13} /> : <Muted style={{ fontSize: 10 }}>{day === index ? 'Selected' : `${item.tasks.reduce((sum, task) => sum + Number(task.minutes || 0), 0)}m`}</Muted>}
      </Pressable>;
    })}
  </ScrollView>;
}

export const workspaceViews = ['Today', 'Schedule', 'Suggestions', 'Settings'];

export function WorkspaceHeader({ entry, view, onChange, pinned }) {
  const progress = planProgress(entry);
  const c = useColors();
  return <>
    <View style={s.stack}>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>{entry.plan.title}</Copy>
        {pinned && <Badge>Pinned</Badge>}
      </View>
      <Progress value={progress.percent} />
      <Copy kind="small" tone="secondary">{progress.completed} of {progress.total} tasks complete · {entry.plan.days.length} days · {progress.percent}%</Copy>
    </View>
    <View style={[s.wrap, { gap: 4 }]}>
      {workspaceViews.map(label => <Tap key={label} accessibilityState={{ selected: view === label }}
        onPress={() => onChange(label)} style={{ flexGrow: 1, paddingHorizontal: 6,
          borderBottomWidth: 2, borderColor: label === view ? c.accent : c.edge }}>
        <Copy kind="label" tone={label === view ? 'accent' : 'secondary'}>{label}</Copy>
      </Tap>)}
    </View>
  </>;
}

export function DayNavigator({ plan, day, onChange }) {
  return <View style={s.row}>
    <Action compact icon="back" accessibilityLabel="Previous day" disabled={!day} onPress={() => onChange(day - 1)} />
    <Copy kind="title" style={{ flex: 1, textAlign: 'center' }}>Day {day + 1} of {plan.days.length}</Copy>
    <Action compact icon="next" accessibilityLabel="Next day" disabled={day === plan.days.length - 1} onPress={() => onChange(day + 1)} />
  </View>;
}
