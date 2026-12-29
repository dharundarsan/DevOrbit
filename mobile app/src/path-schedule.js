import React, { useState } from 'react';
import { View } from 'react-native';
import { engineeringPaths, pathActivities, pathSchedule, combinePathSchedule } from '../../shared/engineering-paths.js';
import { addDays, localDay, planSchedule, assertPathPreviewDay } from '../../shared/model.js';
import { useWorkspace } from './state';
import { DesignPage, Field, Icon, Notice, useAction } from './ui';
import { Action, Copy, Surface, Tap, layout as s } from './native-design';

const draft = ({ id, title, minutes }) => ({ id, title, minutes });

export default function PathScheduleScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const path = engineeringPaths.find(item => item.id === route.params.path);
  const activities = pathActivities(path);
  const [target, setTarget] = useState(state.activePlan || '');
  const [pace, setPace] = useState(60);
  const [placement, setPlacement] = useState('after');
  const [selected, setSelected] = useState(() => activities.map(draft));
  const [split, setSplit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const entry = state.enrollments.find(item => item.id === target);
  const schedule = entry && planSchedule(entry, state.preferences.timezone, now);
  const zone = entry?.timezone ?? state.preferences.timezone;
  const previewDay = localDay(now, zone);
  const included = item => selected.some(row => row.id === item.id);
  const count = path.modules.filter(module => module.activities.some(included)).length;
  let days = [], issue = '', offset = entry?.plan.days.length ?? 0;
  try {
    days = pathSchedule(path, selected, pace, split);
    if (entry && placement === 'together') {
      const combined = combinePathSchedule(entry.plan.days, days, pace, split, schedule.currentDay);
      offset = combined.offset;
      days = combined.days.slice(offset);
    }
    if (target && !entry) issue = 'Choose an available plan.';
    else if (entry && schedule.currentDay > entry.plan.days.length) issue = 'This plan ended before today. Create a new plan.';
    else if (offset + days.length > 90) issue = 'Combined schedule exceeds 90 days.';
  } catch (error) { issue = error.message; }
  if (entry?.plan.sources.some(source => source.name === 'Engineering path: ' + path.id)) {
    issue = 'Already added. Edit the activities in Plans.';
  }
  const start = entry ? addDays(schedule.start, offset) : previewDay;
  const change = (setter, value) => {
    action.setError('');
    setReviewed(false);
    setter(value);
  };
  const update = (id, values) => change(setSelected, selected.map(row => row.id === id ? { ...row, ...values } : row));
  const save = () => action.run(async () => {
    try {
      assertPathPreviewDay(previewDay, zone);
      await act({ type: 'path-plan', pathId: path.id, pathVersion: path.version, target, previewDay,
        placement: entry ? placement : 'after', revision: entry?.editVersion ?? 0, pace, activities: selected, split, reviewed });
      navigation.replace('Plans');
    } catch (error) {
      setNow(new Date());
      setReviewed(false);
      throw error;
    }
  });
  return <DesignPage navigation={navigation} title="Add to study plan" contentStyle={s.page}
    dock={<View style={s.stack}>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy || !!issue || !reviewed} onPress={save}
        accessibilityLabel={'Add ' + count + ' modules to plan'}>Add {count} {count === 1 ? 'module' : 'modules'} to plan</Action>
    </View>}>
    <Copy heading kind="headline">{path.title}</Copy>
    <Surface>
      <Copy kind="title">1. Target learning plan</Copy>
      {[...state.enrollments.map(item => ({ id: item.id, name: item.plan.title,
        note: (item.id === state.activePlan ? 'Active' : 'Enrolled') + ' · ' + Math.round(item.plan.days.flatMap(day => day.tasks)
          .reduce((sum, task) => sum + task.minutes, 0) / item.plan.days.length) + ' min/day' })),
        { id: '', name: 'Create new plan', note: 'Start a personal ' + path.title + ' plan' }].map(item =>
        <Tap key={item.id} style={s.row} accessibilityLabel={item.name} accessibilityState={{ selected: item.id === target }}
          onPress={() => change(setTarget, item.id)}>
          <Icon name={item.id === target ? 'done' : 'circle'} />
          <View style={s.grow}><Copy kind="action">{item.name}</Copy><Copy kind="small" tone="secondary">{item.note}</Copy></View>
        </Tap>)}
      {entry && <>
        <Copy kind="label">When to study this path</Copy>
        {[['after', 'After the existing plan'], ['together', 'Study both together']].map(([value, label]) =>
          <Action key={value} primary={placement === value} accessibilityState={{ selected: placement === value }}
            onPress={() => change(setPlacement, value)}>{label}</Action>)}
        <Copy kind="small" tone="secondary">{placement === 'together' ? 'Use spare time from today onward. Remaining work extends the plan.' : 'Start after the existing schedule.'}</Copy>
      </>}
    </Surface>
    <Surface>
      <Copy kind="title">2. Daily study pace</Copy>
      <View style={s.wrap}>{[[30, '30m / day'], [60, '1 hr / day'], [90, '1.5h / day']].map(([value, label]) =>
        <Action compact key={value} primary={pace === value} accessibilityState={{ selected: pace === value }}
          onPress={() => change(setPace, value)}>{label}</Action>)}</View>
      <Action primary={split} accessibilityState={{ selected: split }} onPress={() => change(setSplit, !split)}>Split long activities</Action>
      {!!issue && <Notice error>{issue}</Notice>}
    </Surface>
    <Surface>
      <Copy kind="title">3. Modules to include · {count}/{path.modules.length}</Copy>
      {path.modules.map((module, i) => {
        const checked = module.activities.every(included);
        return <Tap key={module.id} accessibilityRole="checkbox" accessibilityLabel={module.title}
          accessibilityState={{ checked: checked || (module.activities.some(included) ? 'mixed' : false) }} style={s.row}
          onPress={() => change(setSelected, checked ? selected.filter(row => !module.activities.some(item => item.id === row.id))
            : [...selected, ...module.activities.filter(item => !included(item)).map(draft)])}>
          <Icon name={checked ? 'done' : 'circle'} />
          <Copy style={s.grow}>{i + 1}. {module.title}</Copy>
          <Copy kind="small" tone="secondary">{module.activities.reduce((n, item) => n + item.minutes, 0)} min</Copy>
        </Tap>;
      })}
      <Action accessibilityState={{ expanded: editing }} onPress={() => setEditing(!editing)}>Edit activities / exclusions</Action>
      {editing && <>
        <Action onPress={() => change(setSelected, selected.filter(row => !activities.find(item => item.id === row.id).optional))}>Exclude optional reflections</Action>
        {activities.map(item => {
          const row = selected.find(value => value.id === item.id);
          return <View key={item.id} style={s.stack}>
            <Action accessibilityState={{ selected: !!row }} onPress={() => change(setSelected,
              row ? selected.filter(value => value !== row) : [...selected, draft(item)])}>
              {row ? 'Included' : 'Excluded'} · {item.optional ? 'Optional' : 'Core'} · {item.title}
            </Action>
            {row && <>
              <Field label="Title" accessibilityLabel={'Title ' + row.id} maxLength={240} value={row.title} onChangeText={title => update(row.id, { title })} />
              <Field label="Minutes" accessibilityLabel={'Minutes ' + row.id} keyboardType="number-pad" value={String(row.minutes || '')}
                onChangeText={value => update(row.id, { minutes: Number(value) })} />
            </>}
          </View>;
        })}
      </>}
    </Surface>
    <Surface>
      <Copy kind="title">4. Review schedule</Copy>
      <Copy>Existing activities stay in your personal plan. The selected plan will be pinned to Today.</Copy>
      {!issue && <>
        <Copy kind="mono" tone="accent">{start} – {addDays(start, days.length - 1)}</Copy>
        <Copy>{selected.length} activities · {days.length} sessions</Copy>
        <Action accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>Review scheduled days</Action>
        {expanded && days.map((day, i) => <View key={i} style={s.stack}>
          <Copy kind="action">{addDays(start, i)} · {day.topic}</Copy>
          {day.tasks.map((task, j) => <Copy key={j} kind="small">{task.title} · {task.minutes} min</Copy>)}
        </View>)}
      </>}
      <Action primary={reviewed} disabled={!!issue} accessibilityState={{ selected: reviewed }}
        onPress={() => { action.setError(''); setReviewed(!reviewed); }}>
        {reviewed ? 'Schedule reviewed' : 'Review and accept schedule / exclusions'}
      </Action>
    </Surface>
  </DesignPage>;
}
