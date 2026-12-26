import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { filterProjects, githubRepository, hoursLabel, projectDifficulties, projectFromTemplate, projectItem, projectProgress, projectStats, projectStatuses, projectTemplates, projectTracks, suggestedProjectSteps } from '../../shared/projects.js';
import { safeURL } from '../../shared/model.js';
import { openLink } from './api';
import { useWorkspace } from './state';
import { StitchTheme } from './theme';
import { Confirm, Notice, Page, useAction } from './ui';

const C = { bg: '#15121b', card: '#1d1a23', field: '#211e27', border: '#494454', text: '#e7e0ed', muted: '#cbc3d7', primary: '#d0bcff' };
const Copy = ({ children, heading, mono, style, ...props }) => <Text {...props} accessibilityRole={heading ? 'header' : undefined} style={[s.text, heading && s.heading, mono && s.mono, style]}>{children}</Text>;
const Symbol = ({ children, size = 16, color = C.muted }) => <Text accessible={false} aria-hidden={true} importantForAccessibility="no-hide-descendants" style={{ fontFamily: 'MaterialSymbols', color, fontSize: size, lineHeight: size + 2 }}>{children}</Text>;
const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;
const Chip = ({ children, track, success }) => <View style={[s.chip, track && { backgroundColor: '#332c40' }, success && { backgroundColor: '#14532d' }]}><Copy style={[s.chipText, track && { color: C.primary }, success && { color: '#bbf7d0' }]}>{children}</Copy></View>;
const Button = ({ children, onPress, primary, selected, disabled, small, style, icon, label }) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, primary && s.primary, selected && s.selected, small && s.smallButton, disabled && { opacity: .5 }, pressed && { opacity: .75 }, style]}>{icon && <Symbol color={primary ? '#3c0091' : C.muted} size={14}>{icon}</Symbol>}<Copy style={[s.buttonText, primary && { color: '#3c0091' }, selected && { color: C.primary }]}>{children}</Copy></Pressable>;
function Field({ label, value, onChangeText, multiline, style, inputStyle, ...props }) {
  return <View style={[s.field, style]}><Copy style={s.label}>{label}</Copy><TextInput accessibilityLabel={label} value={String(value)} onChangeText={onChangeText} placeholderTextColor="#958ea0" multiline={multiline} keyboardAppearance="dark" style={[s.input, multiline && { minHeight: 70, textAlignVertical: 'top' }, inputStyle]} {...props} /></View>;
}
function Picker({ label, value, items, onChange, disabled, inline }) {
  const [open, setOpen] = useState(false);
  const selectedLabel = items.find(item => (item.value ?? item) === value)?.label ?? value;
  return <View style={[s.field,inline&&{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}]}><Copy style={s.label}>{label}</Copy><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${selectedLabel || 'None'}`} disabled={disabled} onPress={() => setOpen(true)} style={[s.input, s.between,inline&&{minWidth:84,minHeight:28,paddingVertical:4}]}><Copy>{selectedLabel || 'None'}</Copy><Symbol>expand_more</Symbol></Pressable><Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}><Pressable style={s.scrim} onPress={() => setOpen(false)}><View style={s.choiceDialog} accessibilityViewIsModal><Copy heading>{label}</Copy>{items.map(item => <Button key={typeof item === 'string' ? item : item.value} selected={value === (item.value ?? item)} onPress={() => { onChange(item.value ?? item); setOpen(false); }}>{item.label ?? item}</Button>)}<Button onPress={() => setOpen(false)}>Cancel</Button></View></Pressable></Modal></View>;
}
const Progress = ({ project }) => <View accessibilityRole="progressbar" aria-valuenow={projectProgress(project).percent} aria-valuemin={0} aria-valuemax={100} accessibilityLabel={`${project.title} milestones`} accessibilityValue={{ now: projectProgress(project).percent, min: 0, max: 100 }} style={s.progress}><View style={[s.progressFill, { width: `${projectProgress(project).percent}%` }]} /></View>;
const Frame = ({ children, ...props }) => <StitchTheme><Page design surface={C.bg} contentStyle={{paddingHorizontal:16,paddingTop:16,gap:16}} titleStyle={{ fontFamily: 'SpaceGrotesk', fontSize: 22, color: C.text }} {...props}>{children}</Page></StitchTheme>;
const newId = () => globalThis.crypto.randomUUID();

function ProjectCard({ project, onOpen, onStatus, disabled }) {
  const stats = projectProgress(project);
  const remaining = (project.milestones ?? []).filter(item => !item.completed);
  const checked = (project.milestones ?? []).filter(item => item.completed);
  const next = stats.total >= 5 && checked.length ? [...checked.slice(-1), ...remaining.slice(0, 1)] : remaining.slice(0, 1);
  const repo = githubRepository(project.url);
  return <Card style={project.status === 'In progress' && { borderColor: '#76658f' }}>
    <View style={s.between}><View style={[s.row, { flex: 1, flexWrap: 'wrap' }]}>{project.techStack?.length > 0 && <Copy mono>{project.techStack.join(' · ')}</Copy>}{project.track && <Chip track>{project.track}</Chip>}</View><Copy mono>{project.status === 'Backlog' ? `Est. ${hoursLabel(project.estimatedHours)}` : `${stats.completed} / ${stats.total} steps`}</Copy></View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${project.title}`} onPress={onOpen}><Copy heading>{project.title}</Copy></Pressable><Copy style={s.muted}>{project.goal || 'Add a goal to define what you want to build.'}</Copy>
    {project.status !== 'Backlog' && <Progress project={project} />}
    <View style={s.stepPreview}><Copy style={s.tiny}>{project.status === 'Backlog' ? `${stats.total} planned milestones · ${project.difficulty || 'Intermediate'}` : project.status === 'Completed' ? `${stats.completed} of ${stats.total} milestones checked` : 'Next milestones'}</Copy>{project.status === 'In progress' && next.map(step => <View style={[s.row, { alignItems: 'flex-start' }]} key={step.id}><Symbol size={14} color={step.completed ? C.primary : C.muted}>{step.completed ? 'check_circle' : 'radio_button_unchecked'}</Symbol><Copy style={[s.muted, { flex: 1 }, step.completed && {textDecorationLine:'line-through'}]}>{step.title}</Copy></View>)}{stats.total === 0 && <Button small onPress={onOpen}>Add a milestone</Button>}</View>
    <View style={s.between}>{safeURL(project.url) ? <Pressable accessibilityRole="link" accessibilityLabel={`Open evidence for ${project.title}`} onPress={() => openLink(project.url)} style={{ flex: 1 }}><Copy mono>{repo || 'Project evidence'}</Copy></Pressable> : <Copy mono>No repo linked yet</Copy>}{project.hoursLogged > 0 && <Copy mono>{hoursLabel(project.hoursLogged)} logged</Copy>}</View>
    <View style={[s.between, s.divider]}><Chip>{project.status}</Chip><Button primary small disabled={disabled} onPress={project.status === 'Completed' ? onOpen : () => onStatus(project.status === 'Backlog' ? 'In progress' : 'Completed')}>{project.status === 'Backlog' ? 'Start building' : project.status === 'In progress' ? 'Mark completed' : 'View project'}</Button></View>
  </Card>;
}

export function ProjectsHome({ navigation }) {
  const { state, act, pending } = useWorkspace();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [suggest, setSuggest] = useState(false);
  const action = useAction();
  const stats = projectStats(state.projects);
  const items = filterProjects(state.projects, { query, status }).sort((a, b) => ({ 'In progress': 0, Backlog: 1, Completed: 2 }[a.status] - { 'In progress': 0, Backlog: 1, Completed: 2 }[b.status]));
  return <Frame navigation={navigation} title="Build projects" trailing={<Button primary small onPress={() => navigation.navigate('Project')}>+ New</Button>}>
    <View style={s.row}><Card style={s.metric}><Copy style={s.tiny}>Active builds</Copy><View style={s.between}><Copy style={s.metricValue}>{stats.active}</Copy><Copy mono>{stats.steps}/{stats.total} steps</Copy></View></Card><Card style={s.metric}><Copy style={s.tiny}>GitHub & time</Copy><View style={s.between}><Copy style={s.metricValue}>{stats.repos} repos</Copy><Copy mono style={{ color: '#4ade80' }}>{hoursLabel(stats.hours)}</Copy></View></Card></View>
    <View style={[s.input, s.row]}><Symbol>search</Symbol><TextInput accessibilityLabel="Filter projects or tech stack" placeholder="Filter projects or tech stack..." placeholderTextColor="#958ea0" value={query} onChangeText={setQuery} style={[s.text, { flex: 1, minWidth: 0, outlineStyle: 'none' }]} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{['All', 'In progress', 'Backlog', 'Completed'].map(item => <Button small key={item} selected={status === item} onPress={() => setStatus(item)} style={{ borderRadius: 99 }}>{item} ({item === 'All' ? state.projects.length : state.projects.filter(project => project.status === item).length})</Button>)}</ScrollView>
    {action.error && <Notice error>{action.error}</Notice>}
    {items.map(project => <ProjectCard key={project.id} project={project} disabled={pending || action.busy} onOpen={() => navigation.navigate('Project', { id: project.id })} onStatus={status => action.run(() => act({ type: 'project', id: project.id, item: { ...projectItem(project), status } }))} />)}
    {!items.length && <Card><Copy heading>{state.projects.length ? 'No matching projects' : 'Start your first build'}</Copy><Copy style={s.muted}>Create a project, add small milestones and keep a record of what you build.</Copy><Button primary onPress={() => navigation.navigate('Project')}>New project</Button></Card>}
    <Button icon="auto_awesome" onPress={() => setSuggest(true)}>Suggest project</Button>
    <Modal visible={suggest} transparent animationType="slide" onRequestClose={() => setSuggest(false)}><View style={s.scrim}><View style={[s.choiceDialog, { maxHeight: '85%' }]}><View style={s.between}><Copy heading>Choose a project to build</Copy><Button small label="Close suggestions" onPress={() => setSuggest(false)}>Close</Button></View><ScrollView contentContainerStyle={{ gap: 10 }}>{projectTemplates.map(project => <Pressable key={project.id} accessibilityRole="button" accessibilityLabel={project.title} onPress={() => { setSuggest(false); navigation.navigate('Project', { template: project.id }); }} style={s.stepPreview}><Copy heading>{project.title}</Copy><Copy style={s.muted}>{project.goal}</Copy><Copy mono>{project.milestones.length} milestones · {project.techStack.join(' · ')}</Copy></Pressable>)}</ScrollView></View></View></Modal>
  </Frame>;
}

export function ProjectEditor({ navigation, route }) {
  const { state, act, pending } = useWorkspace();
  const existing = state.projects.find(item => item.id === route.params?.id);
  const [draft, setDraft] = useState(() => projectItem(existing ?? projectFromTemplate(route.params?.template)));
  const [point, setPoint] = useState('');
  const [pointHours, setPointHours] = useState('');
  const [custom, setCustom] = useState(false);
  const [customStack, setCustomStack] = useState('');
  const [message, setMessage] = useState('');
  const action = useAction();
  const change = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const save = () => action.run(async () => { const result = await act({ type: 'project', ...(existing && { id: existing.id }), item: projectItem(draft) }); if (existing) navigation.goBack(); else navigation.replace('Project', { id: result.id }); });
  const add = () => { if (!point.trim() || draft.milestones.length >= 100) return; change('milestones', [...draft.milestones, { id: newId(), title: point.trim(), description: '', hours: Number(pointHours || 1), completed: false }]); setPoint(''); setPointHours(''); };
  const stacks = draft.techStack;
  const busy = pending || action.busy;
  if (route.params?.id && !existing) return <Frame navigation={navigation} title="Project not found"><Button onPress={() => navigation.navigate('Projects')}>Back to projects</Button></Frame>;
  return <Frame navigation={navigation} title={existing ? 'Edit project' : 'New project'} trailing={<Button primary small disabled={busy || !draft.title.trim()} onPress={save}>{existing ? 'Save' : 'Create'}</Button>}>
    <Card><Field label="Project title" value={draft.title} onChangeText={value => change('title', value)} maxLength={120} placeholder="What are you building?" /><Field label="Summary" value={draft.goal} onChangeText={value => change('goal', value)} inputStyle={{minHeight:54,maxHeight:54}} multiline maxLength={2000} placeholder="What will it do, and what will you learn?" /><View style={s.field}><Copy style={s.label}>Tech stack</Copy><View style={[s.row, { flexWrap: 'wrap' }]}>{stacks.map(stack => <Button key={stack} small selected={draft.techStack.includes(stack)} onPress={() => change('techStack', draft.techStack.includes(stack) ? draft.techStack.filter(item => item !== stack) : [...draft.techStack, stack])} style={{ borderRadius: 99 }}>{stack}</Button>)}<Button small label="Add tech stack" onPress={() => setCustom(value => !value)} style={{ borderRadius: 99 }}>+ Add</Button></View></View>{custom && <><Field label="Custom tech stack" value={customStack} onChangeText={setCustomStack} maxLength={40} /><Button disabled={!customStack.trim() || draft.techStack.length >= 16} onPress={() => { change('techStack', [...new Set([...draft.techStack, customStack.trim()])]); setCustomStack(''); setCustom(false); }}>Add stack</Button></>}</Card>
    <Card><View style={s.row}><View style={s.grow}><Picker label="Starting column" value={draft.status} items={projectStatuses} onChange={value => change('status', value)} /></View><View style={s.grow}><Picker label="Skill track" value={draft.track} items={projectTracks} onChange={value => change('track', value)} /></View></View><View style={s.row}><View style={s.grow}><Picker label="Difficulty" value={draft.difficulty} items={projectDifficulties} onChange={value => change('difficulty', value)} /></View><Field style={s.grow} label="Est. hours" value={draft.estimatedHours || ''} onChangeText={value => change('estimatedHours', Number(value))} keyboardType="decimal-pad" placeholder="5" /></View>{state.enrollments.length > 0 && <Picker label="Linked plan" value={draft.planId} items={[{ value: '', label: 'None' }, ...state.enrollments.map(item => ({ value: item.id, label: item.plan.title }))]} onChange={value => change('planId', value)} />}</Card>
    <Card><View style={s.between}><Copy heading>Milestones & points</Copy><Button small icon="auto_awesome" disabled={!draft.title.trim() || draft.milestones.length >= 100} onPress={() => { const steps = suggestedProjectSteps(draft); change('milestones', [...draft.milestones, ...steps].slice(0, 100)); setMessage(steps.length ? 'Suggested steps added. Edit them to fit your scope.' : 'These steps are already in your checklist.'); }}>Steps</Button></View>
      {draft.milestones.map((step, index) => <View style={[s.stepPreview, s.row,{paddingVertical:8}]} key={step.id}><Copy>{index + 1}.</Copy><TextInput accessibilityLabel={`Milestone ${index + 1} title`} value={step.title} onChangeText={value => change('milestones', draft.milestones.map(item => item.id === step.id ? { ...item, title: value } : item))} style={[s.text, { flex: 1, minWidth: 0 }]} maxLength={240} /><TextInput accessibilityLabel={`Milestone ${index + 1} estimated hours`} value={String(step.hours)} onChangeText={value => change('milestones', draft.milestones.map(item => item.id === step.id ? { ...item, hours: Number(value) } : item))} keyboardType="decimal-pad" style={[s.mono, { color: C.muted, width: 30 }]} /><Button small label={`Remove milestone ${index + 1}`} onPress={() => change('milestones', draft.milestones.filter(item => item.id !== step.id))} style={{ paddingHorizontal: 0, borderWidth: 0 }} icon="close" /></View>)}
      <View style={s.row}><TextInput accessibilityLabel="New milestone title" placeholder="Add milestone point..." placeholderTextColor="#958ea0" value={point} onChangeText={setPoint} maxLength={240} style={[s.input, s.grow]} /><Button primary disabled={!point.trim() || draft.milestones.length >= 100} onPress={add}>+ Add</Button></View>{message && <Copy accessibilityLiveRegion="polite" style={s.muted}>{message}</Copy>}
    </Card>
    {action.error && <Notice error>{action.error}</Notice>}<Button primary disabled={busy || !draft.title.trim()} onPress={save}>{busy ? 'Saving…' : existing ? 'Save project' : 'Create project'}</Button>
  </Frame>;
}

export function ProjectScreen({ navigation, route }) {
  if (!route.params?.id) return <ProjectEditor navigation={navigation} route={route} />;
  return <ProjectDetails navigation={navigation} route={route} />;
}

function ProjectDetails({ navigation, route }) {
  const { state, act, pending } = useWorkspace();
  const project = state.projects.find(item => item.id === route.params.id);
  return project ? <ProjectDetail key={project.id} project={project} navigation={navigation} act={act} pending={pending} state={state} /> : <Frame navigation={navigation} title="Project not found"><Button onPress={() => navigation.navigate('Projects')}>Back to projects</Button></Frame>;
}

function ProjectDetail({ project, navigation, act, pending, state }) {
  const item = projectItem(project);
  const stats = projectProgress(project);
  const [point, setPoint] = useState('');
  const [hours, setHours] = useState('');
  const [repo, setRepo] = useState(item.url);
  const [notes, setNotes] = useState(item.notes);
  const [reflection, setReflection] = useState(item.reflection);
  const [logged, setLogged] = useState(String(item.hoursLogged));
  const [reference, setReference] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refURL, setRefURL] = useState('');
  const [message, setMessage] = useState('');
  const action = useAction();
  const busy = pending || action.busy;
  const update = values => act({ type: 'project', id: project.id, item: { ...projectItem(project), ...values } });
  const linked = state.enrollments.find(entry => entry.id === item.planId);
  return <Frame navigation={navigation} title="Project detail" trailing={item.status !== 'Completed' && <Button primary small disabled={busy} onPress={() => action.run(() => update({ status: item.status === 'Backlog' ? 'In progress' : 'Completed' }))}>{item.status === 'Backlog' ? 'Start building' : 'Complete'}</Button>}>
    <Card style={{gap:8}}><View style={s.between}><View style={s.row}><Chip>{item.status}</Chip><Chip track>{item.track}</Chip></View><Copy mono>Est. {hoursLabel(item.estimatedHours)}</Copy></View><Copy heading>{item.title}</Copy><Copy style={s.muted}>{item.goal}</Copy><View style={s.between}><Copy mono>{item.techStack.join(' · ')}</Copy><Copy mono>{stats.completed} / {stats.total} steps</Copy></View><Progress project={project} /><View style={s.divider}><Picker inline label="Status" value={item.status} items={projectStatuses} disabled={busy} onChange={status => action.run(() => update({ status }))} /></View>{linked && <Button small onPress={() => navigation.navigate('PlanDetails', { id: linked.id })}>Linked to {linked.plan.title}</Button>}</Card>
    <Card><View style={s.between}><Copy heading>Add extra point</Copy><Button small icon="auto_awesome" onPress={() => { setPoint(suggestedProjectSteps(item)[0]?.title ?? 'Document one edge case and expected behavior'); setHours('1'); }}>Suggest</Button></View><TextInput accessibilityLabel="Milestone or extra point" maxLength={240} value={point} onChangeText={setPoint} placeholder="Add milestone or edge case..." placeholderTextColor="#958ea0" style={s.input} /><View style={s.row}><TextInput accessibilityLabel="Milestone estimated hours" keyboardType="decimal-pad" value={hours} onChangeText={setHours} placeholder="Est. 1h" placeholderTextColor="#958ea0" style={[s.input, { width: 112 }]} /><Button primary style={s.grow} disabled={busy || !point.trim() || item.milestones.length >= 100} onPress={() => action.run(async () => { await update({ milestones: [...item.milestones, { id: newId(), title: point.trim(), description: '', hours: Number(hours), completed: false }] }); setPoint(''); setHours(''); })}>+ Add to milestones</Button></View></Card>
    <Card><Copy heading>Planned milestones</Copy><View style={{gap:8}}>{item.milestones.map((step, index) => <Pressable key={step.id} accessibilityRole="checkbox" aria-checked={step.completed} accessibilityLabel={step.title} accessibilityState={{ checked: step.completed, disabled: busy }} disabled={busy} onPress={() => action.run(() => update({ milestones: item.milestones.map(row => row.id === step.id ? { ...row, completed: !row.completed } : row) }))} style={[s.stepPreview, s.row, { alignItems: 'flex-start', padding: 12 }]}><Symbol color={step.completed ? C.primary : C.muted}>{step.completed ? 'check_circle' : 'radio_button_unchecked'}</Symbol><Copy style={[s.grow,{lineHeight:16}, step.completed && { textDecorationLine: 'line-through', color: C.muted }]}>{index + 1}. {step.title}</Copy><Copy mono>{hoursLabel(step.hours)}</Copy></Pressable>)}</View>{!item.milestones.length && <Copy style={s.muted}>Add the first small step for this project.</Copy>}</Card>
    <Card><View style={s.between}><Copy heading>GitHub repository</Copy><Copy mono>{githubRepository(item.url) ? 'Linked' : 'Not linked'}</Copy></View>{safeURL(item.url) && <Button small icon="open_in_new" onPress={() => action.run(() => openLink(item.url))}>{githubRepository(item.url) || 'Open project evidence'}</Button>}<View style={s.row}><TextInput accessibilityLabel="GitHub repository or evidence URL" autoCapitalize="none" value={repo} onChangeText={setRepo} placeholder="https://github.com/your-name/repo" placeholderTextColor="#958ea0" maxLength={1000} style={[s.input, s.grow]} /><Button primary disabled={busy || repo === item.url} onPress={() => action.run(async () => { await update({ url: repo }); setMessage('Repository link saved.'); })}>Link</Button></View></Card>
    <Card><Copy heading>Build notes & scope</Copy><Field label="Build notes" value={notes} onChangeText={setNotes} multiline maxLength={6000} /><Button disabled={busy || notes === item.notes} onPress={() => action.run(async () => { await update({ notes }); setMessage('Build notes saved.'); })}>Save notes</Button><Field label="Learning reflection" value={reflection} onChangeText={setReflection} multiline maxLength={3000} /><Field label="Total hours logged" value={logged} onChangeText={setLogged} keyboardType="decimal-pad" /><Button disabled={busy} onPress={() => action.run(async () => { await update({ reflection, hoursLogged: Number(logged) }); setMessage('Reflection and build time saved.'); })}>Save reflection & time</Button></Card>
    <Card><View style={s.between}><Copy heading>Linked references</Copy><Button small label="Add reference" onPress={() => setReference(value => !value)}>+ Add</Button></View>{item.references.map(ref => <View style={s.row} key={ref.id}><Button style={s.grow} icon="open_in_new" onPress={() => action.run(() => openLink(ref.url))}>{ref.title}</Button><Button small label={`Remove reference ${ref.title}`} onPress={() => action.run(() => update({ references: item.references.filter(row => row.id !== ref.id) }))} icon="close" /></View>)}{!item.references.length && <Copy style={s.muted}>Add an article, document or demo for this build.</Copy>}{reference && <><Field label="Reference title" value={refTitle} onChangeText={setRefTitle} maxLength={150} /><Field label="Reference URL" value={refURL} onChangeText={setRefURL} maxLength={1000} autoCapitalize="none" keyboardType="url" /><Button disabled={busy || !refTitle.trim() || !refURL.trim() || item.references.length >= 30} onPress={() => action.run(async () => { await update({ references: [...item.references, { id: newId(), title: refTitle.trim(), url: refURL.trim() }] }); setReference(false); setRefTitle(''); setRefURL(''); })}>Save reference</Button></>}</Card>
    {message && <Copy accessibilityLiveRegion="polite">{message}</Copy>}{action.error && <Notice error>{action.error}</Notice>}<Button icon="edit" onPress={() => navigation.navigate('ProjectEdit', { id: project.id })}>Edit project</Button><Confirm title="Delete project" message="Delete this project and its milestone checklist?" onConfirm={async () => { await act({ type: 'project-delete', id: project.id }); navigation.navigate('Projects'); }} />
  </Frame>;
}

const s = StyleSheet.create({
  text: { fontFamily: 'Geist', fontSize: 12, lineHeight: 18, color: C.text, flexShrink: 1 }, heading: { fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24 }, mono: { fontFamily: 'SpaceMono', fontSize: 11, lineHeight: 16, color: C.muted }, muted: { color: C.muted }, tiny: { fontSize: 11, lineHeight: 14, color: C.muted },
  card: { padding: 16, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.card, gap: 12, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, grow: { flex: 1, minWidth: 0 },
  button: { borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 12, minHeight: 34, backgroundColor: C.field, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, smallButton: { minHeight: 26, paddingVertical: 4, paddingHorizontal: 10 }, buttonText: { fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 16 }, primary: { backgroundColor: C.primary, borderColor: C.primary }, selected: { backgroundColor: '#513e7f', borderColor: '#8d76ba' },
  field: { gap: 6, minWidth: 0 }, label: { fontSize: 11, lineHeight: 16, color: C.muted, letterSpacing: .2 }, input: { borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.field, paddingHorizontal: 12, paddingVertical: 7, minHeight: 34, fontFamily: 'Geist', fontSize: 12, lineHeight: 18, color: C.text, minWidth: 0 },
  chip: { backgroundColor: '#2c2832', borderRadius: 6, paddingVertical: 2, paddingHorizontal: 8 }, chipText: { fontSize: 11, lineHeight: 16, color: C.muted }, metric: { flex: 1, padding: 12, gap: 2 }, metricValue: { fontFamily: 'SpaceGrotesk', fontSize: 22, lineHeight: 28 }, filters: { gap: 8, paddingBottom: 4 },
  progress: { height: 6, backgroundColor: '#2c2832', borderRadius: 99, overflow: 'hidden' }, progressFill: { height: '100%', borderRadius: 99, backgroundColor: C.primary }, stepPreview: { padding: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.field, gap: 6 }, divider: { paddingTop: 10, borderTopWidth: 1, borderColor: C.border },
  scrim: { flex: 1, backgroundColor: '#0009', justifyContent: 'center', padding: 16 }, choiceDialog: { padding: 18, borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: C.card, gap: 12 },
});
