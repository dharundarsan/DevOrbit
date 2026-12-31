import { useEditorExit } from './SystemStates';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  filterProjects, githubRepository, hoursLabel, popularStacks, projectDifficulties, projectFromTemplate,
  projectItem, projectProgress, projectStats, projectStatuses, projectTemplates, projectTracks, suggestedProjectSteps,
} from '../../shared/projects.js';
import { safeURL } from '../../shared/model.js';
import { openLink } from './api';
import { useWorkspace } from './state';
import { Action, Badge, Copy, Surface, Tap, layout as s } from './native-design';
import { Confirm, DesignPage, Field, Icon, Notice, Progress, SearchField, Select, Sheet, useAction } from './ui';

function hours(value, limit) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > limit) throw new Error('Enter hours between 0 and ' + limit + '.');
  return number;
}

function evidence(value) {
  const url = value.trim();
  if (url && !safeURL(url)) throw new Error('Enter a complete HTTP or HTTPS link.');
  return url;
}

function nextStatus(status) {
  return status === 'Backlog' ? 'In progress' : 'Completed';
}

export function ProjectsHome({ navigation }) {
  const { state, act, pending } = useWorkspace();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [suggest, setSuggest] = useState(false);
  const action = useAction();
  const stats = projectStats(state.projects);
  const order = ['In progress', 'Backlog', 'Completed'];
  const items = filterProjects(state.projects, { query, status }).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const create = template => {
    setSuggest(false);
    setStatus('All');
    setQuery('');
    navigation.navigate('ProjectEdit', { template });
  };
  return <DesignPage title="Build Projects" navigation={navigation} contentStyle={[s.page, { gap: 16 }]}
    trailing={<Action compact primary icon="plus" accessibilityLabel="New project" onPress={() => create()}>New</Action>}>
    <View style={s.row}>
      <Surface style={s.grow}>
        <Copy kind="small" tone="secondary">Active builds</Copy>
        <Copy kind="title">{stats.active} · {stats.steps}/{stats.total} steps</Copy>
      </Surface>
      <Surface style={s.grow}>
        <Copy kind="small" tone="secondary">Time &amp; repos</Copy>
        <Copy kind="title">{hoursLabel(stats.hours)} · {stats.repos} {stats.repos === 1 ? 'repo' : 'repos'}</Copy>
      </Surface>
    </View>
    <View style={s.stack}>
      <SearchField placeholder="Filter projects or tech stack" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {['All', ...projectStatuses].map(value => <Action compact key={value} primary={value === status}
          accessibilityState={{ selected: value === status }} onPress={() => setStatus(value)}>{value}</Action>)}
      </ScrollView>
    </View>
    {!!action.error && <Notice error>{action.error}</Notice>}
    {!items.length && <Surface>
      <Copy heading kind="headline">{state.projects.length ? 'No matching projects' : 'Start your first build'}</Copy>
      <Copy tone="secondary">{state.projects.length ? 'Try a different status or search term.' : 'Choose a project idea or start with a small milestone of your own.'}</Copy>
      {state.projects.length ? <Action onPress={() => { setStatus('All'); setQuery(''); }}>Clear filters</Action>
        : <Action primary onPress={() => create()}>Create a project</Action>}
    </Surface>}
    {items.map(project => {
      const item = projectItem(project);
      const progress = projectProgress(item);
      const next = item.milestones.find(step => !step.completed);
      const repo = githubRepository(item.url);
      const open = () => navigation.navigate('Project', { id: project.id });
      return <Surface key={project.id} featured={item.status === 'In progress'}>
        <View style={s.row}>
          <Badge>{item.status}</Badge>
          <Copy kind="small" tone="secondary" style={{ marginLeft: 'auto' }}>{progress.percent}% of milestones · {hoursLabel(item.hoursLogged)}</Copy>
        </View>
        <Tap accessibilityLabel={'Open ' + item.title} style={{ alignItems: 'stretch', gap: 6 }} onPress={open}>
          <Copy heading kind="headline">{item.title}</Copy>
          <Copy kind="label" tone="secondary">{[item.track, ...item.techStack].join(' · ')}</Copy>
          {!!item.goal && <Copy numberOfLines={2}>{item.goal}</Copy>}
        </Tap>
        <Progress value={progress.percent} label={item.title + ' milestones'} />
        <Copy kind="small" tone="secondary">{progress.completed}/{progress.total} milestones · {item.difficulty} · Est. {hoursLabel(item.estimatedHours)}</Copy>
        {next && item.status === 'In progress' && <Copy kind="label">Next · {next.title}</Copy>}
        {!!safeURL(item.url) && <Tap accessibilityRole="link" accessibilityLabel={'Open evidence for ' + item.title}
          style={s.row} onPress={() => action.run(() => openLink(item.url))}>
          <Icon name="external" size={16} /><Copy kind="small" tone="accent">{repo ? 'github.com/' + repo : 'Project evidence'}</Copy>
        </Tap>}
        <View style={s.wrap}>
          <Action compact onPress={open}>{progress.total ? 'View project' : 'Add a milestone'}</Action>
          {item.status !== 'Completed' && <Action compact primary disabled={pending || action.busy}
            onPress={() => action.run(() => act({ type: 'project', id: project.id, item: { ...item, status: nextStatus(item.status) } }))}>
            {item.status === 'Backlog' ? 'Start building' : 'Mark completed'}
          </Action>}
        </View>
      </Surface>;
    })}
    <Action icon="mentor" onPress={() => setSuggest(true)}>Suggest project</Action>
    {suggest && <Sheet title="Choose a project to build" onClose={() => setSuggest(false)}>
      {projectTemplates.map(project => <Tap key={project.id} accessibilityLabel={project.title}
        style={{ alignItems: 'stretch' }} onPress={() => create(project.id)}>
        <Surface>
          <Copy kind="title">{project.title}</Copy><Copy>{project.goal}</Copy>
          <Copy kind="small" tone="secondary">{project.milestones.length} milestones · {project.techStack.join(' · ')}</Copy>
        </Surface>
      </Tap>)}
    </Sheet>}
  </DesignPage>;
}

function MilestoneSheet({ step, project, onClose, onSave, onRemove }) {
  const [title, setTitle] = useState(step?.title ?? '');
  const [description, setDescription] = useState(step?.description ?? '');
  const [estimate, setEstimate] = useState(String(step?.hours ?? 1));
  const [completed, setCompleted] = useState(step?.completed ?? false);
  const [removing, setRemoving] = useState(false);
  const action = useAction();
  const save = () => action.run(async () => {
    if (!title.trim()) throw new Error('Enter a milestone title.');
    await onSave({ id: step?.id ?? randomUUID(), title: title.trim(), description: description.trim(),
      hours: hours(estimate, 1000), completed });
    onClose();
  });
  if (removing) return <Sheet title="Remove milestone" onClose={() => { if (!action.busy) setRemoving(false); }}>
    <Copy>Remove “{step.title}” from this project?</Copy>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Action disabled={action.busy} onPress={() => setRemoving(false)}>Cancel</Action>
    <Action disabled={action.busy} onPress={() => action.run(async () => {
      await onRemove(step.id);
      onClose();
    })}><Copy tone="danger">Confirm removal</Copy></Action>
  </Sheet>;
  return <Sheet title={step ? 'Milestone details' : 'New milestone'} onClose={() => { if (!action.busy) onClose(); }}
    dock={<Action primary disabled={action.busy} onPress={save}>Save milestone</Action>}>
    <Field label="Milestone title" value={title} maxLength={240} onChangeText={setTitle} />
    {!step && <Action compact icon="mentor" onPress={() => setTitle(suggestedProjectSteps(project)[0]?.title ??
      'Document one edge case and expected behavior')}>Suggest a step</Action>}
    <Field multiline label="Implementation notes" value={description} maxLength={500} onChangeText={setDescription} />
    <Field label="Estimated hours" value={estimate} keyboardType="decimal-pad" onChangeText={setEstimate} />
    <Tap accessibilityRole="checkbox" accessibilityLabel="Milestone complete" accessibilityState={{ checked: completed }}
      style={s.row} onPress={() => setCompleted(!completed)}>
      <Icon name={completed ? 'done' : 'circle'} /><Copy>Milestone complete</Copy>
    </Tap>
    {!!action.error && <Notice error>{action.error}</Notice>}
    {step && <Action disabled={action.busy} onPress={() => { action.setError(''); setRemoving(true); }}>Remove milestone</Action>}
  </Sheet>;
}

function Milestones({ project, onChange, disabled, suggest }) {
  const [editing, setEditing] = useState(null);
  const toggle = useAction();
  const steps = project.milestones;
  const stats = projectProgress(project);
  const next = steps.find(step => !step.completed);
  const replace = step => onChange(steps.map(item => item.id === step.id ? step : item));
  return <Surface>
    <View style={s.row}>
      <Copy heading kind="title" style={s.grow}>Milestones ({stats.completed}/{stats.total})</Copy>
      <Action compact icon="plus" accessibilityLabel="Add milestone" disabled={disabled || steps.length >= 100}
        onPress={() => setEditing('new')}>Add</Action>
    </View>
    {next ? <Copy kind="label" tone="accent">Next · {next.title}</Copy> :
      <Copy tone="secondary">{steps.length ? 'All milestones complete' : 'Add a small step to start tracking progress.'}</Copy>}
    {steps.map((step, index) => <View key={step.id} style={s.row}>
      <Tap accessibilityRole="checkbox" accessibilityLabel={step.title} accessibilityState={{ checked: step.completed, disabled }}
        disabled={disabled} onPress={() => toggle.run(() => replace({ ...step, completed: !step.completed }))}>
        <Icon name={step.completed ? 'done' : 'circle'} size={24} />
      </Tap>
      <Tap accessibilityLabel={'Edit milestone ' + (index + 1)} disabled={disabled} style={[s.row, s.grow]} onPress={() => setEditing(step)}>
        <View style={s.grow}>
          <Copy kind="action" style={step.completed ? { textDecorationLine: 'line-through' } : null}>{step.title}</Copy>
          <Copy kind="small" tone="secondary" numberOfLines={2}>{[hoursLabel(step.hours), step.description].filter(Boolean).join(' · ')}</Copy>
        </View>
        <Icon name="next" size={17} />
      </Tap>
    </View>)}
    {!!toggle.error && <Notice error>{toggle.error}</Notice>}
    {!!suggest && <Action disabled={disabled || !project.title.trim() || steps.length >= 100} icon="mentor" onPress={suggest}>Suggest steps</Action>}
    {editing && <MilestoneSheet project={project} step={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
      onSave={step => editing === 'new' ? onChange([...steps, step]) : replace(step)}
      onRemove={id => onChange(steps.filter(item => item.id !== id))} />}
  </Surface>;
}

function MissingProject({ navigation }) {
  return <DesignPage navigation={navigation} title="Project not found" contentStyle={s.page}>
    <Action onPress={() => navigation.navigate('Projects')}>Back to projects</Action>
  </DesignPage>;
}

export function ProjectEditor({ navigation, route }) {
  const { state, act, pending } = useWorkspace();
  const existing = state.projects.find(item => item.id === route.params?.id);
  const [draft, setDraft] = useState(() => {
    const item = projectItem(existing ?? projectFromTemplate(route.params?.template));
    const repo = route.params?.repository;
    if (repo) {
      item.url = 'https://github.com/' + repo;
      if (!existing) item.title = repo.split('/')[1];
    }
    return item;
  });
  const [estimate, setEstimate] = useState(String(draft.estimatedHours || ''));
  const [custom, setCustom] = useState('');
  const [message, setMessage] = useState('');
  const action = useAction();
  const editor = useEditorExit(navigation, [draft, estimate, custom], draft.title.trim() || 'this project', action.busy);
  const busy = pending || action.busy;
  const change = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const stacks = draft.techStack;
  const addStack = () => {
    if (!custom.trim()) return;
    change('techStack', [...new Set([...stacks, custom.trim()])]);
    setCustom('');
  };
  const save = () => action.run(async () => {
    if (!draft.title.trim()) throw new Error('Enter a project title.');
    const techStack = custom.trim() ? [...new Set([...stacks, custom.trim()])] : stacks;
    if (techStack.length > 16) throw new Error('Choose up to 16 technologies.');
    const item = { ...draft, url: evidence(draft.url), techStack, estimatedHours: hours(estimate, 10000) };
    const result = await act({ type: 'project', id: existing?.id, item });
    editor.finish(() => existing ? navigation.goBack() : navigation.replace('Project', { id: result.id }));
  });
  if (route.params?.id && !existing) return <MissingProject navigation={navigation} />;
  return <DesignPage title={existing ? 'Edit project' : 'Create project'} navigation={navigation} contentStyle={s.page}
    dock={<View style={s.stack}>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <View style={s.row}>
        <Action disabled={busy} onPress={() => navigation.goBack()}>Cancel</Action>
        <Action primary style={s.grow} disabled={busy} onPress={save}>Save project</Action>
      </View>
    </View>}>
    {editor.prompt}
    <Surface>
      <Field label="Project title" maxLength={120} value={draft.title} onChangeText={value => change('title', value)}
        placeholder="What are you building?" />
      <Field label="Objective" multiline value={draft.goal} maxLength={2000} onChangeText={value => change('goal', value)}
        placeholder="What will it do, and what will you learn?" />
      <Copy kind="label">Tech stack</Copy>
      <View style={s.wrap}>{[...new Set([...stacks, ...popularStacks])].map(stack => {
        const selected = stacks.includes(stack);
        return <Action compact key={stack} primary={selected} accessibilityState={{ selected }}
          disabled={!selected && stacks.length >= 16}
          onPress={() => change('techStack', selected ? stacks.filter(value => value !== stack) : [...stacks, stack])}>
          {stack}
        </Action>;
      })}</View>
      <View style={s.row}>
        <View style={s.grow}><Field label="Custom tech stack" labelHidden placeholder="Other technology" value={custom}
          maxLength={40} onChangeText={setCustom} /></View>
        <Action compact disabled={!custom.trim() || stacks.length >= 16} onPress={addStack}>Add stack</Action>
      </View>
      <Field label="GitHub repository or evidence URL" keyboardType="url" maxLength={1000} placeholder="https://github.com/owner/repo"
        value={draft.url} onChangeText={value => change('url', value)} />
    </Surface>
    <Surface>
      <Copy heading kind="title">Project settings</Copy>
      <Select label="Status" items={projectStatuses} value={draft.status} onChange={value => change('status', value)} />
      <Select label="Skill track" items={projectTracks} value={draft.track} onChange={value => change('track', value)} />
      <Select label="Difficulty" items={projectDifficulties} value={draft.difficulty} onChange={value => change('difficulty', value)} />
      <Field label="Estimated project hours" keyboardType="decimal-pad" value={estimate} onChangeText={setEstimate} />
      {(state.enrollments.length > 0 || !!draft.planId) && <Select label="Linked plan" items={['', ...state.enrollments.map(entry => entry.id)]}
        value={draft.planId} format={id => id ? state.enrollments.find(entry => entry.id === id)?.plan.title ?? 'Plan unavailable' : 'None'}
        onChange={value => change('planId', value)} />}
    </Surface>
    <Milestones project={draft} disabled={busy} onChange={steps => change('milestones', steps)} suggest={() => {
      const steps = suggestedProjectSteps(draft);
      change('milestones', [...draft.milestones, ...steps].slice(0, 100));
      setMessage(steps.length ? 'Suggested steps added. Edit them to fit your scope.' : 'These steps are already in your checklist.');
    }} />
    {!!message && <Copy accessibilityLiveRegion="polite">{message}</Copy>}
  </DesignPage>;
}

export function ProjectScreen({ navigation, route }) {
  const { state } = useWorkspace();
  if (!route.params?.id) return <ProjectEditor navigation={navigation} route={route} />;
  const project = state.projects.find(item => item.id === route.params.id);
  return project ? <ProjectDetails key={project.id} project={project} navigation={navigation} /> : <MissingProject navigation={navigation} />;
}

function ProjectDetails({ project, navigation }) {
  const { state, act, pending } = useWorkspace();
  const item = projectItem(project);
  const stats = projectProgress(item);
  const linked = state.enrollments.find(entry => entry.id === item.planId);
  const [notes, setNotes] = useState(item.notes);
  const [reflection, setReflection] = useState(item.reflection);
  const [logged, setLogged] = useState(String(item.hoursLogged));
  const [refTitle, setRefTitle] = useState('');
  const [refURL, setRefURL] = useState('');
  const [panel, setPanel] = useState('');
  const [repo, setRepo] = useState(item.url);
  const [message, setMessage] = useState('');
  const action = useAction();
  const busy = pending || action.busy;
  const update = async (values, success = '') => {
    setMessage('');
    await act({ type: 'project', id: project.id, item: { ...item, ...values } });
    setMessage(success);
  };
  const status = value => action.run(() => update({ status: value }));
  const close = () => {
    setPanel('');
    action.setError('');
  };
  const complete = item.status === 'Completed';
  return <DesignPage title="Project details" navigation={navigation} contentStyle={[s.page, { gap: 16 }]}
    trailing={<Action compact disabled={busy} onPress={() => navigation.navigate('ProjectEdit', { id: project.id })}>Edit</Action>}
    dock={<View style={s.stack}>
      {!!action.error && !panel && <Notice error>{action.error}</Notice>}
      {!!message && <Copy accessibilityLiveRegion="polite" tone="success">{message}</Copy>}
      <Action primary={!complete} disabled={busy} icon={complete ? 'repeat' : item.status === 'Backlog' ? 'watch' : 'check'}
        onPress={() => status(complete ? 'In progress' : nextStatus(item.status))}>
        {complete ? 'Reopen project' : item.status === 'Backlog' ? 'Start building' : 'Mark project completed'}
      </Action>
    </View>}>
    <Surface>
      <View style={s.wrap}>
        <Badge>{item.status}</Badge>
          <Copy kind="small" tone="secondary">{stats.percent}% of milestones</Copy>
        <Copy kind="mono" tone="secondary" style={{ marginLeft: 'auto' }}>{hoursLabel(item.hoursLogged)} logged</Copy>
      </View>
      <Copy heading kind="headline">{item.title}</Copy>
      {!!item.goal && <Copy>{item.goal}</Copy>}
      {!!item.techStack.length && <View style={s.wrap}>{item.techStack.map(stack => <Badge key={stack}>{stack}</Badge>)}</View>}
      <Progress value={stats.percent} label={item.title + ' milestones'} />
      <Copy kind="small" tone="secondary">{item.track} · {item.difficulty} · Est. {hoursLabel(item.estimatedHours)}</Copy>
      {linked && <Action compact icon="plan" onPress={() => navigation.navigate('PlanDetails', { enrollmentId: linked.id })}>Linked to {linked.plan.title}</Action>}
    </Surface>
    <Milestones project={item} disabled={busy} onChange={milestones => update({ milestones })} />
    <Surface>
      <Copy heading kind="title">Build settings</Copy>
      <View style={s.wrap}>{projectStatuses.map(value => <Action compact key={value} primary={value === item.status}
        accessibilityState={{ selected: value === item.status }} disabled={busy} onPress={() => status(value)}>{value}</Action>)}</View>
      <Copy kind="label">GitHub repository or evidence</Copy>
      {!!safeURL(item.url) && <Action compact icon="external" onPress={() => action.run(() => openLink(item.url))}>
        {githubRepository(item.url) || 'Open project evidence'}
      </Action>}
      <Action compact icon="link" onPress={() => { setRepo(item.url); setPanel('repo'); }}>{item.url ? 'Edit link' : 'Link repository'}</Action>
    </Surface>
    <Surface>
      <Copy heading kind="title">Build notes &amp; scope</Copy>
      <Field label="Build notes" value={notes} onChangeText={setNotes} multiline maxLength={6000} />
      <Action disabled={busy || notes === item.notes} onPress={() => action.run(() => update({ notes }, 'Build notes saved.'))}>Save notes</Action>
      <Field label="Learning reflection" value={reflection} onChangeText={setReflection} multiline maxLength={3000} />
      <Field label="Total hours logged" value={logged} onChangeText={setLogged} keyboardType="decimal-pad" />
      <Action disabled={busy} onPress={() => action.run(() => update({ reflection, hoursLogged: hours(logged, 100000) },
        'Reflection and build time saved.'))}>Save reflection &amp; time</Action>
    </Surface>
    <Surface>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Linked references</Copy>
        <Action compact icon="plus" accessibilityLabel="Add reference" disabled={busy || item.references.length >= 30}
          onPress={() => setPanel('reference')}>Add</Action>
      </View>
      {!item.references.length && <Copy tone="secondary">Add an article, document or demo for this build.</Copy>}
      {item.references.map(ref => <View key={ref.id} style={s.row}>
        <Action compact style={s.grow} icon="external" onPress={() => action.run(() => openLink(ref.url))}>{ref.title}</Action>
        <Tap accessibilityLabel={'Remove reference ' + ref.title} disabled={busy}
          onPress={() => action.run(() => update({ references: item.references.filter(row => row.id !== ref.id) }))}>
          <Icon name="close" />
        </Tap>
      </View>)}
    </Surface>
    <Confirm title="Delete project" message="Delete this project and its milestone checklist?" onConfirm={async () => {
      await act({ type: 'project-delete', id: project.id });
      navigation.goBack();
    }} />
    {!!panel && <Sheet title={panel === 'repo' ? 'Repository link' : 'Add reference'} onClose={() => { if (!busy) close(); }}>
      {panel === 'repo' ? <Field label="GitHub repository or evidence URL" value={repo} onChangeText={setRepo} keyboardType="url" maxLength={1000} /> : <>
        <Field label="Reference title" value={refTitle} onChangeText={setRefTitle} maxLength={150} />
        <Field label="Reference URL" value={refURL} onChangeText={setRefURL} maxLength={1000} keyboardType="url" />
      </>}
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={busy || (panel === 'reference' && (!refTitle.trim() || !refURL.trim()))}
        onPress={() => action.run(async () => {
          if (panel === 'repo') await update({ url: evidence(repo) }, 'Repository link saved.');
          else {
            await update({ references: [...item.references, { id: randomUUID(), title: refTitle.trim(), url: evidence(refURL) }] });
            setRefTitle('');
            setRefURL('');
          }
          close();
        })}>{panel === 'repo' ? 'Save link' : 'Save reference'}</Action>
    </Sheet>}
  </DesignPage>;
}
