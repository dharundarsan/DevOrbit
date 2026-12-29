import React, { useState } from 'react';
import { View } from 'react-native';
import { interviewCountdown, interviewRoles, interviewSchema, mockScenario, rolePreparation } from '../../shared/interview-prep.js';
import { useWorkspace } from './state';
import { Field, Notice, Sheet, useAction } from './ui';
import { Action, Copy, layout as s, Surface, Tap, useColors } from './native-design';

function countdown(date, today) {
  const days = interviewCountdown(date, today);
  return days < 0 ? 'Update your interview date' : days === 0 ? 'Today' : days === 1 ? '1 day left' : days + ' days left';
}

function GoalEditor({ today, onClose }) {
  const { state: { preferences }, act } = useWorkspace();
  const [role, setRole] = useState(preferences.interview?.role ?? interviewRoles[0]);
  const [date, setDate] = useState(preferences.interview?.date ?? '');
  const [minutes, setMinutes] = useState(String(preferences.dailyMinutes));
  const validDate = interviewSchema.safeParse({ role, date }).success && date >= today;
  const action = useAction();
  const save = () => action.run(async () => {
    if (!validDate) throw new Error('Enter today or a future interview date in YYYY-MM-DD format.');
    if (!/^\d+$/.test(minutes) || Number(minutes) < 15 || Number(minutes) > 240) throw new Error('Enter 15 to 240 minutes per day.');
    await act({ type: 'preferences', values: { ...preferences, dailyMinutes: Number(minutes), interview: { role, date } } });
    onClose();
  });
  return <Sheet title={preferences.interview ? 'Edit interview goal' : 'Your interview goal'} onClose={onClose}>
    <Copy tone="secondary">Choose a role, interview date and daily time budget.</Copy>
    <Copy kind="label">Target role</Copy>
    <View style={s.wrap}>{interviewRoles.map(item => <Action key={item} compact primary={item === role}
      accessibilityState={{ selected: item === role }} onPress={() => setRole(item)}>{item}</Action>)}</View>
    <Field label="Interview date" placeholder="YYYY-MM-DD" value={date} maxLength={10}
      keyboardType="number-pad" onChangeText={value => {
        const digits = value.replace(/\D/g, '').slice(0, 8);
        setDate([digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-'));
      }} />
    {validDate && <Copy tone="accent">{countdown(date, today)}</Copy>}
    <Field label="Minutes per day" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} />
    <Copy kind="small" tone="secondary">15–240 min supported</Copy>
    {action.error && <Notice error>{action.error}</Notice>}
    <View style={s.row}>
      <Action style={{ flex: 1 }} onPress={onClose}>Cancel</Action>
      <Action style={{ flex: 1 }} primary disabled={action.busy} onPress={save}>Save goal</Action>
    </View>
  </Sheet>;
}

export function InterviewGoal({ today }) {
  const { state: { preferences: { interview, dailyMinutes } } } = useWorkspace();
  const [editing, setEditing] = useState(false);
  return <Surface style={s.row}>
    <View style={s.grow}>
      <Copy kind="label" tone="accent">Interview goal</Copy>
      <Copy heading kind="title">{interview?.role ?? 'Set your target role'}</Copy>
      <Copy kind="small" tone="secondary">{interview ? interview.date + ' · ' + countdown(interview.date, today) + ' · ' : ''}{dailyMinutes} min/day</Copy>
    </View>
    <Action compact onPress={() => setEditing(true)}>{interview ? 'Edit' : 'Set goal'}</Action>
    {editing && <GoalEditor today={today} onClose={() => setEditing(false)} />}
  </Surface>;
}

export function Preparation({ role, navigation }) {
  const [mock, setMock] = useState(false);
  const scenario = mockScenario(role);
  const c = useColors();
  return <View style={s.stack}>
    <Copy heading kind="title">Prepare for {role.toLowerCase()} interviews</Copy>
    <View style={s.wrap}>{rolePreparation(role).map(item =>
      <Tap key={item.path} style={{ flexGrow: 1, flexBasis: 140, alignItems: 'stretch', backgroundColor: c.panel,
        borderRadius: 12, padding: 12, gap: 4 }} onPress={() => {
        const [path, query] = item.path.split('?');
        const params = new URLSearchParams(query);
        if (path === '/app/plans') navigation.navigate('PlanDetails', { planId: params.get('plan') });
        else if (path === '/app/roadmaps') navigation.navigate('Roadmaps', { path: params.get('path') });
        else setMock(true);
      }}>
        <Copy kind="action" tone="accent">{item.title}</Copy>
        <Copy kind="small" tone="secondary">{item.detail}</Copy>
      </Tap>)}</View>
    {mock && <Sheet title="Mock interview" onClose={() => setMock(false)}>
      <Copy heading kind="headline">{scenario.title}</Copy><Copy>{scenario.prompt}</Copy>
      <Copy kind="label" tone="accent">Follow-up</Copy><Copy>{scenario.followup}</Copy>
      <Action primary onPress={() => setMock(false)}>Done</Action>
    </Sheet>}
  </View>;
}
