import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, summarize } from '../../shared/model.js';
import { revisionRetention } from '../../shared/revision.js';
import { durationLabel } from '../../shared/planning.js';
import { exportJSON } from './files';
import { useWorkspace } from './state';
import { DesignPage, Notice, useAction } from './ui';
import { Action, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';

const modules = [
  ['Plan task', 'Learning Plans', 'task', 'tasks'],
  ['Practice', 'Coding Practice', 'entry', 'entries'],
  ['Review', 'Daily Revision', 'review', 'reviews'],
  ['Reading', 'Tech Feed & Reels', 'story', 'stories'],
  ['Daily reading', 'Daily Reading', 'lesson', 'lessons'],
  ['Daily focus', 'Daily Focus', 'task', 'tasks'],
  ['Project', 'Projects', 'project', 'projects'],
];
const dateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const label = day => dateLabel.format(new Date(day + 'T00:00:00Z'));
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const minutes = events => events.reduce((total, event) => total + (event.minutes || 0), 0);

function useRange(days) {
  const { state } = useWorkspace();
  const now = useWorkspaceClock();
  const stats = useMemo(() => {
    const summary = summarize(state, now, days);
    const activity = summary.activity.filter(event => event.day <= summary.day);
    const byDay = new Map();
    for (const event of activity) {
      if (!byDay.has(event.day)) byDay.set(event.day, []);
      byDay.get(event.day).push(event);
    }
    return { activity, byDay, day: summary.day, streak: summary.streak };
  }, [state, now, days]);
  return { state, ...stats };
}

export function AnalyticsScreen({ navigation }) {
  const c = useColors();
  const [days, setDays] = useState(7);
  const [expanded, setExpanded] = useState(false);
  const { state, activity, byDay, streak } = useRange(days);
  const action = useAction();
  const dates = [...byDay.keys()].sort().reverse();
  const details = day => navigation.navigate('AnalyticsDetails', { days, day });
  const metrics = [
    ['Activities', activity.length],
    ['Self-reported time', durationLabel(minutes(activity))],
    ['Learning streak', count(streak, 'day', 'days')],
    ['Completed plan tasks', activity.filter(event => event.type === 'Plan task').length],
  ];
  return <DesignPage navigation={navigation} title="Growth Analytics" contentStyle={[s.page, { gap: 16 }]}
    titleStyle={{ fontSize: 18 }}
    trailing={<Action compact icon="download" accessibilityLabel="Export activity" accessibilityHint="Export all recorded activity as JSON"
      disabled={action.busy} onPress={() => action.run(() => exportJSON('devorbit-activity.json', Object.values(state.events)))}>Export</Action>}>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <View style={[s.row, { padding: 4, borderWidth: 1, borderColor: c.edge, backgroundColor: c.panel, borderRadius: 32 }]}>
      {[7, 30, 90].map(n => <Tap key={n} aria-pressed={days === n} accessibilityState={{ selected: days === n }}
        style={[s.grow, { backgroundColor: days === n ? c.lowest : 'transparent', borderRadius: 28 }]}
        onPress={() => { setDays(n); setExpanded(false); }}>
        <Copy kind="label" tone={days === n ? 'text' : 'secondary'}>{n} days</Copy>
      </Tap>)}
    </View>
    <View style={[s.wrap, { alignItems: 'stretch' }]}>
      {metrics.map(([title, value]) => <Tap key={title} accessibilityLabel={title + ', ' + value}
        onPress={() => details()} style={{ width: '48%', flexGrow: 1, alignItems: 'stretch' }}>
        <Surface style={{ flexGrow: 1, padding: 14, gap: 6, justifyContent: 'space-between', borderRadius: 12 }}>
          <Copy kind="label" tone="secondary">{title}</Copy>
          <Copy kind="headline" tone={title === 'Learning streak' ? 'accent' : 'text'}>{value}</Copy>
        </Surface>
      </Tap>)}
    </View>
    <View style={s.stack}>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Activity by day</Copy>
        <Action compact onPress={() => details()}>Drill down</Action>
      </View>
      <Surface style={{ gap: 0, paddingVertical: 4 }}>
        {dates.length ? dates.slice(0, expanded ? dates.length : 7).map((day, i) => {
          const total = count(byDay.get(day).length, 'activity', 'activities');
          return <Tap key={day} accessibilityLabel={label(day) + ', ' + total} onPress={() => details(day)}
            style={[s.row, { minHeight: 50, borderTopWidth: i ? 1 : 0, borderColor: c.edge }]}>
            <Copy style={s.grow}>{label(day)}</Copy>
            <Copy kind="mono" tone={i ? 'secondary' : 'accent'}>{total}</Copy>
          </Tap>;
        }) : <Copy tone="secondary" style={{ paddingVertical: 16 }}>No activity in this range</Copy>}
        {dates.length > 7 && <Tap onPress={() => setExpanded(!expanded)}>
          <Copy kind="action" tone="accent">{expanded ? 'Show fewer days' : 'Show all active days'}</Copy>
        </Tap>}
      </Surface>
    </View>
  </DesignPage>;
}

// Match the original review event, even if the workspace timezone has since changed.
function recallFor(state, events) {
  const selected = new Set(events.filter(event => event.type === 'Review'));
  if (!selected.size) return null;
  const records = new Map([
    ...state.cards.map(card => ['review:' + card.id, card]),
    ...(state.revision?.items ?? []).map(item => ['revision:' + item.id, item]),
  ]);
  const history = [];
  for (const [key, event] of Object.entries(state.events)) {
    if (!selected.has(event)) continue;
    const record = records.get(key.slice(0, key.lastIndexOf(':')));
    const rating = record?.history?.find(review => review.at === event.at)?.rating;
    if (rating) history.push({ rating, topic: 'All' });
  }
  return revisionRetention(history)[0];
}

function MinutesChart({ activity, day, days }) {
  const c = useColors();
  const span = Math.ceil(days / 7);
  const bars = [];
  for (let offset = 1 - days; offset <= 0; offset += span) {
    const start = addDays(day, offset);
    const end = addDays(day, Math.min(0, offset + span - 1));
    const total = minutes(activity.filter(event => event.day >= start && event.day <= end));
    bars.push({ start, end, total });
  }
  const peak = Math.max(...bars.map(bar => bar.total));
  if (!peak) return null;
  return <Surface>
    <Copy heading kind="title">{span === 1 ? 'Minutes by day' : 'Minutes per ' + span + '-day period'}</Copy>
    <View style={[s.row, { gap: 3, alignItems: 'flex-end' }]}>
      {bars.map(({ start, end, total }) => <View key={start} accessible
        accessibilityLabel={(start === end ? start : start + ' through ' + end) + ', ' + total + ' minutes'}
        style={[s.grow, { alignItems: 'center' }]}>
        <Copy kind="caption">{total}</Copy>
        <View style={{ width: '72%', height: 72 * total / peak, backgroundColor: end === day ? c.accent : c.container, borderRadius: 4 }} />
        <Copy kind="caption" numberOfLines={1} adjustsFontSizeToFit tone="secondary">{start.slice(5).replace('-', '/')}</Copy>
      </View>)}
    </View>
  </Surface>;
}

export function AnalyticsDetailsScreen({ navigation, route }) {
  const { days, day } = route.params;
  const { state, activity, byDay, day: today } = useRange(days);
  const c = useColors();
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(30);
  const events = day ? byDay.get(day) ?? [] : activity;
  const recall = useMemo(() => recallFor(state, events), [state, events]);
  const grouped = new Map(modules.map(([type]) => [type, []]));
  const rows = [...modules];
  for (const event of events) {
    if (!grouped.has(event.type)) {
      grouped.set(event.type, []);
      rows.push([event.type, event.type, 'activity', 'activities']);
    }
    grouped.get(event.type).push(event);
  }
  const history = filter ? grouped.get(filter) ?? [] : events;
  const select = type => { setFilter(filter === type ? '' : type); setLimit(30); };
  return <DesignPage navigation={navigation} title="Analytics details" contentStyle={[s.page, { gap: 16 }]}
    titleStyle={{ fontSize: 18 }} trailing={<Copy kind="mono" tone="accent">{day ? label(day) : 'Last ' + days + ' days'}</Copy>}>
    <Surface style={{ gap: 4 }}>
      <Copy heading kind="title">Breakdown by module</Copy>
      {rows.map(([type, title, one, many], i) => {
        const items = grouped.get(type);
        if (i >= 4 && !items.length) return null;
        const time = minutes(items);
        const detail = type === 'Review' && recall ? recall.percent + '% recall' : time ? durationLabel(time) : '';
        const value = [count(items.length, one, many), detail].filter(Boolean).join(' · ');
        return <Tap key={type} disabled={!items.length} accessibilityLabel={title + ', ' + value}
          accessibilityState={{ selected: filter === type }} aria-pressed={filter === type} onPress={() => select(type)}
          style={[s.wrap, { justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.edge }]}>
          <Copy kind={filter === type ? 'action' : 'body'} tone={filter === type ? 'accent' : 'text'}>{title}</Copy>
          <Copy kind="mono" tone={filter === type || (!filter && !i) ? 'accent' : 'secondary'}>{value}</Copy>
        </Tap>;
      })}
      {!!recall && <Copy kind="small" tone="secondary">Recall counts Good or Easy ratings across {count(recall.total, 'rated review', 'rated reviews')}.</Copy>}
    </Surface>
    {!day && <MinutesChart activity={history} day={today} days={days} />}
    <View style={s.row}>
      <Copy heading kind="title" style={s.grow}>Activity history</Copy>
      {!!filter && <Action compact onPress={() => select('')}>Show all</Action>}
    </View>
    {!history.length ? <Copy tone="secondary">No activity in this range</Copy> : <Surface>
      {history.slice(0, limit).map((event, i) => <View key={event.at + '-' + i} style={{ gap: 4 }}>
        <Copy kind="action">{event.title}</Copy>
        <Copy kind="small" tone="secondary">{[event.type, label(event.day), event.minutes > 0 && durationLabel(event.minutes)].filter(Boolean).join(' · ')}</Copy>
      </View>)}
      {history.length > limit && <Action onPress={() => setLimit(limit + 30)}>Show more</Action>}
    </Surface>}
  </DesignPage>;
}
