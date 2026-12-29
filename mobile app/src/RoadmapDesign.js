import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import graph from '../../shared/roadmap-graph.json';
import metadata from '../../shared/roadmap-design-meta.json';
import { engineeringPaths, pathActivities } from '../../shared/engineering-paths.js';
import { problems, roadmap } from '../../shared/catalog.js';
import { practiceStatus, planDayAccess, planSchedule } from '../../shared/model.js';
import { taskIdentity } from '../../shared/planning.js';
import { useWorkspace } from './state';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';
import { DesignPage, Icon, IconButton, Notice, Progress, Row, SearchField, Segments, useAction } from './ui';
import { openLink } from './api';

const hours = items => Number((items.reduce((sum, item) => sum + item.minutes, 0) / 60).toFixed(1)) + ' hrs';
const groups = ['All paths', ...new Set(engineeringPaths.map(path => path.group))];
const overview = path => metadata.find(item => item.title === path.title);
const patternNames = graph.mobile.nodes.map(node => node.label === 'Sliding Win.' ? 'Sliding Window' : node.label);
const dependencies = {
  'Binary Search': ['Two Pointers', 'Stack'],
  Trees: ['Binary Search', 'Linked List'],
};
const patterns = patternNames.map((name, i) => {
  const [, description, parent] = roadmap.find(row => row[0] === name);
  const { left, top, width } = graph.mobile.nodes[i].position;
  return { name, description, parents: dependencies[name] || (parent ? [parent] : []),
    left: parseInt(left, 10), top: parseInt(top, 10), width: parseInt(width, 10),
    problems: problems.filter(item => item.topic === name) };
});

function PatternGraph({ selected, select, done }) {
  const c = useColors();
  return <View style={{ height: graph.mobile.height }}>
    <Svg pointerEvents="none" width="100%" height="100%" viewBox={graph.mobile.viewBox} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      {patterns.flatMap(node => node.parents.map(name => {
        const parent = patterns.find(item => item.name === name);
        const x = parent.left + parent.width / 2, y = parent.top + 44;
        const end = node.left + node.width / 2, mid = (node.top + y) / 2;
        return <Path key={name + node.name} d={`M${x} ${y} C${x} ${mid}, ${end} ${mid}, ${end} ${node.top}`}
          fill="none" strokeWidth={2} stroke={selected === name || selected === node.name ? c.accent : c.edge} />;
      }))}
    </Svg>
    {patterns.map(node => <Action compact key={node.name} accessibilityLabel={node.name} primary={selected === node.name}
      accessibilityState={{ selected: selected === node.name }} onPress={() => select(node.name)}
      style={{ position: 'absolute', top: node.top, left: node.left / 326 * 100 + '%', width: node.width / 326 * 100 + '%',
        paddingHorizontal: 2, paddingVertical: 3, borderRadius: 10, ...(done(node) && { borderColor: c.success }) }}>
      {node.name}
    </Action>)}
  </View>;
}

function PatternDetails({ pattern, navigation }) {
  const { state } = useWorkspace();
  const { name, description, problems: related } = pattern;
  const plan = {
    title: name + ' practice', category: 'Coding', level: 'Beginner to intermediate', mode: 'flexible',
    desc: description, goal: 'Solve the ' + name + ' problems and explain the approach.', sources: [],
    days: related.map(item => ({ topic: name, tasks: [{ kind: 'Practice', title: item.title,
      source: 'LeetCode', url: item.url, page: 'coding', minutes: item.difficulty === 'Easy' ? 20 : 35 }] })),
  };
  return <Surface featured>
    <Copy heading kind="headline">{name}</Copy>
    <Copy>{description}</Copy>
    <Copy kind="small" tone="secondary">Prerequisites · {pattern.parents.join(' / ') || 'None'}</Copy>
    {related.map(item => <Row key={item.id} title={item.title} icon="practice"
      description={item.difficulty + ' · ' + practiceStatus(state.practice, item)}
      onPress={() => navigation.navigate('Problem', { id: item.id, provider: 'leetcode' })} />)}
    <Action primary icon="bolt" onPress={() => navigation.navigate('PracticeTracker', { topic: name })}>Practice {name}</Action>
    <Action icon="plan" onPress={() => navigation.navigate('PlanEditor', { plan })}>Add to Learning Plan</Action>
  </Surface>;
}

export default function RoadmapDesign({ navigation, initialPath }) {
  const { state } = useWorkspace();
  const [tab, setTab] = useState(initialPath ? 'paths' : 'dsa');
  const [group, setGroup] = useState(groups[0]);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [list, setList] = useState(true);
  const [selected, select] = useState('Two Pointers');
  useEffect(() => {
    if (engineeringPaths.some(path => path.id === initialPath)) {
      setTab('paths');
      navigation.setParams({ path: null });
      navigation.navigate('PathSyllabus', { path: initialPath });
    }
  }, [initialPath, navigation]);
  const needle = query.trim().toLowerCase();
  const visible = engineeringPaths.filter(path => (group === groups[0] || path.group === group) &&
    [path.title, path.description, ...path.modules.map(item => item.title), ...(overview(path)?.skills ?? [])]
      .join(' ').toLowerCase().includes(needle));
  const done = node => node.problems.length > 0 && node.problems.every(item => practiceStatus(state.practice, item) === 'Solved');
  const pattern = patterns.find(node => node.name === selected);
  return <DesignPage navigation={navigation} title="Roadmaps" contentStyle={[s.page, { gap: 14 }]}
    trailing={tab === 'dsa' ? <>
      <IconButton name="map" label="Graph view" selected={!list} onPress={() => setList(false)} />
      <IconButton name="list" label="List view" selected={list} onPress={() => setList(true)} />
    </> : <IconButton name="search" label="Search roadmaps" selected={searching} onPress={() => { setSearching(!searching); setQuery(''); }} />}>
    <Segments label="Roadmap type" items={[['dsa', 'DSA patterns'], ['paths', 'Engineering paths']]} value={tab} onChange={setTab} />
    {tab === 'dsa' ? <>
      {list ? <View style={s.stack}>
        {patterns.map((node, i) => <React.Fragment key={node.name}>
          <Tap accessibilityLabel={node.name} accessibilityState={{ selected: node === pattern }} onPress={() => select(node.name)} style={{ alignItems: 'stretch' }}>
            <Surface featured={node === pattern} style={[s.row, { padding: 12 }]}>
              <Copy kind="mono" tone="accent">{i + 1}.</Copy>
              <View style={s.grow}>
                <Copy kind="action">{node.name}</Copy>
                <Copy kind="small" tone="secondary">{done(node) ? 'Done · ' : ''}Prereq · {node.parents.join(' / ') || 'None'}</Copy>
              </View>
              <Icon name={node === pattern ? 'down' : 'next'} />
            </Surface>
          </Tap>
          {node === pattern && <PatternDetails pattern={pattern} navigation={navigation} />}
        </React.Fragment>)}
      </View> : <>
        <PatternGraph selected={selected} select={select} done={done} />
        <PatternDetails pattern={pattern} navigation={navigation} />
      </>}
    </> : <>
      {searching && <SearchField placeholder="Search paths" value={query} onChangeText={setQuery} />}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {groups.map(value => <Action compact key={value} primary={group === value} accessibilityState={{ selected: group === value }}
          onPress={() => setGroup(value)}>{value === 'Infra & Quality' ? 'Infrastructure & Quality' : value}</Action>)}
      </ScrollView>
      {!visible.length && <Copy>No paths match these filters.</Copy>}
      {visible.map(path => <Surface key={path.id}>
        <View style={s.wrap}><Badge>{path.group}</Badge><Copy kind="small" tone="secondary">{path.modules.length} modules · {hours(pathActivities(path))}</Copy></View>
        <Copy heading kind="headline">{path.title}</Copy>
        <Copy tone="secondary">{overview(path)?.description || path.description}</Copy>
        <View style={s.wrap}>{overview(path)?.skills?.map(skill => <Badge key={skill}>{skill}</Badge>)}</View>
        <View style={s.row}>
          <Action style={s.grow} onPress={() => navigation.navigate('PathSyllabus', { path: path.id })}>Syllabus</Action>
          <Action style={s.grow} primary onPress={() => navigation.navigate('PathSchedule', { path: path.id })}>Add to plan</Action>
        </View>
      </Surface>)}
    </>}
  </DesignPage>;
}

// Plan tasks retain their path source and scheduled title. Never infer completion from a shared URL.
function scheduledTasks(state, path) {
  const entries = state.enrollments.filter(entry => entry.plan.days.some(day => day.tasks.some(task => task.source === path.title)));
  const entry = entries.find(item => item.id === state.activePlan) || entries[0];
  if (!entry) return [];
  return entry.plan.days.flatMap((day, d) => day.tasks.flatMap((task, i) => {
    if (task.source !== path.title) return [];
    const title = task.title.replace(/ · Continued session$/, '').replace(/ · Part \d+\/\d+$/, '');
    const module = path.modules.find(item => item.activities.some(activity => activity.title === title))
      || path.modules.find(item => item.title === day.topic);
    return [{ entry, day: d, index: i, task, moduleId: module?.id, done: !!entry.done[d + ':' + i] }];
  }));
}

export function PathSyllabus({ navigation, route }) {
  const { state } = useWorkspace();
  const path = engineeringPaths.find(item => item.id === route.params.path);
  const [expanded, setExpanded] = useState(0);
  const tasks = scheduledTasks(state, path);
  return <DesignPage navigation={navigation} title="Path syllabus" backLabel="Back to Engineering paths" contentStyle={s.page}
    dock={<Action primary accessibilityLabel="Add to plan" icon="plan" onPress={() => navigation.navigate('PathSchedule', { path: path.id })}>Add syllabus to Learning Plan</Action>}>
    <Surface>
      <View style={s.wrap}><Badge>{path.group}</Badge><Copy kind="small">{path.modules.length} modules · {hours(pathActivities(path))}</Copy></View>
      <Copy heading kind="headline">{path.title}</Copy>
      <Copy>{overview(path)?.description || path.description}</Copy>
      <Copy kind="small" tone="secondary">{path.level} · {Math.ceil(pathActivities(path).reduce((sum, item) => sum + item.minutes, 0) / 420)} weeks at 1 hr/day</Copy>
      <Copy kind="label">Prerequisites</Copy>
      <Copy tone="secondary">{path.prerequisites.join(' · ')}</Copy>
      {!!tasks.length && <>
        <Copy kind="action">{tasks.filter(row => row.done).length} of {tasks.length} scheduled activities complete</Copy>
        <Progress value={100 * tasks.filter(row => row.done).length / tasks.length} />
        <Action onPress={() => navigation.navigate('PlanDetails', { enrollmentId: tasks[0].entry.id })}>Open plan · {tasks[0].entry.plan.title}</Action>
      </>}
    </Surface>
    <Copy heading kind="title">Syllabus modules</Copy>
    {path.modules.map((module, i) => <Surface key={module.id} featured={i === expanded}>
      <Tap accessibilityLabel={module.title} accessibilityState={{ expanded: expanded === i }} style={s.row}
        onPress={() => setExpanded(i === expanded ? -1 : i)}>
        <View style={s.grow}>
          <Copy kind="label" tone="accent">Module {i + 1} · {hours(module.activities)}</Copy>
          <Copy kind="title">{module.title}</Copy>
          <Copy tone="secondary" kind="small">{module.activities.length} activities · {module.activities.filter(item => item.url).length} linked</Copy>
        </View>
        <Icon name={expanded === i ? 'down' : 'next'} />
      </Tap>
      {expanded === i && <>
        {!!module.description && <Copy>{module.description}</Copy>}
        {module.activities.map(item => <Copy key={item.id} kind="small">{item.title} · {item.minutes} min</Copy>)}
        <Action onPress={() => navigation.navigate('RoadmapTopic', { path: path.id, module: module.id })}>Topic details</Action>
      </>}
    </Surface>)}
  </DesignPage>;
}

export function RoadmapTopic({ navigation, route }) {
  const { state, act } = useWorkspace();
  const now = useWorkspaceClock();
  const action = useAction();
  const path = engineeringPaths.find(item => item.id === route.params.path);
  const module = path.modules.find(item => item.id === route.params.module);
  const rows = scheduledTasks(state, path).filter(row => row.moduleId === module.id);
  const done = rows.filter(row => row.done).length;
  const open = url => action.run(() => openLink(url));
  const note = state.notes.find(item => item.title === module.title && item.url === path.url);
  return <DesignPage navigation={navigation} title="Topic details" contentStyle={s.page}>
    <View style={s.stack}>
      <Copy kind="mono" tone="accent">{path.title} · Module {path.modules.indexOf(module) + 1}</Copy>
      <Copy heading kind="headline">{module.title}</Copy>
      <Copy>{module.description || module.activities[0].title}</Copy>
    </View>
    <Surface>
      <Copy kind="title">Learning resources</Copy>
      {module.activities.map(item => <Row key={item.id} title={item.title} icon={item.url ? 'external' : 'pen'}
        description={item.kind + ' · ' + item.minutes + ' min' + (item.optional ? ' · Optional' : '')}
        onPress={() => item.url ? open(item.url) : navigation.navigate('Vault')} />)}
    </Surface>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Surface>
      <Copy kind="title">Scheduled activities</Copy>
      {rows.length ? <>
        <Copy>{done === rows.length ? 'Topic complete' : done + ' of ' + rows.length + ' complete'}</Copy>
        <Progress value={100 * done / rows.length} />
        {rows.map(({ entry, task, index, day, done: completed }) => {
          const access = planDayAccess(entry.plan, day, planSchedule(entry, state.preferences.timezone, now).currentDay);
          return <View key={taskIdentity(entry, day, index)} style={s.stack}>
            <Copy kind="action">{task.title}</Copy>
            <Copy kind="small" tone="secondary">Day {day + 1} · {task.minutes} min · {entry.plan.title}</Copy>
            {access === 'editable' ? <Action primary={!completed} disabled={action.busy}
              onPress={() => action.run(() => act({ type: 'plan-task', id: entry.id, day, task: index,
                taskId: taskIdentity(entry, day, index), completed: !completed }))}>
              {completed ? 'Reopen activity' : 'Mark activity complete'}
            </Action> : <Copy>{completed ? 'Completed' : access === 'future' ? 'Scheduled for a future day' : 'Read-only'}</Copy>}
          </View>;
        })}
      </> : <>
        <Copy tone="secondary">Schedule this module to track your progress here.</Copy>
        <Action primary onPress={() => navigation.navigate('PathSchedule', { path: path.id })}>Add to plan</Action>
      </>}
    </Surface>
    <Surface>
      <Copy kind="title">Notes</Copy>
      {!!note && <Copy numberOfLines={5}>{note.body}</Copy>}
      <Action icon="pen" onPress={() => navigation.navigate('Note', note ? { id: note.id } : {
        draft: { title: module.title, tag: path.title, url: path.url },
      })}>{note ? 'Edit topic note' : 'Write a topic note'}</Action>
    </Surface>
  </DesignPage>;
}
