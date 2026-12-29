import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useIsFocused, usePreventRemove } from '@react-navigation/native';
import { curatedPlans, problems, roadmap } from '../../shared/catalog.js';
import { addDays, categories, kinds, levels, pages, planDayAccess, planModes, planProgress, planSchedule, planSchema, planTaskProblem, summarize, validate } from '../../shared/model.js';
import { useRemote, useWorkspace } from './state';
import { exportJSON, pickJSON } from './files';
import { apiConfigured, openLink, query } from './api';
import { Actions, Body, Button, Card, Confirm, Empty, Field, Hero, Icon, IconButton, Metrics, Muted, Notice, Page, DesignPage, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Sheet, Title, useAction } from './ui';
import { planSessionFocus, routineFor, routineSummary, taskIdentity } from '../../shared/planning.js';
import { MobileRoutineFields, Session } from './planning';
import { Action, Badge, Copy, Surface, Tap, layout as styles, useWorkspaceClock } from './native-design';
import { DayNavigator, WorkspaceHeader, PlanHeading, PlanSurface, PlanTabs, SprintDays } from './plan-ui';

const featureRoutes = {
  today: 'TodayHome', plans: 'Plans', feed: 'Feed', reels: 'Reels', coding: 'PracticeHome', roadmaps: 'Roadmaps',
  projects: 'Projects', vault: 'Vault', revision: 'ReviewHome', library: 'Library', github: 'GitHub', mentor: 'Mentor',
};
const featureNames = {
  today: 'Today', plans: 'Learning plans', feed: 'Tech Feed', reels: 'Tech Reels', coding: 'Practice', roadmaps: 'Roadmaps',
  projects: 'Projects', vault: 'Knowledge Vault', revision: 'Daily Revision', library: 'Learning Library', github: 'GitHub Explore', mentor: 'AI Mentor',
};
const rootTabs = { TodayHome: 'Today', PracticeHome: 'Practice', ReviewHome: 'Review' };
export function destination(navigation, name, params) {
  const tab = rootTabs[name];
  if (tab) navigation.getParent()?.navigate(tab, { screen: name, params });
  else navigation.navigate(name, params);
}

export const HeaderTools = ({ navigation }) => <>
  <IconButton name="search" label="Search workspace" onPress={() => navigation.navigate('Search')} />
  <IconButton name="bell" label="Notifications" onPress={() => navigation.navigate('Notifications')} />
</>;

const learnLinks = [
  ['Plans', 'plan', 'Learning plans', 'Browse, build, and share schedules'], ['Feed', 'feed', 'Tech Feed', 'Engineering stories from curated sources'],
  ['Reels', 'watch', 'Tech Reels', 'Short reads one story at a time'], ['ReadingShelf', 'save', 'Reading shelf', 'Revisit saved stories and reading history'],
  ['Events', 'plan', 'Community events', 'Upcoming developer events'], ['Roadmaps', 'map', 'Learning Roadmaps', 'Choose the next skill and its prerequisites'],
  ['Library', 'library', 'Learning Library', 'Keep the references worth revisiting'], ['GitHub', 'repo', 'GitHub Explore', 'Find references and pin repositories'],
  ['Mentor', 'mentor', 'AI Mentor', 'Get a focused hint or explanation'], ['Community', 'people', 'Developer community', 'Find peers and shared plans'],
];

export function LearnScreen({ navigation }) {
  const { state } = useWorkspace();
  const entry = state.enrollments.find(item => item.id === state.activePlan);
  return <Page main trailing={<HeaderTools navigation={navigation} />}>
    <Title subtitle="Follow a plan, explore a topic, or save something to read.">Learn</Title>
    <Hero title={entry?.plan.title || 'Find your next learning path'} label={entry ? 'Active plan' : 'Structured learning'} icon="map"
      description={entry ? `${planProgress(entry).percent}% complete` : `${curatedPlans.length} curated plans with daily tasks.`}>
      <Button icon="arrow" onPress={() => entry ? navigation.navigate('PlanDetails', { enrollmentId: entry.id }) : navigation.navigate('Plans')}>{entry ? 'Resume plan' : 'Browse plans'}</Button>
    </Hero>
    <Section title="Explore">{learnLinks.map(([route, icon, title, description]) => <Row key={route} icon={icon} title={title} description={description} onPress={() => navigation.navigate(route)} />)}</Section>
  </Page>;
}

export function SearchScreen({ navigation }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const { state } = useWorkspace();
  const term = text.trim().toLowerCase();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term), 350);
    return () => clearTimeout(timer);
  }, [term]);
  const stories = useRemote(apiConfigured && search.length > 1 ? query('/articles', { q: search, mode: 'latest' }) : null);
  const listings = [
    ...learnLinks.map(([route, icon, title, description]) => ({ id: route, route, icon, title, description })),
    { id: 'Practice', route: 'PracticeHome', icon: 'practice', title: 'Practice', description: 'Problems, attempts, and solutions' },
    { id: 'Review', route: 'ReviewHome', icon: 'review', title: 'Daily Revision', description: 'Due flashcards and review history' },
    { id: 'Vault', route: 'Vault', icon: 'pen', title: 'Knowledge Vault', description: 'Private notes' },
    ...state.notes.map(note => ({ id: note.id, route: 'Note', icon: 'pen', title: note.title, description: note.tag || 'Private note', params: { id: note.id } })),
    ...curatedPlans.map(plan => ({ id: plan.id, route: 'PlanDetails', icon: 'plan', title: plan.title, description: plan.category, params: { planId: plan.id } })),
    ...(term ? problems.map(problem => ({ id: problem.id, route: 'Problem', icon: 'code', title: problem.title, description: `${problem.topic} · ${problem.difficulty}`, params: { id: problem.id } })) : []),
  ].filter(item => !term || `${item.title} ${item.description}`.toLowerCase().includes(term)).slice(0, term ? 20 : 8);
  return <Page navigation={navigation} title="Search"><Title compact>Find in DevOrbit</Title><SearchField placeholder="Search stories, problems, and notes" value={text} onChangeText={setText} />
    {listings.length ? listings.map(item => <Row key={item.id} icon={item.icon} title={item.title} description={item.description} onPress={() => destination(navigation, item.route, item.params)} />)
      : !stories.loading && !stories.data?.items.length && <Empty icon="search" title="No matches" description="Try a different search term." />}
    {search === term && search.length > 1 && <Remote result={stories}>{data => data.items.length ? <Section title="Articles">{data.items.slice(0, 6).map(article => <Row
      key={article.id} icon="feed" title={article.title} description={article.source} onPress={() => navigation.navigate('Article', { article })} />)}</Section> : null}</Remote>}
  </Page>;
}

const choices = [['mine', 'My plans'], ['discover', 'Discover'], ['drafts', 'Drafts']];
const minutesFor = day => day.tasks.reduce((total, task) => total + task.minutes, 0);
const dailyEffort = plan => Math.round(plan.days.reduce((sum, day) => sum + minutesFor(day), 0) / plan.days.length);
const planLine = plan => [plan.author, `${plan.days.length} days`, `~${dailyEffort(plan)} min/day`, plan.category, plan.level].filter(Boolean).join(' · ');
const planFormat = plan => ({ format: 'devgrowth-plan-v1', plan: validate(planSchema, plan) });

export function PlansScreen({ navigation, route }) {
  const { state, user, api } = useWorkspace();
  const [tab, setTab] = useState(route.params?.tab ?? 'mine');
  useEffect(() => { if (route.params?.tab) setTab(route.params.tab); }, [route.params?.tab, route.params?.refreshed]);
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState('All categories');
  const [level, setLevel] = useState('Any level');
  const [duration, setDuration] = useState('Any duration');
  const [commitment, setCommitment] = useState('Any');
  const reset = () => {
    setFilter(''); setCategory('All categories'); setLevel('Any level'); setDuration('Any duration'); setCommitment('Any');
  };
  const [filterOpen, setFilterOpen] = useState(false);
  const isFocused = useIsFocused();
  const community = useRemote(tab === 'community' ? '/publications' : null, { enabled: isFocused });
  const publications = useRemote(user && tab === 'drafts' ? '/my-publications' : null, { enabled: isFocused });
  const action = useAction();
  const pinned = state.enrollments.find(item => item.id === state.activePlan && !item.completedAt);
  const now = useWorkspaceClock();
  const matches = plan => [plan.title, plan.category, plan.author].join(' ').toLowerCase().includes(filter.trim().toLowerCase())
    && (category === 'All categories' || category === plan.category) && (level === 'Any level' || level === plan.level)
    && (duration === 'Any duration' || plan.days.length <= Number(duration))
    && (commitment === 'Any' || dailyEffort(plan) <= Number(commitment));
  const matching = (tab === 'community' ? community.data ?? [] : curatedPlans).filter(matches).length;
  const active = state.enrollments.filter(item => !item.completedAt && item.id !== pinned?.id);
  const render = (plans, mode) => {
    const list = ['discover', 'community'].includes(mode) ? plans.filter(matches) : plans;
    return list.length ? list.map(item => {
      const plan = mode === 'mine' ? item.plan : item;
      const enrolled = mode === 'mine' ? item : mode !== 'drafts' && state.enrollments.find(entry => entry.plan.id === plan.id && !entry.completedAt);
      const details = () => navigation.navigate('PlanDetails', enrolled ? { enrollmentId: enrolled.id } : mode === 'community' ? { publicationId: plan.id } : { planId: plan.id });
      const progress = enrolled && planProgress(enrolled);
      const focus = enrolled && !enrolled.completedAt && planSessionFocus(state, enrolled, now);
      const isPinned = enrolled && state.activePlan === enrolled.id;
      return <Surface key={item.id} featured={isPinned}>
        <View style={styles.wrap}>
          {isPinned && <Badge>{focus?.catchUp ? 'Pinned · Catch-up' : 'Pinned'}</Badge>}
          <Copy kind="label" tone="accent">{mode === 'drafts' ? 'Private draft' : plan.category} · {plan.level}</Copy>
        </View>
        <Tap accessibilityLabel={plan.title} style={{ alignItems: 'stretch' }} onPress={mode === 'drafts' ? () => navigation.navigate('PlanEditor', { id: plan.id }) : details}
        >
          <Copy kind={isPinned ? 'headline' : 'title'}>{plan.title}</Copy>
          <Copy kind="small" tone="secondary">{plan.days.length} days · {dailyEffort(plan)} min/day</Copy>
        </Tap>
        {mode !== 'mine' && <Copy tone="secondary">{plan.desc || plan.goal}</Copy>}
        {progress && <>
          <Copy kind="small">{progress.percent}% · {progress.completed}/{progress.total} tasks</Copy>
          <Progress value={progress.percent} />
        </>}
        {focus && <>
          <Copy kind="action">Day {focus.day + 1} · {plan.days[focus.day].topic}</Copy>
          <Copy kind="small" tone="secondary">Calendar Day {focus.calendarDay + 1} · {routineSummary(state, undefined, now).next}</Copy>
          <Action primary={isPinned} icon="watch" onPress={() => navigation.navigate('PlanSession', { enrollmentId: enrolled.id })}>
            {focus.session ? 'Resume session' : 'Start learning session'}
          </Action>
        </>}
        {enrolled ? <View style={styles.wrap}>
          {focus && <Action style={{ flexGrow: 1 }} onPress={() => navigation.navigate('PlanDetails', { enrollmentId: enrolled.id, day: focus.calendarDay })}>View schedule</Action>}
          <Action style={{ flexGrow: 1 }} onPress={details}>Open workspace</Action>
        </View> : mode === 'drafts' ? <View style={styles.wrap}>
          <Action onPress={() => navigation.navigate('PlanEditor', { id: plan.id })}>Edit draft</Action>
          <Action onPress={details}>Preview</Action>
          <Action primary onPress={() => navigation.navigate('PlanDetails', { planId: plan.id, start: true })}>Start plan</Action>
        </View> : <Action icon="arrow" onPress={details}>Preview plan</Action>}
      </Surface>;
    }) : mode === 'mine' ? <Surface>
      <Icon name="plan" size={32} /><Copy heading kind="headline">No active learning plans</Copy>
      <Copy tone="secondary">Start a structured track or create a custom plan tailored to your {state.preferences.dailyMinutes} min/day schedule.</Copy>
      <Action primary onPress={() => navigation.navigate('PlanEditor')}>Create learning plan</Action>
      <Action onPress={() => setTab('discover')}>Browse Discover</Action>
    </Surface> : mode === 'drafts' ? <Surface>
      <Copy heading kind="headline">No saved drafts</Copy>
      <Copy tone="secondary">Unfinished plans and imported templates will appear here.</Copy>
      <Action primary onPress={() => navigation.navigate('PlanEditor')}>Start new draft</Action>
    </Surface> : <Surface>
      <Copy heading kind="headline">No matching plans</Copy>
      <Copy tone="secondary">No tracks match {filter ? '“' + filter + '” with ' : ''}your current filters.</Copy>
      <Action primary onPress={reset}>Clear search & filters</Action>
    </Surface>;
  };
  const template = () => action.run(() => exportJSON('devorbit-plan-template.json', planFormat({ ...emptyPlan(), title: 'My learning plan', days: [{ topic: 'First topic', tasks: [{ ...blankTask(), title: 'Study the first concept' }] }] })));
  return <DesignPage navigation={navigation} title="Plans" contentStyle={styles.page} trailing={<><IconButton name="time" label="Learning availability" onPress={() => navigation.navigate('PlanAvailability')} />{['discover', 'community'].includes(tab) && <IconButton name="filter" label="Filter plans" onPress={() => setFilterOpen(true)} />}<Button icon="plus" style={{ borderRadius: 999 }} onPress={() => navigation.navigate('PlanEditor')}>Create</Button></>}>
    <PlanTabs wrapLabels items={tab === 'community' ? [...choices, ['community', 'Community']] : choices} value={tab} onChange={setTab} />
    {tab === 'mine' && <>
      {pinned && render([pinned], 'mine')}
      <Row icon="time" title={routineFor(state).windows[0] ? `Study window: ${routineFor(state).windows[0].start}` : 'Study window: Flexible'} description={`${routineFor(state).windows[0]?.minutes ?? state.preferences.dailyMinutes} min/day target${routineFor(state).quiet.enabled ? ' · Quiet hours ' + routineFor(state).quiet.start + '–' + routineFor(state).quiet.end : ''}`} onPress={() => navigation.navigate('PlanAvailability')} />
      {(active.length > 0 || !pinned) && <Section title={'Active plans (' + active.length + ')'} action={<Muted>{summarize(state).streak}-day streak</Muted>}>{render(active, 'mine')}</Section>}
      {state.enrollments.some(item => item.completedAt) && <Section title="Completed plans">{render(state.enrollments.filter(item => item.completedAt), 'mine')}</Section>}
      <Section title="Recommended next" action={<Button variant="quiet" onPress={() => setTab('discover')}>See all {curatedPlans.length}</Button>}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{curatedPlans.filter(plan => ['System design', 'Databases', 'AI'].includes(plan.category) && !state.enrollments.some(entry => entry.plan.id === plan.id)).slice(0, 2).map(plan => <View key={plan.id} style={{ width: 256 }}>{render([plan], 'recommended')}</View>)}</ScrollView></Section>
    </>}
    {['discover', 'community'].includes(tab) && <><SearchField value={filter} onChangeText={setFilter} placeholder="Search learning tracks" /><PlanTabs wrapLabels items={['All categories', 'Coding', 'Backend', 'AI'].map(value => [value, value === 'All categories' ? 'All tracks' : value])} value={category} onChange={setCategory} />{tab === 'community' ? <Remote result={community}>{list => render(list, tab)}</Remote> : render(curatedPlans, tab)}<Button variant="quiet" icon="people" onPress={() => setTab(tab === 'community' ? 'discover' : 'community')}>{tab === 'community' ? 'Browse curated tracks' : 'Explore community plans'}</Button></>}
    {tab === 'drafts' && <>
      <PlanSurface><PlanHeading icon="upload" title="Import a DevOrbit plan" detail="Load a .json schedule from your files" /><Button icon="folder" onPress={() => navigation.navigate('PlanImport')}>Choose JSON file</Button><Actions><Button variant="quiet" icon="download" onPress={template}>Template</Button><Button variant="quiet" onPress={() => navigation.navigate('PlanImport')}>Preview</Button></Actions></PlanSurface>
      <Section title={`Private drafts (${state.drafts.length})`} action={<Button variant="quiet" icon="plus" onPress={() => navigation.navigate('PlanEditor')}>New draft</Button>}>{render(state.drafts, 'drafts')}</Section>
      <Row icon="copy" title="Clone a curated track" description="Customize any official DevOrbit sprint" onPress={() => setTab('discover')} />
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
    {tab === 'drafts' && user && <Section title="Your publications"><Remote result={publications}>{list => list.length ? list.map(plan => <Card key={plan.id}>
      <Row icon="book" title={plan.title} description={plan.visible ? 'Published' : 'Unpublished'} onPress={plan.visible ? () => navigation.navigate('PlanDetails', { publicationId: plan.id }) : undefined} />
      {plan.visible && <Confirm title="Unpublish plan" message="Already enrolled learners can keep their copy." onConfirm={async () => { await api(`/publications/${plan.id}`, { method: 'DELETE' }); publications.refresh(); }}>Unpublish</Confirm>}
    </Card>) : <Muted>Completed plans you publish will appear here.</Muted>}</Remote></Section>}
    {filterOpen && <Sheet title="Filter learning plans" onClose={() => setFilterOpen(false)} dock={<Action primary onPress={() => setFilterOpen(false)}>Show {matching} matching plans</Action>}>
      <Action onPress={reset}>Reset all</Action>
      <Select inline label="Category" value={category} items={['All categories', ...categories]} onChange={setCategory} />
      <Select inline label="Level" value={level} items={['Any level', ...levels]} onChange={setLevel} />
      <Select inline label="Duration" value={duration} items={['Any duration', '7', '14', '21', '30']} format={item => item === 'Any duration' ? item : `Up to ${item} days`} onChange={setDuration} />
      <Select inline label="Daily commitment" value={commitment} items={['Any', '30', '60', '90']} format={item => item === 'Any' ? item : 'Up to ' + item + ' min'} onChange={setCommitment} />
    </Sheet>}
  </DesignPage>;
}

export function PlanImportScreen({ navigation }) {
  const [selected, setSelected] = useState(null);
  const [payload, setPayload] = useState('');
  const action = useAction();
  const read = file => {
    if (file.data?.format !== 'devgrowth-plan-v1') throw new Error('Expected a DevOrbit export with format devgrowth-plan-v1 and a plan.');
    setSelected({ name: file.name, plan: validate(planSchema, file.data.plan) });
  };
  const choose = () => action.run(async () => {
    setSelected(null);
    const file = await pickJSON();
    if (file) { setPayload(''); read(file); }
  });
  const paste = () => action.run(async () => {
    setSelected(null);
    if (new TextEncoder().encode(payload).length > 1000000) throw new Error('Use a payload smaller than 1 MB.');
    read({ name: 'Pasted JSON', data: JSON.parse(payload.trim()) });
  });
  return <DesignPage title="Import plan JSON" navigation={navigation} contentStyle={styles.page}
    dock={selected && <Action primary icon="arrow" onPress={() => navigation.navigate('PlanEditor', { plan: selected.plan, imported: true })}>Review in editor</Action>}>
    {action.error && <Surface>
      <Copy heading kind="title" tone="danger">Invalid JSON structure</Copy><Notice error>{action.error}</Notice>
    </Surface>}
    <Surface>
      <Copy heading kind="title">Import a DevOrbit plan</Copy>
      <Copy tone="secondary">Choose a plan export or paste its JSON. Review it before saving.</Copy>
      <Action icon="upload" disabled={action.busy} onPress={choose}>{selected ? 'Choose a different file' : 'Choose plan JSON'}</Action>
      <Field multiline label="Plan JSON payload" value={payload} autoCorrect={false} maxLength={1000001}
        onChangeText={text => { setPayload(text); setSelected(null); action.setError(''); }} />
      <Action primary disabled={!payload.trim() || action.busy} onPress={paste}>Validate & import</Action>
    </Surface>
    {selected && <Surface featured>
      <Copy tone="success" kind="label">{selected.name} · Validated</Copy>
      <Copy heading kind="headline">{selected.plan.title}</Copy>
      <Copy tone="secondary">{planLine(selected.plan)}</Copy>
      {selected.plan.days.map((item, i) => <Copy key={i}>Day {i + 1} · {item.topic} · {item.tasks.length} tasks</Copy>)}
    </Surface>}
  </DesignPage>;
}

export function PlanDetailsScreen({ navigation, route }) {
  const { state, user, act } = useWorkspace();
  const { enrollmentId, planId, publicationId } = route.params ?? {};
  const entry = state.enrollments.find(item => item.id === enrollmentId);
  const publication = useRemote(publicationId ? `/publications/${encodeURIComponent(publicationId)}` : null);
  const plan = entry?.plan ?? [...state.drafts, ...curatedPlans].find(item => item.id === planId) ?? publication.data;
  const now = useWorkspaceClock();
  const schedule = entry ? planSchedule(entry, state.preferences.timezone, now) : null;
  const focus = entry && planSessionFocus(state, entry, now);
  const [view, setView] = useState(route.name === 'PlanSession' ? 'Today' : 'Schedule');
  const [budget, setBudget] = useState(null);
  const [review, setReview] = useState(null);
  const [showJump, setShowJump] = useState(false);
  const [starting, setStarting] = useState(!!route.params?.start);
  const [pin, setPin] = useState(!state.activePlan);
  const [created, setCreated] = useState(!!route.params?.created);
  const [selectedDay, setSelectedDay] = useState(route.params?.day ?? null);
  const [taskIndex, setTaskIndex] = useState(route.params?.task ?? null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [recent, setRecent] = useState(null);
  const action = useAction();
  const day = Math.min(Math.max(selectedDay ?? focus?.day ?? 0, 0), (plan?.days.length ?? 1) - 1);
  const selected = plan?.days[day];
  const task = selected?.tasks[taskIndex];
  const done = task && Boolean(entry?.done[`${day}:${taskIndex}`]);
  const access = entry && planDayAccess(plan, day, schedule.currentDay);
  const nextTask = selected?.tasks.findIndex((_, index) => !entry?.done[`${day}:${index}`]);
  const recentHere = recent?.day === day && entry?.done[`${day}:${recent.index}`];
  const mark = async (index, completed) => {
    await act({ type: 'plan-task', id: entry.id, day, task: index, taskId: taskIdentity(entry, day, index), completed });
    setRecent(completed ? { day, index } : null);
    setTaskIndex(null);
  };
  useEffect(() => {
    if (!route.params?.completion) return;
    setRecent(route.params.completion);
    navigation.setParams({ completion: null });
  }, [navigation, route.params?.completion]);
  const startPlan = () => action.run(async () => {
    const result = await act({ type: 'adopt', id: plan.id }, { publication: publication.data });
    if (pin && state.activePlan) {
      try { await act({ type: 'activate', id: result.id }); }
      catch (error) {
        navigation.replace('PlanDetails', { enrollmentId: result.id, notice: 'Plan started, but pinning failed. ' + error.message });
        return;
      }
    }
    navigation.replace('PlanDetails', { enrollmentId: result.id, created: true });
  });
  const openTask = task => {
    const problem = planTaskProblem(task);
    setTaskIndex(null);
    if (problem) navigation.navigate('Problem', { id: problem });
    else if (task.url && ['Read', 'Study'].includes(task.kind)) navigation.navigate('PlanReader', { task, topic: selected.topic, enrollmentId, day, taskIndex });
    else if (task.url) void action.run(() => openLink(task.url));
    else if (featureRoutes[task.page]) destination(navigation, featureRoutes[task.page]);
  };
  const clone = () => navigation.navigate('PlanEditor', { plan: validate(planSchema, plan) });
  if (entry && created) return <DesignPage navigation={navigation} title="Plan created" contentStyle={styles.page}>
    <Surface featured>
      <Icon name="done" size={36} />
      <Copy heading kind="headline">{plan.title} created</Copy>
      <Copy tone="secondary">{plan.days.length} scheduled days · {state.preferences.dailyMinutes} min/day target{state.activePlan === entry.id ? ' · Pinned to Today' : ''}</Copy>
      <Copy kind="mono" tone="accent">DAY {day + 1} READY</Copy>
      <Copy kind="title">{selected.topic}</Copy>
      <Copy>{selected.tasks.length} activities · {minutesFor(selected)} min total</Copy>
      <Action primary onPress={() => setCreated(false)}>Open plan workspace</Action>
      <Action onPress={() => navigation.popTo('Plans', { tab: 'mine', refreshed: route.key })}>Back to My plans</Action>
    </Surface>
  </DesignPage>;
  if (entry && view !== 'Schedule') return <Session {...{ navigation, entry, view, setView, budget, setBudget, review, setReview, clone }}
    notice={route.params?.notice} openTask={(d, i) => {
      const item = entry.plan.days[d].tasks[i];
      const problem = planTaskProblem(item);
      if (problem) navigation.navigate('Problem', { id: problem });
      else if (item.url) return openLink(item.url);
      else destination(navigation, featureRoutes[item.page]);
    }} />;
  return <DesignPage navigation={navigation} contentStyle={[styles.page, { gap: 14 }]} title={entry ? 'Plan workspace' : 'Plan details'}
    trailing={plan && <IconButton name="dots" label="Plan options" onPress={() => setOptionsOpen(true)} />}
    dock={plan && !entry ? <Button busy={action.busy} icon="arrow" onPress={() => setStarting(true)}>Start this plan</Button>
      : recentHere && nextTask >= 0 ? <Button icon="arrow" onPress={() => { action.setError(''); setTaskIndex(nextTask); }}>Next task</Button> : undefined}>
    {!plan ? publicationId ? <Remote result={publication}>{() => null}</Remote> : <Empty title="Plan unavailable" /> : <>
      {entry ? <WorkspaceHeader entry={entry} pinned={state.activePlan === entry.id} view={view} onChange={setView} /> :
        <Surface featured>
          <View style={styles.wrap}><Badge>{plan.category}</Badge><Badge>{plan.level}</Badge></View>
          <Copy heading kind="headline">{plan.title}</Copy>
          {!!plan.desc && <Copy tone="secondary">{plan.desc}</Copy>}
          <Copy kind="mono" tone="accent">{plan.days.length} days · {dailyEffort(plan)} min/day</Copy>
          {!!plan.goal && <><Copy heading kind="title">Learning goal & outcomes</Copy><Copy>{plan.goal}</Copy></>}
          <Action icon="copy" onPress={clone}>Clone as draft</Action>
        </Surface>}
      {focus?.catchUp && <Surface style={{ padding: 12, gap: 6 }}>
        <Copy kind="action" tone="warning">Catch-up Day {focus.day + 1} vs. Calendar Day {focus.calendarDay + 1}</Copy>
        <Copy kind="small" tone="secondary">Sessions follow unfinished work. Browsing the calendar won’t skip a task.</Copy>
        <Tap onPress={() => setSelectedDay(day === focus.day ? Math.min(focus.calendarDay, plan.days.length - 1) : focus.day)}>
          <Copy kind="action" tone="accent">{day === focus.day ? 'View calendar day' : 'View catch-up day'}</Copy>
        </Tap>
      </Surface>}
      {route.params?.notice && <Notice error>{route.params.notice}</Notice>}
      {!!publication.data?.author && <PlanSurface><Muted>{`Shared by ${publication.data.author}`}</Muted><Body>{publication.data.reflection}</Body></PlanSurface>}
      {action.error && <Notice error>{action.error}</Notice>}
      {recentHere && <Card emphasized><Notice icon="done">Task completed</Notice>
        <Button variant="quiet" icon="repeat" busy={action.busy} disabled={access !== 'editable'} onPress={() => action.run(() => mark(recent.index, false))}>Undo completion</Button></Card>}
      <DayNavigator plan={plan} day={day} onChange={setSelectedDay} />
      <View style={styles.stack}>
        <SprintDays {...{ plan, day, entry }} onChange={setSelectedDay} />
        <View style={styles.row}>
          <View style={styles.grow}>
            <Copy kind="label" tone="accent">{schedule ? addDays(schedule.start, day) : 'Curriculum preview'} · {minutesFor(selected)} min</Copy>
            <Copy heading kind="title">{selected.topic}</Copy>
            <Copy kind="small" tone="secondary">{selected.tasks.filter((_, i) => entry?.done[day + ':' + i]).length} of {selected.tasks.length} scheduled completed</Copy>
          </View>
          <Action compact onPress={() => setShowJump(true)}>Jump to day</Action>
        </View>
      </View>
      {showJump && <Sheet title="Jump to day" onClose={() => setShowJump(false)}>
        {plan.days.map((item, i) => <Action key={i} primary={i === day} onPress={() => { setSelectedDay(i); setShowJump(false); }}>
          Day {i + 1} · {item.topic}
        </Action>)}
      </Sheet>}
      {access === 'future' && <Notice icon="lock">Scheduled for {addDays(schedule.start, day)}.</Notice>}
      {access === 'past' && <Notice icon="lock">Past days in a Drip plan are read-only.</Notice>}
      <Surface style={{ gap: 6, padding: 12 }}>
        {selected.tasks.map((item, i) => {
          const checked = Boolean(entry?.done[day + ':' + i]);
          return <Tap key={i} style={[styles.row, { paddingVertical: 6 }]}
            accessibilityLabel={item.title + (checked ? ', complete' : '')}
            onPress={() => { action.setError(''); setTaskIndex(i); }}>
            <Icon name={checked ? 'done' : i === nextTask ? 'watch' : 'circle'} />
            <View style={styles.grow}>
              <Copy kind="action">{item.title}</Copy>
              <Copy kind="small" tone="secondary">{item.source || item.kind}</Copy>
            </View>
            <Copy kind="mono" tone="accent">{item.minutes}m</Copy>
          </Tap>;
        })}
      </Surface>
      {entry && plan.mode === 'flexible' && <View style={styles.wrap}>
        <Action icon="pen" onPress={() => navigation.navigate('PlanEditDay', { enrollmentId: entry.id, day })}>Edit this day</Action>
        <Action icon="plus" disabled={plan.days.length >= 90} onPress={() => navigation.navigate('PlanEditDay', { enrollmentId: entry.id, day: plan.days.length })}>Add plan day</Action>
      </View>}
      {entry && <View style={styles.wrap}>
        <Action primary style={{ flexGrow: 1 }} onPress={() => setView('Today')}>Open plan session</Action>
        <Action style={{ flexGrow: 1 }} onPress={() => navigation.navigate('PlanAvailability')}>Time & reminders</Action>
      </View>}
      {entry && selected.tasks.some(planTaskProblem) && <Surface>
        <Copy kind="mono" tone="accent">Follow-up stage · Revision</Copy>
        <Copy tone="secondary">Review your practice separately from the {selected.tasks.length} scheduled activities.</Copy>
        <Action icon="review" onPress={() => destination(navigation, 'ReviewHome')}>Open revision</Action>
      </Surface>}
      {!!plan.sources?.length && <Section title="Learning resources">{plan.sources.map((source, i) => <Row key={i} icon="external" title={source.name} onPress={() => action.run(() => openLink(source.url))} />)}</Section>}
    </>}
    {starting && <Sheet title="Start learning plan" onClose={() => setStarting(false)}>
      <Copy heading kind="headline">{plan.title}</Copy>
      <Copy>Starts today · {state.preferences.dailyMinutes} min/day target · {plan.mode === 'drip' ? 'Drip' : 'Flexible'}</Copy>
      <Copy tone="secondary">{routineSummary(state).next} · {state.preferences.timezone}</Copy>
      <Action icon="time" onPress={() => { setStarting(false); navigation.navigate('PlanAvailability'); }}>Edit study windows</Action>
      <Action primary={pin} disabled={!state.activePlan} accessibilityState={{ selected: pin }} icon={pin ? 'done' : 'circle'} onPress={() => setPin(!pin)}>Pin to Today</Action>
      <Copy kind="small" tone="secondary">{!state.activePlan ? 'Your first plan is pinned automatically.' : pin ? 'This replaces your pinned plan.' : 'Your current plan stays pinned.'}</Copy>
      {action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy} onPress={startPlan}>Confirm & start plan</Action>
    </Sheet>}
    {task && <Sheet title="Plan task" onClose={() => setTaskIndex(null)} dock={access === 'editable' ? <Button busy={action.busy} icon={done ? 'repeat' : 'check'} onPress={() => action.run(() => mark(taskIndex, !done))}>{done ? 'Undo completion' : 'Mark complete'}</Button> : undefined}>
      <Pill>{`${task.kind} · ${task.minutes} min`}</Pill><Title compact>{task.title}</Title>
      {(task.url || task.page) && <Button variant="secondary" icon="external" onPress={() => openTask(task)}>Open resource</Button>}
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    {plan && optionsOpen && <Sheet title="Plan options" onClose={() => setOptionsOpen(false)}>
      <Row icon="copy" title="Clone as draft" onPress={() => { setOptionsOpen(false); navigation.navigate('PlanEditor', { plan: validate(planSchema, plan) }); }} />
      <Row icon="upload" title="Import a plan" onPress={() => { setOptionsOpen(false); navigation.navigate('PlanImport'); }} />
      <Row icon="download" title="Export schedule" onPress={() => action.run(() => exportJSON('devorbit-plan.json', planFormat(plan)))} />
      {entry && !entry.completedAt && <Row icon="pin" title={state.activePlan === entry.id ? 'Unpin from Today' : 'Pin to Today'} onPress={() => action.run(async () => {
        await act({ type: state.activePlan === entry.id ? 'pause' : 'activate', id: entry.id }); setOptionsOpen(false);
      })} />}
      {entry?.completedAt && <Row icon="share" title="Publish completed plan" onPress={() => { setOptionsOpen(false); navigation.navigate('Publish', { enrollmentId: entry.id }); }} />}
      {publicationId && user && <Row icon="flag" title="Report this plan" onPress={() => { setOptionsOpen(false); navigation.navigate('Report', { kind: 'plan', target: publicationId }); }} />}
      {entry && <Button variant="danger" onPress={() => { setOptionsOpen(false); setRemoveOpen(true); }}>Remove enrollment</Button>}
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    {entry && removeOpen && <Sheet title="Remove enrollment" onClose={() => setRemoveOpen(false)} dock={<Button variant="danger" busy={action.busy} onPress={() => action.run(async () => {
      await act({ type: 'abandon', id: entry.id }); setRemoveOpen(false); navigation.goBack();
    })}>Remove enrollment</Button>}><Body>This removes the plan run and its recorded task progress.</Body>{action.error && <Notice error>{action.error}</Notice>}</Sheet>}
  </DesignPage>;
}

const studyNotes = {
  'sliding window': ['Track a contiguous range with two endpoints. Expand the right endpoint to admit a new value, then move the left endpoint just enough to restore the condition the window must satisfy.', 'What must be true of the range each time you record a candidate answer?'],
  'hash maps': ['Use a key to look up data you have already seen. For Two Sum, store each number and its index and look for the current number’s complement before adding it to the map.', 'What does looking up a complement before inserting the current number prevent?'],
};

export function PlanReaderScreen({ navigation, route }) {
  const { task, topic, enrollmentId, day, taskIndex } = route.params;
  const { state, act } = useWorkspace();
  const entry = state.enrollments.find(item => item.id === enrollmentId);
  const action = useAction();
  const editable = entry && planDayAccess(entry.plan, day, planSchedule(entry, state.preferences.timezone).currentDay) === 'editable';
  const done = Boolean(entry?.done[`${day}:${taskIndex}`]);
  const key = topic.toLowerCase().replace(/sliding windows?/, 'sliding window');
  const note = studyNotes[key];
  const overview = roadmap.find(([name]) => name.toLowerCase().startsWith(key))?.[1];
  return <DesignPage navigation={navigation} title="Plan reading" dock={editable && !done ? <Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    await act({ type: 'plan-task', id: entry.id, day, task: taskIndex, taskId: task.id ?? `legacy-${day}-${taskIndex}`, completed: true });
    navigation.popTo('PlanDetails', { completion: { day, index: taskIndex } }, { merge: true });
  })}>Mark task complete</Button> : undefined}>
    <Hero icon="book" label={`Plan resource · ${task.minutes} min`} title={task.title} description={task.source || topic} />
    {(note || overview) && <Card><Body selectable>{note?.[0] || overview}</Body></Card>}
    {note && <Section title="Check your understanding"><Body>{note[1]}</Body></Section>}
    <Button variant="secondary" icon="external" onPress={() => action.run(() => openLink(task.url))}>Open original reference</Button>
    {done && <Notice icon="done">This task is complete.</Notice>}
    {action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}

const blankTask = () => ({ title: '', kind: 'Study', minutes: 15, source: '', url: '', page: '' });
const blankDay = () => ({ topic: '', tasks: [blankTask()] });
const emptyPlan = () => ({ title: '', desc: '', goal: '', category: 'Custom', level: 'Beginner', mode: 'flexible', sources: [], days: [blankDay()] });

export function PlanEditorScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const draft = state.drafts.find(item => item.id === route.params?.id);
  const [plan, setPlan] = useState(() => structuredClone(draft ?? route.params?.plan ?? { ...emptyPlan(), goal: route.params?.initialGoal ?? '' }));
  const [day, setDay] = useState(0);
  const [routine, setRoutine] = useState(() => structuredClone(routineFor(state)));
  const action = useAction();
  const [stage, setStage] = useState(0);
  const [pendingExit, setPendingExit] = useState(null);
  const [leave, setLeave] = useState(null);
  const original = React.useRef({ plan, routine });
  const dirty = original.current.plan !== plan || original.current.routine !== routine;
  usePreventRemove(dirty && !leave, ({ data }) => setPendingExit(data.action));
  useEffect(() => { if (leave) leave(); }, [leave]);
  const stages = ['Plan basics', 'Daily schedule', 'Pace & save'];
  const scroll = React.useRef(null);
  const go = index => {
    action.setError('');
    setStage(index);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const change = (field, value) => setPlan(current => ({ ...current, [field]: value }));
  const changeDay = next => setPlan(current => ({ ...current, days: current.days.map((item, i) => i === day ? next : item) }));
  const current = plan.days[day];
  const changeTask = (index, field, value) => changeDay({ ...current, tasks: current.tasks.map((task, i) => i === index ? { ...task, [field]: value } : task) });
  const validateStage = index => {
    if (!plan.title.trim()) { go(0); action.setError('Plan title is required.'); return false; }
    if (index === 0) return true;
    const invalid = plan.days.findIndex(d => !d.topic.trim() || d.tasks.some(t =>
      !t.title.trim() || !Number.isInteger(Number(t.minutes)) || Number(t.minutes) < 1 || Number(t.minutes) > 240));
    if (invalid !== -1) {
      setDay(invalid); go(1);
      action.setError('Day ' + (invalid + 1) + ' needs a topic, a title for every task and 1 to 240 whole minutes per task.');
      return false;
    }
    return true;
  };
  const save = (start = false) => action.run(async () => {
    if (!validateStage(2)) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    const normalized = { ...plan, days: plan.days.map(day => ({ ...day, tasks: day.tasks.map(task => ({ ...task, minutes: Number(task.minutes) })) })) };
    const result = await act({ type: 'draft', id: draft?.id, version: draft?.version, plan: validate(planSchema, normalized), routine, imported: Boolean(route.params?.imported) });
    if (start) {
      const enrollment = await act({ type: 'adopt', id: result.id });
      setLeave(() => () => navigation.replace('PlanDetails', { enrollmentId: enrollment.id, created: true }));
    } else setLeave(() => () => navigation.replace('PlanDetails', { planId: result.id }));
  });
  return <DesignPage navigation={navigation} title={draft ? 'Edit plan' : 'Create learning plan'}
    contentStyle={styles.page} scrollRef={scroll}
    dock={<View style={styles.row}>
      {stage > 0 && <Action compact icon="back" accessibilityLabel="Previous stage" onPress={() => go(stage - 1)} />}
      <Action style={{ flexGrow: 1 }} disabled={action.busy} onPress={() => save()}>Save draft</Action>
      {stage < 2 ? <Action primary style={{ flex: 1 }} disabled={action.busy} onPress={() => { if (validateStage(stage)) go(stage + 1); }}>{stages[stage + 1]}</Action>
        : <Action primary style={{ flex: 1 }} disabled={action.busy} onPress={() => save(true)}>Save & start</Action>}
    </View>}>
    <View style={styles.stack}>
      <Copy kind="mono" tone="accent">Stage {stage + 1} of 3{route.params?.imported ? ' · Imported' : ''}</Copy>
      <Copy heading kind="headline">{stages[stage]}</Copy><Progress value={(stage + 1) * 100 / 3} />
    </View>
    {action.error && <Notice error>{action.error}</Notice>}
    {stage === 0 && <Surface>
    <Field label="Plan title" value={plan.title} maxLength={120} onChangeText={value => change('title', value)} />
    <Field label="Description" value={plan.desc} maxLength={500} multiline onChangeText={value => change('desc', value)} />
    <Field label="Learning goal" value={plan.goal} maxLength={250} onChangeText={value => change('goal', value)} />
    <Select label="Category" value={plan.category} items={categories} onChange={value => change('category', value)} />
    <Select label="Level" value={plan.level} items={levels} onChange={value => change('level', value)} />
    </Surface>}
    {stage === 1 && <Section title={plan.days.length + ' scheduled days'}>
      <SprintDays plan={plan} day={day} onChange={setDay} />
      <Select label="Edit day" value={day} items={plan.days.map((_, i) => i)} format={i => `Day ${i + 1}${plan.days[i].topic ? ` · ${plan.days[i].topic}` : ''}`} onChange={setDay} />
      <Actions><Button variant="secondary" icon="plus" disabled={plan.days.length >= 90} onPress={() => { change('days', [...plan.days, blankDay()]); setDay(plan.days.length); }}>Add day</Button>
        <Button variant="secondary" icon="copy" disabled={plan.days.length >= 90} onPress={() => { change('days', [...plan.days, structuredClone(current)]); setDay(plan.days.length); }}>Duplicate day</Button></Actions>
      <Field label="Day topic" value={current.topic} maxLength={120} onChangeText={topic => changeDay({ ...current, topic })} />
      {current.tasks.map((task, i) => <Surface key={i}>
        <Copy kind="label" tone="accent">Day {day + 1} · Task {i + 1} of {current.tasks.length}</Copy>
        <Field label={`Task ${i + 1} title`} value={task.title} maxLength={240} onChangeText={value => changeTask(i, 'title', value)} />
        <Select label="Task type" value={task.kind} items={kinds} onChange={value => changeTask(i, 'kind', value)} />
        <Field label="Minutes" keyboardType="number-pad" value={String(task.minutes)} onChangeText={value => changeTask(i, 'minutes', value)} />
        <View style={styles.wrap}>{[15, 25, 40, 60].map(n => <Action compact primary={Number(task.minutes) === n} key={n} onPress={() => changeTask(i, 'minutes', n)}>{n}m</Action>)}</View>
        <Field label="Source name" value={task.source} onChangeText={value => changeTask(i, 'source', value)} />
        <Field label="Resource link" keyboardType="url" value={task.url} onChangeText={value => changeTask(i, 'url', value)} />
        <Select label="Workspace shortcut" value={task.page} items={['', ...pages]} format={item => featureNames[item] || 'None'} onChange={value => changeTask(i, 'page', value)} />
        {current.tasks.length > 1 && <Button variant="danger" onPress={() => changeDay({ ...current, tasks: current.tasks.filter((_, j) => j !== i) })}>Remove task</Button>}
      </Surface>)}
      <Button variant="secondary" icon="plus" disabled={current.tasks.length >= 12} onPress={() => changeDay({ ...current, tasks: [...current.tasks, blankTask()] })}>Add task</Button>
      {plan.days.length > 1 && <Button variant="danger" onPress={() => { change('days', plan.days.filter((_, i) => i !== day)); setDay(Math.max(0, day - 1)); }}>Remove day</Button>}
    </Section>}
    {stage === 2 && <>
    <Surface>
    <Select label="Schedule mode" value={plan.mode ?? 'flexible'} items={planModes} format={value => value === 'drip' ? 'Drip' : 'Flexible'} onChange={value => change('mode', value)} />
    <Muted>{plan.mode === 'drip' ? 'Update today. Earlier days stay read-only.' : 'Edit today and future days. Catch up on unfinished earlier activities.'}</Muted>
    </Surface>
    <Section title="Study windows"><MobileRoutineFields compact value={routine} onChange={setRoutine} /><Muted>Times use {state.preferences.timezone}. Saving updates your shared learning availability.</Muted></Section>
    <Section title="Learning resources">
      {plan.sources.map((source, i) => <Card key={i}>
        <Field label="Resource name" value={source.name} onChangeText={name => change('sources', plan.sources.map((item, j) => j === i ? { ...item, name } : item))} />
        <Field label="Resource URL" value={source.url} keyboardType="url" onChangeText={url => change('sources', plan.sources.map((item, j) => j === i ? { ...item, url } : item))} />
        <Button variant="quiet" onPress={() => change('sources', plan.sources.filter((_, j) => j !== i))}>Remove resource</Button>
      </Card>)}
      <Button variant="secondary" icon="plus" disabled={plan.sources.length >= 30} onPress={() => change('sources', [...plan.sources, { name: '', url: '' }])}>Add resource</Button>
    </Section>
    <Section title="Live card preview"><PlanSurface highlighted><PlanHeading title={plan.title || 'Your learning plan'} detail={`${plan.category} · ${plan.level}`} /><Body>{plan.goal || 'Set a goal and build your daily practice.'}</Body><Muted>{`${plan.days.length} days · ${Math.round(plan.days.reduce((sum, day) => sum + day.tasks.reduce((total, task) => total + Number(task.minutes || 0), 0), 0) / plan.days.length)} min/day · ${plan.days.flatMap(day => day.tasks).length} tasks`}</Muted></PlanSurface></Section>
    </>}
    {draft && <Confirm title="Delete draft" message="Delete this private draft from your workspace?" onConfirm={async () => { await act({ type: 'draft-delete', id: draft.id }); setLeave(() => () => navigation.goBack()); }} />}
    {pendingExit && <Sheet title="Unsaved changes" onClose={() => setPendingExit(null)}>
      <Copy>Leaving now will discard your edits to {plan.title || 'this plan'}.</Copy>
      <Action primary onPress={() => setPendingExit(null)}>Keep editing</Action>
      <Button variant="danger" onPress={() => navigation.dispatch(pendingExit)}>Discard changes</Button>
    </Sheet>}
  </DesignPage>;
}

export function PublishScreen({ navigation, route }) {
  const { user, api } = useWorkspace();
  const [reflection, setReflection] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const action = useAction();
  const id = route.params?.enrollmentId;
  return <Page navigation={navigation} title="Publish plan">
    <Title subtitle="Share your completed schedule and what worked for you." compact>Publish a plan</Title>
    {!user?.profile ? <Empty icon="lock" title="A profile is required" description="Set up your public name before publishing a plan.">
      <Button onPress={() => navigation.navigate(user ? 'EditProfile' : 'SignIn')}>{user ? 'Set up profile' : 'Sign in'}</Button></Empty> : <>
      <Field label="Public reflection" value={reflection} onChangeText={setReflection} multiline maxLength={1200} />
      <Notice icon="shield">The schedule and reflection will be public. Private notes and attempts stay in your workspace.</Notice>
      <Button icon="share" disabled={reflection.trim().length < 20} onPress={() => { action.setError(''); setConfirmOpen(true); }}>Review publication</Button>
      {confirmOpen && <Sheet title="Publish this plan?" onClose={() => { if (!action.busy) setConfirmOpen(false); }} dock={<Button icon="share" busy={action.busy} onPress={() => action.run(async () => {
        const result = await api('/publications', { method: 'POST', data: { id, reflection } });
        setConfirmOpen(false); navigation.replace('PlanDetails', { publicationId: result.id });
      })}>Publish plan</Button>}>
        <Muted>Public reflection</Muted><Body>{reflection}</Body>
        <Notice icon="people">Other developers can read your reflection and adopt a copy of the schedule.</Notice>
        {action.error && <Notice error>{action.error}</Notice>}
      </Sheet>}
    </>}
  </Page>;
}
