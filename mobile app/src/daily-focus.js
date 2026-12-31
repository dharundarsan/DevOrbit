import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { focusTasks, problems } from '../../shared/catalog.js';
import { homeJourney } from '../../shared/home.js';
import { localDay, practiceStatus, summarize } from '../../shared/model.js';
import { useWorkspace } from './state';
import { destination } from './workspace-links';
import { DesignPage, Field, Icon, Notice, useAction } from './ui';
import { Action, Copy, layout as s, radius, Surface, Tap, useColors, useWorkspaceClock } from './native-design';

const activities = {
  feed: ['feed', 'Technical reading', 'Feed', 'Open Tech Feed'],
  reels: ['book', 'Engineering deep dive', 'Reels', 'Open Reels'],
  coding: ['code', 'Practice activity', 'Problem', 'Open problem'],
  roadmaps: ['map', 'Concept study', 'Roadmaps', 'Open Roadmaps'],
  revision: ['review', 'Review activity', 'ReviewHome', 'Open revision'],
};

export function DailyFocusScreen({ navigation }) {
  const { state } = useWorkspace();
  const now = useWorkspaceClock();
  const stats = summarize(state, now);
  const pinned = homeJourney(state, null, now).entry;
  const tasks = focusTasks.filter(([id]) => id !== 'review' || stats.due > 0 || state.focus[stats.day]?.review);
  const done = id => Boolean(state.focus[stats.day]?.[id]);
  const remaining = tasks.reduce((total, [id, , , minutes]) => total + (done(id) ? 0 : minutes), 0);
  // Keep the same suggestion when returning from a problem that was just solved.
  const [problem] = useState(() => problems.find(item => practiceStatus(state.practice, item) !== 'Solved') ?? problems[0]);
  const c = useColors();
  return <DesignPage main navigation={navigation} title="Daily Focus" contentStyle={s.page}
    trailing={pinned && <Action compact onPress={() => navigation.goBack()}>Back to plan</Action>}>
    <Surface style={s.row}>
      <View style={s.grow}>
        <Copy kind="label" tone="accent">Daily practice</Copy>
        <Copy heading kind="display">{remaining} min left</Copy>
        <Copy kind="small" tone="secondary">{pinned ? 'Your pinned plan progress stays saved.' : 'Practice independently, at your own pace.'}</Copy>
      </View>
      <View style={[s.target, { borderRadius: radius.full, backgroundColor: c.container }]}><Icon name="bolt" tint={c.onContainer} /></View>
    </Surface>
    <View style={s.stack}>
      <Copy heading kind="title">Today’s focus</Copy>
      {tasks.map(([id, title, source, minutes, page], index) => {
        const [icon, label] = activities[page];
        const complete = done(id);
        return <Tap key={id} accessibilityLabel={title + (complete ? ', complete' : '')}
          onPress={() => navigation.navigate('FocusTask', { id, day: stats.day, problemId: problem.id, count: tasks.length, index })}>
          <Surface style={[s.row, { width: '100%' }]} featured={page === 'coding' && !complete}>
            <Icon name={complete ? 'done' : icon} tint={complete ? c.success : c.accent} />
            <View style={s.grow}>
              <Copy kind="caption" tone={complete ? 'success' : 'accent'}>{label} · {complete ? 'Complete' : minutes + ' min'}</Copy>
              <Copy kind="title">{title}</Copy>
              <Copy kind="small" tone="secondary">{page === 'coding' ? problem.title + ' · ' + problem.topic : source}</Copy>
            </View>
            <Icon name={page === 'coding' && !complete ? 'watch' : 'next'} size={18} />
          </Surface>
        </Tap>;
      })}
    </View>
    {!pinned && <Action icon="plan" onPress={() => destination(navigation, 'Plans')}>Explore plans</Action>}
  </DesignPage>;
}

function Countdown({ minutes }) {
  const [end] = useState(() => Date.now() + minutes * 60000);
  const [seconds, setSeconds] = useState(minutes * 60);
  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [end]);
  return <View style={s.row}><Icon name="time" size={16} /><Copy kind="mono">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Copy></View>;
}

export function FocusTaskScreen({ navigation, route }) {
  const { id, day, problemId, index, count } = route.params;
  const { state, act } = useWorkspace();
  const [, title, source, minutes, page] = focusTasks.find(task => task[0] === id);
  const [, , screen, openLabel] = activities[page];
  const problem = page === 'coding' && problems.find(item => item.id === problemId);
  const action = useAction();
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(null);
  const complete = Boolean(state.focus[day]?.[id]);
  const save = () => action.run(async () => {
    const body = notes.trim();
    if (!body) throw new Error('Write a note before saving.');
    const result = await act({ type: 'note', id: saved?.id,
      item: { title: problem?.title ?? title, tag: 'Daily Focus', body, url: problem?.url ?? '' } });
    setSaved({ id: result.id, body });
  });
  const finish = () => action.run(async () => {
    if (day !== localDay(new Date(), state.preferences.timezone)) throw new Error('The day has changed. Go back to refresh Daily Focus.');
    await act({ type: 'focus', id, completed: !complete });
    navigation.goBack();
  });
  return <DesignPage navigation={navigation} title="Daily Focus" contentStyle={s.page}
    trailing={<Copy kind="label" tone="secondary">Task {index + 1} of {count}</Copy>}
    dock={<Action primary icon="done" disabled={action.busy} onPress={finish}>{complete ? 'Reopen activity' : 'Complete activity'}</Action>}>
    <View style={s.row}><Copy heading kind="headline" style={{ flex: 1 }}>{title}</Copy>
      {!complete && <Countdown minutes={minutes} />}</View>
    <Surface>
      <Copy kind="label" tone="accent">{problem?.topic ?? source} · {minutes} min target</Copy>
      <Copy heading kind="headline">{problem?.title ?? source}</Copy>
      <Copy tone="secondary">{problem ? problem.difficulty + ' · Explain your approach, test an edge case and estimate time and space complexity.' : 'Open ' + source + ' and capture one takeaway for your next review.'}</Copy>
    </Surface>
    <View style={s.stack}>
      <Field label={problem ? 'Invariant & complexity notes' : 'Learning notes'} multiline maxLength={10000}
        value={notes} onChangeText={setNotes} placeholder="Write your takeaways…" style={{ minHeight: 130 }} />
      <View style={s.wrap}>
        <Action icon="external" style={{ flexGrow: 1 }} onPress={() => destination(navigation, screen, problem ? { id: problem.id, provider: 'leetcode' } : undefined)}>{openLabel}</Action>
        <Action icon="pen" style={{ flexGrow: 1 }} disabled={action.busy || saved?.body === notes.trim()} onPress={save}>Save to Vault</Action>
      </View>
      {saved?.body === notes.trim() && <Copy tone="success" accessibilityLiveRegion="polite">Saved to Vault</Copy>}
      {action.error && <Notice error>{action.error}</Notice>}
    </View>
  </DesignPage>;
}
