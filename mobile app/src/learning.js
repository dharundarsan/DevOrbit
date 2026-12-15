import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { curatedPlans, focusTasks, problems, roadmap } from '../../shared/catalog.js';
import { addDays, categories, kinds, levels, pages, planDayAccess, planModes, planProgress, planSchedule, planSchema, planTaskProblem, summarize, validate } from '../../shared/model.js';
import { useRemote, useWorkspace } from './state';
import { exportJSON, pickJSON } from './files';
import { apiConfigured, openLink, query } from './api';
import { Actions, Body, Button, Card, Confirm, Empty, Field, Hero, Icon, IconButton, Metrics, Muted, Notice, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Sheet, Title, useAction } from './ui';
import { routineFor, taskIdentity } from '../../shared/planning.js';
import { MobilePlanningOverview, MobilePlanReminder, MobileRoutineFields } from './planning';

const featureRoutes = {
  today: 'TodayHome', plans: 'Plans', feed: 'Feed', reels: 'Reels', coding: 'PracticeHome', roadmaps: 'Roadmaps',
  projects: 'Projects', vault: 'Vault', revision: 'ReviewHome', library: 'Library', github: 'GitHub', mentor: 'Mentor',
};
const featureNames = {
  today: 'Today', plans: 'Learning plans', feed: 'Tech Feed', reels: 'Tech Reels', coding: 'Coding Practice', roadmaps: 'Roadmaps',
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

export function TodayScreen({ navigation }) {
  const { state, user, transfer, act } = useWorkspace();
  const action = useAction();
  const stats = summarize(state);
  const entry = state.enrollments.find(item => item.id === state.activePlan);
  const schedule = entry && planSchedule(entry, state.preferences.timezone);
  const day = entry ? Math.max(0, Math.min(schedule.currentDay, entry.plan.days.length - 1)) : 0;
  const progress = entry && planProgress(entry);
  const name = user?.profile?.displayName?.split(' ')[0] || user?.suggestion?.displayName?.split(' ')[0];
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: state.preferences.timezone }).format(new Date());
  return <Page main trailing={<HeaderTools navigation={navigation} />}>
    <MobilePlanReminder navigation={navigation} />
    <Title label={date} subtitle={`${state.preferences.dailyMinutes} minutes available for a session.`}>{name ? `Good to see you, ${name}` : 'Your daily workspace'}</Title>
    {transfer && <Row icon="copy" title="Bring your guest progress" description="Review what’s ready to copy" onPress={() => navigation.navigate('GuestTransfer')} />}
    {entry ? <Hero title={entry.plan.title} label="Your active plan" description={`Day ${day + 1} of ${entry.plan.days.length} · ${progress.percent}% complete`}>
      <Progress value={progress.percent} label="Plan completion" /><Button icon="arrow" onPress={() => navigation.navigate('PlanDetails', { enrollmentId: entry.id })}>Continue your plan</Button>
    </Hero> : <Hero title="Make progress today" label="Learning plans" description="Start a structured plan and pin your next task here.">
      <Button icon="arrow" onPress={() => navigation.navigate('Plans')}>Explore plans</Button>
    </Hero>}
    {action.error && <Notice error>{action.error}</Notice>}
    {entry && <Section title={entry.plan.days[day].topic}>
      {entry.plan.days[day].tasks.slice(0, 3).map((task, i) => {
        const done = Boolean(entry.done[`${day}:${i}`]);
        return <Row key={i} icon={done ? 'done' : task.kind === 'Practice' ? 'practice' : 'book'} title={task.title}
          description={`${task.kind} · ${task.minutes} min${done ? ' · Complete' : ''}`}
          onPress={() => navigation.navigate('PlanDetails', { enrollmentId: entry.id, day, task: i })} />;
      })}
    </Section>}
    <Section title="Up next">
      <Row icon="review" title="Smart Revision" description={`${stats.revisionDue} due · ${stats.revisionSuggested} suggestions`} onPress={() => stats.revisionDue
        ? navigation.getParent()?.navigate('Review', { screen: 'SmartRevisionSession', initial: false }) : destination(navigation, 'ReviewHome')} />
      <Row icon="review" title="Review flashcards" description={`${stats.due} due today`} onPress={() => destination(navigation, 'ReviewHome')} />
      <Row icon="feed" title="Read the Tech Feed" description="Find an engineering story worth keeping" onPress={() => navigation.navigate('Feed')} />
    </Section>
    {!entry && <Section title="Today’s focus">{focusTasks.slice(0, 3).map(([id, title, , minutes, page]) => {
      const done = Boolean(state.focus[stats.day]?.[id]);
      return <Row key={id} icon={done ? 'done' : 'circle'} title={title} description={done ? 'Complete' : `${minutes} min`} selected={done}
        trailing={<IconButton name="arrow" label={`Open ${featureNames[page]}`} onPress={event => {
          event.stopPropagation();
          destination(navigation, featureRoutes[page]);
        }} />}
        onPress={() => action.run(() => act({ type: 'focus', id, completed: !done }))} />;
    })}</Section>}
    <Section title="This week"><Metrics items={[[`${stats.streak} days`, 'Streak'], [`${stats.minutes} min`, 'Logged'], [stats.solved, 'Problems solved']]} />
      <Row icon="chart" title="Learning activity" onPress={() => navigation.navigate('Analytics')} /></Section>
  </Page>;
}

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
    { id: 'Practice', route: 'PracticeHome', icon: 'practice', title: 'Coding Practice', description: 'Problems, attempts, and solutions' },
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

const choices = [['discover', 'Discover'], ['mine', 'My plans'], ['drafts', 'Drafts'], ['community', 'Community']];
const minutesFor = day => day.tasks.reduce((total, task) => total + task.minutes, 0);
const planLine = plan => [plan.author, `${plan.days.length} days`, `~${Math.round(plan.days.reduce((total, day) => total + minutesFor(day), 0) / plan.days.length)} min/day`, plan.category, plan.level].filter(Boolean).join(' · ');
const planFormat = plan => ({ format: 'devgrowth-plan-v1', plan: validate(planSchema, plan) });

export function PlansScreen({ navigation, route }) {
  const { state, user, api } = useWorkspace();
  const [tab, setTab] = useState(route.params?.tab ?? 'discover');
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState('All categories');
  const [level, setLevel] = useState('Any level');
  const [duration, setDuration] = useState('Any duration');
  const [filterOpen, setFilterOpen] = useState(false);
  const isFocused = useIsFocused();
  const community = useRemote(tab === 'community' ? '/publications' : null, { enabled: isFocused });
  const publications = useRemote(user && tab === 'drafts' ? '/my-publications' : null, { enabled: isFocused });
  const action = useAction();
  const render = (plans, mode) => {
    const list = plans.filter(item => {
      const plan = mode === 'mine' ? item.plan : item;
      return `${plan.title} ${plan.category} ${plan.author ?? ''}`.toLowerCase().includes(filter.trim().toLowerCase())
        && (category === 'All categories' || category === plan.category) && (level === 'Any level' || level === plan.level)
        && (duration === 'Any duration' || plan.days.length <= Number(duration));
    });
    return list.length ? list.map((item, index) => {
      const plan = mode === 'mine' ? item.plan : item;
      const next = mode === 'mine' ? { enrollmentId: item.id } : mode === 'community' ? { publicationId: item.id } : { planId: plan.id };
      const details = () => navigation.navigate('PlanDetails', next);
      if (index === 0 && mode === 'discover') return <Hero key={item.id} icon="map" label={planLine(plan)} title={plan.title} description={plan.desc || plan.goal}>
        <Button icon="arrow" onPress={details}>Preview {plan.title}</Button>
      </Hero>;
      if (mode === 'community') return <Card key={item.id} emphasized={index === 0}>
        <Row icon="plan" title={plan.title} description={planLine(plan)} onPress={details} />
        {!!plan.reflection && <Muted numberOfLines={2}>{plan.reflection}</Muted>}
      </Card>;
      return <Row key={item.id} icon={mode === 'drafts' ? 'pen' : 'plan'} title={plan.title} description={planLine(plan)}
        trailing={mode === 'mine' ? `${planProgress(item).percent}%` : undefined}
        onPress={mode === 'drafts' ? () => navigation.navigate('PlanEditor', { id: item.id }) : details} />;
    }) : <Empty icon="plan" title={plans.length ? 'No plans match' : 'No plans here yet'} description="Change filters or explore the curated plans." />;
  };
  return <Page navigation={navigation} title="Plans" trailing={<><IconButton name="filter" label="Filter plans" onPress={() => setFilterOpen(true)} /><IconButton name="plus" label="Create plan" onPress={() => navigation.navigate('PlanEditor')} /></>}>
    <Title subtitle={tab === 'community' ? 'Browse schedules and reflections shared by other developers.' : 'Find a schedule or build your own.'}>{tab === 'community' ? 'Community plans' : 'Learning plans'}</Title>
    <Segments items={choices} value={tab} onChange={setTab} label="Plan views" />
    {tab === 'mine' && <MobilePlanningOverview navigation={navigation} />}
    <SearchField value={filter} onChangeText={setFilter} placeholder="Find a plan" />
    {tab === 'drafts' && <>
      <Button variant="secondary" icon="upload" onPress={() => navigation.navigate('PlanImport')}>Import plan JSON</Button>
      <Button variant="quiet" icon="download" onPress={() => action.run(() => exportJSON('devorbit-plan-template.json', planFormat({ ...emptyPlan(), title: 'My learning plan', days: [{ topic: 'First topic', tasks: [{ ...blankTask(), title: 'Study the first concept' }] }] })))}>Download import template</Button>
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
    {tab === 'community' ? <Remote result={community}>{list => render(list, tab)}</Remote> : render(tab === 'mine' ? state.enrollments : tab === 'drafts' ? state.drafts : curatedPlans, tab)}
    {tab === 'drafts' && user && <Section title="Your publications"><Remote result={publications}>{list => list.length ? list.map(plan => <Card key={plan.id}>
      <Row icon="book" title={plan.title} description={plan.visible ? 'Published' : 'Unpublished'} onPress={plan.visible ? () => navigation.navigate('PlanDetails', { publicationId: plan.id }) : undefined} />
      {plan.visible && <Confirm title="Unpublish plan" message="Already enrolled learners can keep their copy." onConfirm={async () => { await api(`/publications/${plan.id}`, { method: 'DELETE' }); publications.refresh(); }}>Unpublish</Confirm>}
    </Card>) : <Muted>Completed plans you publish will appear here.</Muted>}</Remote></Section>}
    {filterOpen && <Sheet title="Filter plans" onClose={() => setFilterOpen(false)}>
      <Select inline label="Category" value={category} items={['All categories', ...categories]} onChange={setCategory} />
      <Select inline label="Level" value={level} items={['Any level', ...levels]} onChange={setLevel} />
      <Select inline label="Duration" value={duration} items={['Any duration', '7', '14', '21', '30']} format={item => item === 'Any duration' ? item : `Up to ${item} days`} onChange={setDuration} />
    </Sheet>}
  </Page>;
}

export function PlanImportScreen({ navigation }) {
  const [selected, setSelected] = useState(null);
  const action = useAction();
  const choose = () => action.run(async () => {
    const file = await pickJSON();
    if (!file) return;
    setSelected(null);
    if (file.data?.format !== 'devgrowth-plan-v1') throw new Error('Choose a DevOrbit plan export.');
    setSelected({ name: file.name, plan: validate(planSchema, file.data.plan) });
  });
  return <Page title="Plans" navigation={navigation} dock={selected ? <Button icon="arrow" onPress={() => navigation.navigate('PlanEditor', { plan: selected.plan, imported: true })}>Review in editor</Button> : undefined}>
    <Title subtitle="Preview a DevOrbit JSON schedule before saving it as a draft.">Import a plan</Title>
    {selected && <><Notice icon="done">{selected.name} selected</Notice>
      <Section title="Schedule preview"><Card emphasized><Title compact subtitle={planLine(selected.plan)}>{selected.plan.title}</Title>
        <Body>{`First day · ${selected.plan.days[0].topic}`}</Body></Card></Section></>}
    <Button icon="upload" variant={selected ? 'secondary' : 'primary'} busy={action.busy} onPress={choose}>{selected ? 'Choose a different file' : 'Choose plan JSON'}</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function PlanDetailsScreen({ navigation, route }) {
  const { state, user, act } = useWorkspace();
  const { enrollmentId, planId, publicationId } = route.params ?? {};
  const entry = state.enrollments.find(item => item.id === enrollmentId);
  const publication = useRemote(publicationId ? `/publications/${encodeURIComponent(publicationId)}` : null);
  const plan = entry?.plan ?? [...state.drafts, ...curatedPlans].find(item => item.id === planId) ?? publication.data;
  const schedule = entry ? planSchedule(entry, state.preferences.timezone) : null;
  const [selectedDay, setSelectedDay] = useState(route.params?.day ?? null);
  const [taskIndex, setTaskIndex] = useState(route.params?.task ?? null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [recent, setRecent] = useState(null);
  const action = useAction();
  const day = Math.min(Math.max(selectedDay ?? schedule?.currentDay ?? 0, 0), (plan?.days.length ?? 1) - 1);
  const selected = plan?.days[day];
  const task = selected?.tasks[taskIndex];
  const progress = entry && planProgress(entry);
  const done = task && Boolean(entry?.done[`${day}:${taskIndex}`]);
  const access = entry && planDayAccess(plan, day, schedule.currentDay);
  const firstShown = Math.max(0, Math.min(day - 2, (plan?.days.length ?? 0) - 5));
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
    navigation.replace('PlanDetails', { enrollmentId: result.id });
  });
  const openTask = task => {
    const problem = planTaskProblem(task);
    setTaskIndex(null);
    if (problem) navigation.navigate('Problem', { id: problem });
    else if (task.url && ['Read', 'Study'].includes(task.kind)) navigation.navigate('PlanReader', { task, topic: selected.topic, enrollmentId, day, taskIndex });
    else if (task.url) void action.run(() => openLink(task.url));
    else if (featureRoutes[task.page]) destination(navigation, featureRoutes[task.page]);
  };
  return <Page navigation={navigation} title={entry ? 'Daily plan' : 'Plan preview'}
    trailing={plan && <IconButton name="dots" label="Plan options" onPress={() => setOptionsOpen(true)} />}
    dock={plan && !entry ? <Button busy={action.busy} icon="arrow" onPress={startPlan}>Start this plan</Button>
      : recentHere && nextTask >= 0 ? <Button icon="arrow" onPress={() => { action.setError(''); setTaskIndex(nextTask); }}>Next task</Button> : undefined}>
    {!plan ? publicationId ? <Remote result={publication}>{() => null}</Remote> : <Empty title="Plan unavailable" /> : <>
      <Title label={entry ? 'My learning plan' : (plan.origin === 'community' ? 'Community plan' : plan.category)} subtitle={entry ? plan.title : plan.desc || plan.goal}>{entry ? (day === schedule.currentDay ? 'Today’s plan' : `Day ${day + 1} plan`) : plan.title}</Title>
      <Card emphasized><Actions><Pill>{`${plan.days.length} days`}</Pill><Pill>{plan.mode === 'drip' ? 'Drip' : 'Flexible'}</Pill><Pill>{plan.level}</Pill></Actions>
        {progress && <><Body>{progress.completed} of {progress.total} tasks complete</Body><Progress value={progress.percent} /></>}
        {!!publication.data?.author && <><Muted>{`Shared by ${publication.data.author}`}</Muted><Body>{publication.data.reflection}</Body></>}
      </Card>
      {action.error && <Notice error>{action.error}</Notice>}
      {entry && <Actions><Button icon="watch" onPress={() => navigation.navigate('PlanSession', { enrollmentId: entry.id })}>Open plan session</Button><Button variant="secondary" icon="time" onPress={() => navigation.navigate('PlanAvailability')}>Time & reminders</Button></Actions>}
      {recentHere && <Card emphasized><Notice icon="done">Task completed</Notice>
        <Button variant="quiet" icon="repeat" busy={action.busy} disabled={access !== 'editable'} onPress={() => action.run(() => mark(recent.index, false))}>Undo completion</Button></Card>}
      <Select label="Jump to day" value={day} items={plan.days.map((_, i) => i)} onChange={setSelectedDay} format={i => `Day ${i + 1} · ${plan.days[i].topic}`} />
      <Segments label="Nearby plan days" items={plan.days.slice(firstShown, firstShown + 5).map((_, index) => [firstShown + index, String(firstShown + index + 1)])} value={day} onChange={setSelectedDay} />
      <Muted>{`${minutesFor(selected)} min planned for this day`}</Muted>
      {entry?.plan.mode === 'flexible' && <Button variant="secondary" icon="pen" onPress={() => navigation.navigate('PlanEditDay', { enrollmentId: entry.id, day })}>Edit this day</Button>}
      {entry?.plan.mode === 'flexible' && <Button variant="quiet" icon="plus" disabled={plan.days.length >= 90} onPress={() => navigation.navigate('PlanEditDay', { enrollmentId: entry.id, day: plan.days.length })}>Add plan day</Button>}
      {access === 'future' && <Notice icon="lock">Scheduled for {addDays(schedule.start, day)}.</Notice>}
      {access === 'past' && <Notice icon="lock">Past days in a Drip plan are read-only.</Notice>}
      <Section title={selected.topic}>{selected.tasks.map((task, i) => {
        const checked = Boolean(entry?.done[`${day}:${i}`]);
        return <Row key={i} icon={checked ? 'done' : task.kind === 'Practice' ? 'practice' : 'book'} title={task.title}
          description={`${task.kind} · ${task.minutes} min${checked ? ' · Complete' : ''}`} onPress={() => { action.setError(''); setTaskIndex(i); }} />;
      })}</Section>
      <Actions>{day > 0 && <Button variant="secondary" onPress={() => setSelectedDay(day - 1)}>Previous day</Button>}
        {day < plan.days.length - 1 && <Button variant="secondary" onPress={() => setSelectedDay(day + 1)}>Next day</Button>}</Actions>
      {!!plan.sources?.length && <Section title="Learning resources">{plan.sources.map((source, i) => <Row key={i} icon="external" title={source.name} onPress={() => action.run(() => openLink(source.url))} />)}</Section>}
    </>}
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
  </Page>;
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
  return <Page navigation={navigation} title="Plan reading" dock={editable && !done ? <Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    await act({ type: 'plan-task', id: entry.id, day, task: taskIndex, taskId: task.id ?? `legacy-${day}-${taskIndex}`, completed: true });
    navigation.popTo('PlanDetails', { completion: { day, index: taskIndex } }, { merge: true });
  })}>Mark task complete</Button> : undefined}>
    <Hero icon="book" label={`Plan resource · ${task.minutes} min`} title={task.title} description={task.source || topic} />
    {(note || overview) && <Card><Body selectable>{note?.[0] || overview}</Body></Card>}
    {note && <Section title="Check your understanding"><Body>{note[1]}</Body></Section>}
    <Button variant="secondary" icon="external" onPress={() => action.run(() => openLink(task.url))}>Open original reference</Button>
    {done && <Notice icon="done">This task is complete.</Notice>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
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
  const change = (field, value) => setPlan(current => ({ ...current, [field]: value }));
  const changeDay = next => setPlan(current => ({ ...current, days: current.days.map((item, i) => i === day ? next : item) }));
  const current = plan.days[day];
  const changeTask = (index, field, value) => changeDay({ ...current, tasks: current.tasks.map((task, i) => i === index ? { ...task, [field]: value } : task) });
  const save = () => action.run(async () => {
    const normalized = { ...plan, days: plan.days.map(day => ({ ...day, tasks: day.tasks.map(task => ({ ...task, minutes: Number(task.minutes) })) })) };
    const result = await act({ type: 'draft', id: draft?.id, version: draft?.version, plan: validate(planSchema, normalized), routine, imported: Boolean(route.params?.imported) });
    navigation.replace('PlanDetails', { planId: result.id });
  });
  return <Page navigation={navigation} title="Draft editor" dock={<Button icon="check" busy={action.busy} onPress={save}>Save draft</Button>}>
    <Title compact subtitle="Set a goal, then give each day a few concrete tasks.">{route.params?.imported ? 'Review imported plan' : draft ? 'Edit your plan' : 'Build a plan'}</Title>
    <Field label="Plan title" value={plan.title} maxLength={120} onChangeText={value => change('title', value)} />
    <Field label="Description" value={plan.desc} maxLength={500} multiline onChangeText={value => change('desc', value)} />
    <Field label="Learning goal" value={plan.goal} maxLength={250} onChangeText={value => change('goal', value)} />
    <Select label="Category" value={plan.category} items={categories} onChange={value => change('category', value)} />
    <Select label="Level" value={plan.level} items={levels} onChange={value => change('level', value)} />
    <Select label="Schedule mode" value={plan.mode ?? 'flexible'} items={planModes} format={value => value === 'drip' ? 'Drip' : 'Flexible'} onChange={value => change('mode', value)} />
    <Muted>{plan.mode === 'drip' ? 'Update today. Earlier days stay read-only.' : 'Edit today and future days. Catch up on unfinished earlier activities.'}</Muted>
    <Section title="Schedule">
      <Select label="Edit day" value={day} items={plan.days.map((_, i) => i)} format={i => `Day ${i + 1}${plan.days[i].topic ? ` · ${plan.days[i].topic}` : ''}`} onChange={setDay} />
      <Actions><Button variant="secondary" icon="plus" disabled={plan.days.length >= 90} onPress={() => { change('days', [...plan.days, blankDay()]); setDay(plan.days.length); }}>Add day</Button>
        <Button variant="secondary" icon="copy" disabled={plan.days.length >= 90} onPress={() => { change('days', [...plan.days, structuredClone(current)]); setDay(plan.days.length); }}>Duplicate day</Button></Actions>
      <Field label="Day topic" value={current.topic} maxLength={120} onChangeText={topic => changeDay({ ...current, topic })} />
      {current.tasks.map((task, i) => <Card key={i}>
        <Field label={`Task ${i + 1} title`} value={task.title} maxLength={240} onChangeText={value => changeTask(i, 'title', value)} />
        <Select label="Task type" value={task.kind} items={kinds} onChange={value => changeTask(i, 'kind', value)} />
        <Field label="Minutes" keyboardType="number-pad" value={String(task.minutes)} onChangeText={value => changeTask(i, 'minutes', value)} />
        <Field label="Resource link" keyboardType="url" value={task.url} onChangeText={value => changeTask(i, 'url', value)} />
        <Select label="Workspace shortcut" value={task.page} items={['', ...pages]} format={item => featureNames[item] || 'None'} onChange={value => changeTask(i, 'page', value)} />
        {current.tasks.length > 1 && <Button variant="danger" onPress={() => changeDay({ ...current, tasks: current.tasks.filter((_, j) => j !== i) })}>Remove task</Button>}
      </Card>)}
      <Button variant="secondary" icon="plus" disabled={current.tasks.length >= 12} onPress={() => changeDay({ ...current, tasks: [...current.tasks, blankTask()] })}>Add task</Button>
      {plan.days.length > 1 && <Button variant="danger" onPress={() => { change('days', plan.days.filter((_, i) => i !== day)); setDay(Math.max(0, day - 1)); }}>Remove day</Button>}
    </Section>
    <Section title="Time & reminders"><MobileRoutineFields value={routine} onChange={setRoutine} /><Muted>Times use {state.preferences.timezone}. Saving updates your shared learning availability.</Muted></Section>
    <Section title="Learning resources">
      {plan.sources.map((source, i) => <Card key={i}>
        <Field label="Resource name" value={source.name} onChangeText={name => change('sources', plan.sources.map((item, j) => j === i ? { ...item, name } : item))} />
        <Field label="Resource URL" value={source.url} keyboardType="url" onChangeText={url => change('sources', plan.sources.map((item, j) => j === i ? { ...item, url } : item))} />
        <Button variant="quiet" onPress={() => change('sources', plan.sources.filter((_, j) => j !== i))}>Remove resource</Button>
      </Card>)}
      <Button variant="secondary" icon="plus" disabled={plan.sources.length >= 30} onPress={() => change('sources', [...plan.sources, { name: '', url: '' }])}>Add resource</Button>
    </Section>
    {draft && <Confirm title="Delete draft" message="Delete this private draft from your workspace?" onConfirm={async () => { await act({ type: 'draft-delete', id: draft.id }); navigation.goBack(); }} />}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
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
