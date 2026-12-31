import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { activityWeek, homeJourney } from '../../shared/home.js';
import { dailyReading, readingKey } from '../../shared/daily-reading.js';
import { curatedPlans } from '../../shared/catalog.js';
import { planProgress, planTaskProblem, summarize } from '../../shared/model.js';
import { planSessionFocus, taskIdentity } from '../../shared/planning.js';
import { useWorkspace } from './state';
import { StitchTheme } from './theme';
import { HeaderTools } from './learning';
import { destination } from './workspace-links';
import { MobilePlanReminder } from './planning';
import { Icon, Notice, RequestFailure, Page, Row, Sheet, useAction } from './ui';
import { Action, Badge, Copy, layout as s, radius, Surface, Tap, useColors, useWorkspaceClock } from './native-design';
import { InterviewGoal, Preparation } from './interview-goal';

function Recommended({ navigation }) {
  return <View style={s.stack}>
    <View style={s.row}>
      <Copy kind="title" heading style={s.grow}>Recommended learning tracks</Copy>
      <Tap onPress={() => destination(navigation, 'Plans', { tab: 'discover' })}><Copy kind="label" tone="accent">Find a plan →</Copy></Tap>
    </View>
    {['dsa21', 'backend28', 'balanced30'].map(id => curatedPlans.find(plan => plan.id === id)).filter(Boolean).map(plan =>
      <Surface key={plan.id} style={s.row}>
        <View style={s.grow}>
          <Copy kind="caption" tone="accent">{plan.days.length} days · {plan.level}</Copy>
          <Copy kind="title">{plan.title}</Copy>
          <Copy kind="small" tone="secondary" numberOfLines={3}>{plan.desc}</Copy>
        </View>
        <Action compact accessibilityLabel={'Preview ' + plan.title} onPress={() => navigation.navigate('PlanDetails', { planId: plan.id })}>Preview</Action>
      </Surface>)}
  </View>;
}

function PlanOverview({ journey, select, navigation, today }) {
  const { entry, plans, index, sessionFocus, status, editable, next, progress, tasks, key, custom } = journey;
  const { state, act } = useWorkspace();
  const [picker, setPicker] = useState(false);
  const action = useAction();
  const c = useColors();
  const day = index + 1;
  const current = entry.plan.days[index];
  const catchUp = index < sessionFocus.calendarDay && editable && next >= 0;
  const open = (task, dayIndex = index) => navigation.navigate('PlanDetails', { enrollmentId: entry.id, day: dayIndex, task });
  const done = i => Boolean(entry.done[index + ':' + i]);
  const completed = tasks.filter((_, i) => done(i)).length;
  const minutes = tasks.reduce((sum, task) => sum + task.minutes, 0);
  const sessionDay = index === sessionFocus.day && editable && next >= 0;
  const problems = new Map(tasks.map(task => [planTaskProblem(task), task.title.replace(/^Solve /i, '')]));
  problems.delete('');
  const path = useRef(null);
  const visibleIndex = journey.nodes.findIndex(node => node.selected);
  React.useEffect(() => {
    path.current?.scrollTo({ x: Math.max(0, visibleIndex - 1) * 146, animated: false });
  }, [visibleIndex, index, entry.id]);
  return <>
    <Tap style={[s.row, { backgroundColor: c.panel, borderColor: c.edge, borderWidth: 1, borderRadius: radius.md, padding: 12 }]}
      accessibilityLabel={'Active plan, ' + entry.plan.title + ', ' + progress.percent + '%'} onPress={() => setPicker(true)}>
      <Badge>Pinned</Badge><Copy kind="action" style={{ flex: 1 }}>{entry.plan.title}</Copy>
      <Copy kind="label" tone="accent">{progress.percent}%</Copy><Icon name="down" size={16} />
    </Tap>
    {picker && <Sheet title="Switch active plan" onClose={() => setPicker(false)}>
      <Copy tone="secondary">Your pinned plan drives Today recommendations.</Copy>
      {plans.map(item => <Tap key={item.id} accessibilityLabel={item.plan.title}
        accessibilityState={{ selected: item.id === entry.id }} disabled={action.busy}
        onPress={() => action.run(async () => {
          if (item.id !== entry.id) await act({ type: 'activate', id: item.id });
          select(null);
          setPicker(false);
        })}>
          <Surface featured={item.id === entry.id} style={{ width: '100%' }}>
            <View style={s.row}>
              <Copy kind="title" style={s.grow}>{item.plan.title}</Copy>
              <Badge>{item.id === entry.id ? 'Pinned' : 'Switch'}</Badge>
            </View>
            <Copy kind="small" tone="secondary">{item.plan.days.length} days · Day {planSessionFocus(state, item).day + 1} · {planProgress(item).percent}% complete</Copy>
          </Surface>
        </Tap>)}
      <Action onPress={() => { setPicker(false); destination(navigation, 'Plans'); }}>Manage plans</Action>
      <Action onPress={() => { setPicker(false); destination(navigation, 'Plans', { tab: 'discover' }); }}>Explore plans</Action>
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    <Surface featured>
      <View style={[s.wrap, { justifyContent: 'space-between' }]}>
        <Copy kind="mono" tone="accent">YOUR NEXT STEP</Copy>
        <Copy kind="label" tone={catchUp ? 'warning' : 'secondary'}>{catchUp ? 'Catch-up' : status} · Day {day}</Copy>
      </View>
      <View style={s.stack}>
        <Copy heading kind="headline">{catchUp ? 'Catch up on Day ' + day : 'Day ' + day + ' of ' + entry.plan.days.length}</Copy>
        <Copy kind="title" tone="accent">{current.topic}</Copy>
        <Copy tone="secondary">{next >= 0 ? tasks[next].title + ' · ' + tasks[next].minutes + ' min' : 'All scheduled activities complete.'}</Copy>
      </View>
      {sessionDay &&
        <Action primary icon="watch" onPress={() => navigation.navigate('PlanSession', { enrollmentId: entry.id })}>Continue Day {day} session</Action>}
      <Action primary={!sessionDay} icon="plan" onPress={() => open(null, journey.today)}>View calendar · Day {journey.today + 1}</Action>
      {index !== sessionFocus.day && <Action onPress={() => select(null)}>Return to current session</Action>}
    </Surface>
    <InterviewGoal today={today} />
    <View style={s.stack}>
      <View style={[s.wrap, { justifyContent: 'space-between' }]}>
        <Copy heading kind="title">{custom ? 'Project milestones' : 'Learning path'}</Copy>
        <Copy kind="small" tone="secondary">{progress.completed}/{progress.total} tasks · {progress.completedDays} {progress.completedDays === 1 ? 'day' : 'days'} done</Copy>
      </View>
      <ScrollView ref={path} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {journey.nodes.map(node => <Tap key={node.number} accessibilityState={{ selected: node.selected }}
          onPress={() => select({ key, index: node.number })}
          style={{ width: 138, alignSelf: 'stretch', alignItems: 'stretch', justifyContent: 'space-between', padding: 12, gap: 8,
            backgroundColor: node.selected ? c.raised : c.lowest, borderRadius: radius.md,
            borderColor: node.selected ? c.accent : c.edge, borderWidth: node.selected ? 2 : 1 }}>
          <Copy kind="label" tone={node.selected ? 'accent' : 'secondary'}>Day {node.number + 1}{node.today ? ' · Today' : ''}</Copy>
          <Copy kind="action">{node.topic}</Copy>
          <Copy kind="small" tone={node.complete ? 'success' : 'secondary'}>{node.completed}/{node.total} done</Copy>
        </Tap>)}
      </ScrollView>
      {index !== journey.today && <Action onPress={() => select({ key, index: journey.today })}>Back to today</Action>}
    </View>
    <View style={s.stack}>
      <Copy heading kind="title">Day {day} · {current.topic}</Copy>
      <Copy kind="small" tone="secondary">{completed} of {tasks.length} scheduled · {minutes} min · {status}</Copy>
      <Action icon="arrow" onPress={() => open(editable && next >= 0 ? next : null)}>{editable && next >= 0 ? 'Continue your plan' : 'Open plan'}</Action>
      {tasks.map((task, i) => <Surface key={i} featured={editable && next === i} style={[s.row, { padding: 12 }]}>
        <Tap style={[s.grow, { alignItems: 'stretch' }]} onPress={() => open(i)}>
          <Copy kind="label" tone={done(i) ? 'success' : 'accent'}>{i + 1}. {task.kind} · {task.minutes} min{done(i) ? ' · Complete' : next === i && editable ? ' · Active' : ''}</Copy>
          <Copy kind="action">{task.title}</Copy>
        </Tap>
        {editable && <Tap accessibilityLabel={(done(i) ? 'Reopen ' : 'Complete ') + task.title} disabled={action.busy}
          onPress={() => action.run(() => act({ type: 'plan-task', id: entry.id, day: index, task: i,
            taskId: taskIdentity(entry, index, i), completed: !done(i) }))}>
          <Icon name={done(i) ? 'done' : 'circle'} size={24} tint={done(i) ? c.success : c.accent} />
        </Tap>}
      </Surface>)}
      {editable && [...problems].map(([id, title]) => {
        const queued = state.revision?.items.some(item => item.id === id && item.status === 'queued');
        return <Surface key={id}>
          <Copy kind="mono" tone="secondary">Follow-up stage · Revision</Copy>
          <Copy kind="action">{title}</Copy>
          <Action icon="review" disabled={action.busy} onPress={() => queued ? destination(navigation, 'ReviewHome')
            : action.run(() => act({ type: 'revision-add', id, title }))}>{queued ? 'Open revision' : 'Add to revision'}</Action>
        </Surface>;
      })}
      {action.error && !picker && <Notice error>{action.error}</Notice>}
    </View>
  </>;
}

export function TodayScreen({ navigation }) {
  const { state, user, transfer, connectionError, reconnect } = useWorkspace();
  const connection = useAction();
  const c = useColors();
  const now = useWorkspaceClock();
  const [selection, setSelection] = useState(null);
  const scroll = useRef(null);
  const select = value => { setSelection(value); scroll.current?.scrollTo({ y: 0 }); };
  const stats = summarize(state, now);
  const week = activityWeek(stats);
  const journey = homeJourney(state, selection, now, { followSession: true });
  const { entry, plans, upcomingPaths = [] } = journey;
  const name = user?.profile?.displayName?.split(' ')[0] || user?.suggestion?.displayName?.split(' ')[0];
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: state.preferences.timezone }).format(now);
  const focus = () => navigation.navigate('DailyFocus');
  return <StitchTheme><Page main design title="Today" scrollRef={scroll} contentStyle={s.page} trailing={<>
    <HeaderTools navigation={navigation} />
    <Tap accessibilityLabel="Account and settings" style={{ backgroundColor: c.container, borderRadius: radius.full }}
      onPress={() => navigation.navigate('ProfileHome')}><Copy kind="title" tone="onContainer">{name?.[0]?.toUpperCase() || 'G'}</Copy></Tap>
  </>}>
    {!!connectionError && <RequestFailure busy={connection.busy} retry="Retry connection" result={{
      error: connection.error || connectionError.message, status: connectionError.status, refresh: () => connection.run(reconnect),
    }} />}
    <MobilePlanReminder navigation={navigation} />
    <View style={s.row} testID="today-greeting">
      <View style={s.grow}><Copy kind="label" tone="secondary">{date}</Copy>
        <Copy heading kind="display">{name ? 'Welcome, ' + name : 'Your daily workspace'}</Copy></View>
      <Action compact icon="bolt" onPress={focus}>Daily Focus</Action>
    </View>
    {transfer && <Row icon="copy" title="Bring your guest progress" description="Review what’s ready to copy" onPress={() => navigation.navigate('GuestTransfer')} />}
    {entry ? <PlanOverview {...{ journey, select, navigation }} today={stats.day} /> : <>
      <Surface featured>
        <View style={s.row}><Icon name="plan" /><Copy kind="label" tone="accent">No active plan pinned</Copy></View>
        <Copy heading kind="headline">Choose a learning path</Copy>
        <Copy tone="secondary">Pin a curated sprint or build your own schedule—or jump straight into Daily Focus.</Copy>
        <Action primary icon="arrow" onPress={() => destination(navigation, 'Plans')}>Explore plans</Action>
        <Action icon="bolt" onPress={focus}>Start Daily Focus instead</Action>
      </Surface>
      <Recommended navigation={navigation} />
      <InterviewGoal today={stats.day} />
    </>}
    {state.preferences.interview && <Preparation role={state.preferences.interview.role} navigation={navigation} />}
    <View style={s.stack}>
      <Copy heading kind="title">Continue learning</Copy>
      {upcomingPaths.map(path => <Row key={path.name} icon="map" title={path.name} description={'Starts ' + path.date + ' · ' + path.topic} onPress={() => navigation.navigate('PlanDetails', { enrollmentId: entry.id, day: path.day })} />)}
      {plans.filter(item => item !== entry).map(item => <Row key={item.id} icon="plan" title={item.plan.title}
        description={planProgress(item).completedDays + ' days complete'} onPress={() => navigation.navigate('PlanDetails', { enrollmentId: item.id })} />)}
      <Row icon="practice" title="Practice a problem" description={stats.solved + ' solved'} onPress={() => destination(navigation, 'PracticeHome')} />
      <Row icon="feed" title="Daily Tech Briefing" description="Updates for your stack and plans" onPress={() => navigation.navigate('Briefing')} />
      <Row icon="feed" title="Read the Tech Feed" description={stats.articles + ' articles read'} onPress={() => navigation.navigate('Feed')} />
      <Row icon="review" title={'Daily revision · ' + (stats.revisionDue + stats.due) + ' due'}
        description={state.events[readingKey(stats.day)] ? 'Daily read complete' : '2 min read · ' + dailyReading(state, stats.day).title}
        onPress={() => destination(navigation, 'ReviewHome')} />
    </View>
    <Surface>
      <Copy heading kind="title">This week · {week.filter(item => item.active).length} active days</Copy>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{week.map(({ day, active, today }, i) =>
        <View key={day} accessible accessibilityLabel={day + (active ? ', active' : '')} style={{ alignItems: 'center', flex: 1, gap: 4 }}>
          <Copy kind="caption" tone="secondary">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</Copy>
          <Copy kind="label" tone={active ? 'accentInk' : 'text'} style={{ padding: 6, borderRadius: 16, borderWidth: 1,
            borderColor: today ? c.accent : 'transparent', backgroundColor: active ? c.accent : c.raised }}>{Number(day.slice(-2))}</Copy>
        </View>)}</View>
      <Action icon="fire" onPress={() => navigation.navigate('Analytics')}>{stats.streak} day streak · {stats.minutes} min in 7 days · Activity</Action>
    </Surface>
  </Page></StitchTheme>;
}
