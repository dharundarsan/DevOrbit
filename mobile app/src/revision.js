import React, { useState } from 'react';
import { addDays, localDay } from '../../shared/model.js';
import { dailyReading, readingCardId, readingKey } from '../../shared/daily-reading.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { defaultRevisionDigest, revisionImportSummary, revisionOverview, revisionProblemId, revisionRetention, revisionSessionSize, revisionViews } from '../../shared/revision.js';
import { View } from 'react-native';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';
import { HeaderTools } from './learning';
import { mixedEntries, reviewCounts } from './review-session';
import { exportJSON, pickJSON } from './files';
import { disableRevisionPush, enableRevisionPush, useRevisionPushStatus } from './revision-push';
import { useWorkspace } from './state';
import { Actions, Body, Button, Empty, Field, Icon, Muted, Notice, DesignPage as Page, Row, Section, Segments, Sheet, useAction } from './ui';

function useRevisionDay(state) {
  return localDay(useWorkspaceClock(), state.preferences.timezone);
}

function QueueActions({ navigation, data }) {
  const { problems, flashcards, total, upcoming, round } = data;
  return <Surface featured>
    <View style={s.row}><Copy heading kind="title" style={s.grow}>Mixed review queue</Copy>
      {!!total && <Badge>~{problems.length * 3 + flashcards.length} min</Badge>}</View>
    <Copy heading kind="display">{total ? total + (total === 1 ? ' item' : ' items') + ' due today' : 'You’re caught up'}</Copy>
    <Copy tone="secondary">{problems.length} coding {problems.length === 1 ? 'problem' : 'problems'} · {flashcards.length} {flashcards.length === 1 ? 'flashcard' : 'flashcards'}</Copy>
    {total > 0 ? <Action primary icon="watch" onPress={() => {
      if (total > 1) navigation.navigate('MixedQueue');
      else navigation.navigate(problems.length ? 'SmartRevisionSession' : 'ReviewSession', { entries: round.entries });
    }}>{problems.length ? 'Start revision' : 'Start review'}</Action> : upcoming && <Copy kind="label" tone="accent">Next review · {upcoming}</Copy>}
  </Surface>;
}

function Suggestions({ items, all = false }) {
  const { act } = useWorkspace();
  const action = useAction();
  if (!items.length) return null;
  return <View style={s.stack}>
    <Copy heading kind="title">Suggested from recent practice</Copy>
    {items.slice(0, all ? 10 : 1).map(item => <Surface key={item.id}>
      <Copy kind="title">{item.title}</Copy>
      {!!item.topic && <Copy kind="small" tone="secondary">{item.topic}</Copy>}
      <Action icon="plus" disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-add', id: item.id }))}>Add to queue</Action>
    </Surface>)}
    {action.error && <Notice error>{action.error}</Notice>}
  </View>;
}

export function ReviewScreen({ navigation }) {
  const { state, user, refreshAccount } = useWorkspace();
  const day = useRevisionDay(state);
  const refresh = useAction();
  const [view, setView] = useState('Today');
  const data = dailyRevision(state, day);
  const lesson = dailyReading(state, day);
  const digest = state.revision?.digest ?? defaultRevisionDigest;
  const c = useColors();
  const activeDays = data.week.filter(date => data.active.has(date)).length;
  return <Page main title="Daily revision" contentStyle={[s.page, { gap: 16 }]} trailing={<HeaderTools navigation={navigation} />}
    refresh={user ? () => refresh.run(refreshAccount) : undefined} refreshing={refresh.busy}>
    <View style={s.row}>
      <Copy kind="label" tone="secondary" style={s.grow}>{new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}</Copy>
      <Action compact primary icon="plus" onPress={() => navigation.navigate('Flashcard')}>New flashcard</Action>
    </View>
    {refresh.error && <Notice error>{refresh.error}</Notice>}
    <View style={s.row}>{['Today', 'Problems', 'Flashcards'].map(label => <Tap key={label}
      accessibilityState={{ selected: view === label }} onPress={() => setView(label)}
      style={{ flex: 1, borderBottomWidth: 2, borderColor: label === view ? c.accent : c.edge }}>
      <Copy kind="label" tone={label === view ? 'accent' : 'secondary'}>{label}</Copy>
    </Tap>)}</View>
    {view === 'Today' ? <>
      <QueueActions navigation={navigation} data={data} />
      <Row icon="book" title={'Daily read · 2 min · ' + lesson.topic}
        description={(state.events[readingKey(day)] ? 'Completed · ' : '') + lesson.title} onPress={() => navigation.navigate('DailyRead')} />
      <Row icon="chart" title="Revision activity" description={activeDays + ' of 7 days active · ' + (user && digest.enabled ? 'Reminder ' + digest.time : data.reviewed + ' reviewed today')}
        onPress={() => navigation.navigate('RevisionActivity')} />
      <Suggestions items={data.suggested} />
      {data.note && <Row title={data.note.title} icon="pen" description="From your Knowledge Vault" onPress={() => navigation.navigate('Note', { id: data.note.id })} />}
    </> : view === 'Problems' ? <SmartRevision navigation={navigation} /> : <Surface>
      <Copy heading kind="headline">Due for review ({data.flashcards.length})</Copy>
      {data.flashcards.length ? <>
        <Copy kind="label" tone="accent">{data.flashcards[0].topic || 'General'}</Copy>
        <Copy kind="title">{data.flashcards[0].front}</Copy>
        <Action primary onPress={() => navigation.navigate('ReviewSession')}>Start review</Action>
        <Action icon="pen" onPress={() => navigation.navigate('Flashcard', { id: data.flashcards[0].id })}>Edit card</Action>
      </> : <Copy tone="secondary">No flashcards due today.</Copy>}
    </Surface>}
    <View style={s.stack}>
      <Row icon="review" title="Flashcards" description="Browse your library by topic" onPress={() => navigation.navigate('Flashcards')} />
      <Row icon="history" title="Review history" description="Ratings and next due dates" onPress={() => navigation.navigate('ReviewHistory')} />
      <Row icon="pen" title="Knowledge Vault" description="Private notes and examples" onPress={() => navigation.navigate('Vault')} />
    </View>
  </Page>;
}

export function MixedQueue({ navigation }) {
  const { state } = useWorkspace();
  const data = dailyRevision(state, useRevisionDay(state));
  const [all, setAll] = useState(false);
  const [limit, setLimit] = useState(20);
  const entries = mixedEntries(data, all);
  const titles = new Map([...data.problems.map(item => ['problem:' + item.id, item.title]), ...data.flashcards.map(item => ['card:' + item.id, item.front])]);
  const short = data.round.entries.length;
  return <Page navigation={navigation} title="Mixed review queue" contentStyle={s.page}
    dock={data.total > 0 && <Action primary icon="watch" onPress={() => navigation.replace('ReviewSession', { entries })}>
      Start with {entries.length} of {data.total} due
    </Action>}>
    <Surface>
      <Copy heading kind="display">{data.total} due today</Copy>
      <Copy>{reviewCounts(data.problems.length, data.flashcards.length)}</Copy>
      {short < data.total && <>
        <Copy kind="title">Session scope</Copy>
        <Action primary={!all} onPress={() => setAll(false)}>Short round · {short} items · ~{data.round.minutes} min</Action>
        <Action primary={all} onPress={() => setAll(true)}>All {data.total} due · ~{data.problems.length * 3 + data.flashcards.length} min</Action>
        {!all && <Copy kind="small" tone="secondary">{data.total - short} remaining in your queue for later.</Copy>}
      </>}
    </Surface>
    <Copy heading kind="title">Session order · {entries.length} selected</Copy>
    {entries.slice(0, limit).map((item, i) => <Surface key={item.type + item.id}>
      <Copy kind="label" tone="accent">{i + 1} · {item.type === 'card' ? 'Flashcard · ~1 min' : 'Coding problem · ~3 min'}</Copy>
      <Copy kind="title">{titles.get(item.type + ':' + item.id)}</Copy>
    </Surface>)}
    {entries.length > limit && <Action onPress={() => setLimit(limit + 20)}>Show more</Action>}
  </Page>;
}

export function RevisionActivity({ navigation }) {
  const { state, user } = useWorkspace();
  const day = useRevisionDay(state);
  const [reminder, setReminder] = useState(false);
  const { week, active, reviewed, suggested } = dailyRevision(state, day);
  const digest = state.revision?.digest ?? defaultRevisionDigest;
  const recent = [...state.cards.flatMap(card => card.history), ...revisionOverview(state, day).history]
    .filter(item => localDay(new Date(item.at), state.preferences.timezone) >= week[0]);
  const good = recent.filter(item => ['Good', 'Easy'].includes(item.rating)).length;
  return <Page navigation={navigation} title="Revision activity" contentStyle={s.page}>
    <Surface>
      <Copy kind="label" tone="accent">LAST 7 DAYS</Copy>
      <Copy heading kind="headline">{week.filter(date => active.has(date)).length} of 7 active days</Copy>
      <Copy>{reviewed} reviewed today · {recent.length ? Math.round(100 * good / recent.length) + '% Good or Easy' : 'No ratings yet'}</Copy>
      <View style={s.row}>{week.map(date => <View key={date} accessible accessibilityLabel={date + (active.has(date) ? ', active' : ', inactive')}
        style={[s.grow, { alignItems: 'center' }]}>
        <Icon name={active.has(date) ? 'done' : 'circle'} size={20} />
        <Copy kind="small">{'SMTWTFS'[new Date(date).getUTCDay()]}</Copy>
      </View>)}</View>
    </Surface>
    <Row icon="bell" title="Daily reminder" description={!user ? 'Sign in to manage reminders' : digest.enabled ? digest.time + ' · ' + state.preferences.timezone : 'Off'}
      onPress={() => user ? setReminder(true) : navigation.navigate('SignIn')} />
    <Row icon="history" title="Review history" onPress={() => navigation.navigate('ReviewHistory')} />
    <Suggestions items={suggested} all />
    {reminder && <DigestSheet onClose={() => setReminder(false)} />}
  </Page>;
}

export function DailyRead({ navigation }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const day = useRevisionDay(state);
  const lesson = dailyReading(state, day);
  const saved = state.events[readingKey(day)];
  const card = state.cards.find(item => item.id === readingCardId(lesson));
  const save = values => action.run(() => act({ ...values, day, lessonId: lesson.id }));
  return <Page navigation={navigation} title="Daily read" contentStyle={s.page}
    dock={saved && dailyRevision(state, day).total > 0 && <Action primary onPress={() => navigation.replace('MixedQueue')}>Continue to Mixed Queue</Action>}>
    <View style={s.stack}>
      <Copy kind="label" tone="accent">{lesson.topic} · 2 min</Copy>
      <Copy heading kind="headline">{lesson.title}</Copy>
      <Body>{lesson.concept}</Body>
    </View>
    <Surface><Copy kind="label" tone="accent">In practice</Copy><Body>{lesson.example}</Body></Surface>
    <Surface>
      <Copy kind="title">Quick check</Copy>
      <Body accessibilityRole="header" style={{ fontSize: 17, lineHeight: 24, fontWeight: '600' }}>{lesson.question}</Body>
      {saved ? <>
        <Notice icon={saved.choice === lesson.answer ? 'done' : 'alert'}>{saved.choice === lesson.answer ? 'Correct' : 'Not quite. You picked ' + lesson.choices[saved.choice] + '.'}</Notice>
        <Body>{lesson.choices[lesson.answer]}</Body><Body>{lesson.why}</Body>
        {card ? <Muted>Saved to flashcards · Due {card.due}</Muted>
          : <Button variant="secondary" disabled={action.busy} onPress={() => save({ type: 'revision-bookmark' })}>Add to tomorrow’s review</Button>}
        <Muted>Tomorrow’s read · {dailyReading(state, addDays(day, 1)).title}</Muted>
      </> : lesson.choices.map((choice, index) => <Button key={choice} variant="secondary" disabled={action.busy}
        onPress={() => save({ type: 'revision-read', choice: index })}>{choice}</Button>)}
      {action.error && <Notice error>{action.error}</Notice>}
    </Surface>
  </Page>;
}

export function SmartRevision({ navigation }) {
  const { state, act, user } = useWorkspace();
  const today = useRevisionDay(state);
  const { suggested, queue, due, history } = revisionOverview(state, today);
  const daily = due.slice(0, revisionSessionSize);
  const [view, setView] = useState(suggested.length ? 'Suggested' : 'My queue');
  const [limit, setLimit] = useState(20);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [reminder, setReminder] = useState(false);
  const [status, setStatus] = useState('');
  const action = useAction();
  const entries = view === 'Suggested' ? suggested : queue;

  const start = ids => navigation.navigate('SmartRevisionSession', { ids });
  const importActivity = () => action.run(async () => {
    const file = await pickJSON();
    if (!file) return;
    const { revision } = await act({ type: 'revision-import', submissions: file.data });
    setView('Suggested');
    setStatus(revisionImportSummary(revision));
  });

  return <>
    <Surface>
      <View style={s.row}>{[['Due', due.length], ['Reviewed', history.filter(row => localDay(new Date(row.at), state.preferences.timezone) === today).length], ['Suggested', suggested.length]].map(([label, count]) =>
        <View key={label} style={s.grow}><Copy kind="small" tone="secondary">{label}</Copy><Copy kind="headline">{count}</Copy></View>)}</View>
      {daily.length > 0 && <Action primary icon="watch" onPress={() => start(daily.map(item => item.id))}>Start revision</Action>}
    </Surface>
    <Actions>
      <Button variant="secondary" icon="plus" onPress={() => setAdding(true)}>Add problem</Button>
      <Button variant="secondary" busy={action.busy} onPress={importActivity}>Import activity</Button>
      <Button variant="quiet" onPress={() => action.run(() => exportJSON('revision-activity-example.json', [{ slug: 'two-sum', title: 'Two Sum', at: `${today}T12:00:00Z`, accepted: true }]))}>Download import example</Button>
    </Actions>
    {action.error && <Notice error>{action.error}</Notice>}
    {status && <Notice>{status}</Notice>}
    <Segments label="Problem revision views" items={revisionViews} value={view} onChange={value => { setView(value); setLimit(20); }} />
    {view === 'Reviewed' ? <>
      {history.length > 0 && <Section title="Recall by topic"><Muted>Share of reviews you rated Good or Easy.</Muted>
        {revisionRetention(history).map(topic => <Row key={topic.name} title={`${topic.name} · ${topic.percent}%`} description={`${topic.confident} of ${topic.total} reviews`} />)}
      </Section>}
      <Section title="Problem review history">{history.length ? history.slice(0, limit).map(row => <Row key={`${row.problemId}-${row.id}`} icon="history" title={row.title} description={`${row.mode} · ${row.rating} · Next due ${row.due}`} />)
        : <Empty icon="history" title="No problem reviews yet" />}
      </Section>
    </> : entries.length ? entries.slice(0, limit).map(item => <Surface key={item.id}>
      <Row title={item.title} description={[item.topic, item.activity && `${item.activity.attempts} observed ${item.activity.attempts === 1 ? 'attempt' : 'attempts'} · ${item.activity.accepted ? 'Accepted' : 'No acceptance observed'}`, item.due && (item.due <= today ? 'Ready to review' : `Due ${item.due}`)].filter(Boolean).join(' · ') || 'Practice logged in DevOrbit'} />
      <Action onPress={() => navigation.navigate('Problem', { id: item.id })}>Details</Action>
      <Actions>{view === 'Suggested' ? <Button variant="secondary" disabled={action.busy} onPress={() => action.run(async () => {
        await act({ type: 'revision-add', id: item.id });
        setStatus(`${item.title} added to your queue.`);
      })}>Add to queue</Button> : <>
        {item.due <= today && <Button onPress={() => start([item.id])}>Review</Button>}
        <Button variant="secondary" onPress={() => setEditing(item)}>Notes</Button>
      </>}
        <Button variant="quiet" disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-dismiss', id: item.id }))}>{view === 'Suggested' ? 'Dismiss' : 'Remove from queue'}</Button>
      </Actions>
    </Surface>) : <Empty icon="review" title={view === 'Suggested' ? 'No suggestions yet' : 'Your queue is empty'} description={view === 'Suggested' ? 'Log practice, sync a LeetCode profile, or import a submission file.' : 'Add a problem or choose a suggestion to schedule your first review.'} />}
    {(view === 'Reviewed' ? history : entries).length > limit && <Button variant="quiet" onPress={() => setLimit(limit + 20)}>Show more</Button>}
    {user && <Row title="Daily reminder" icon="bell" description="Set the digest time and manage mobile push" onPress={() => setReminder(true)} />}
    {adding && <ProblemForm onClose={() => setAdding(false)} onSave={() => { setView('My queue'); setAdding(false); }} />}
    {editing && <ProblemForm item={editing} onClose={() => setEditing(null)} onSave={() => setEditing(null)} />}
    {reminder && <DigestSheet onClose={() => setReminder(false)} />}
  </>;
}

function ProblemForm({ item, onClose, onSave }) {
  const { act } = useWorkspace();
  const [problem, setProblem] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [question, setQuestion] = useState(item?.question ?? '');
  const [answer, setAnswer] = useState(item?.answer ?? '');
  const action = useAction();
  const save = () => action.run(async () => {
    if (item) await act({ type: 'revision-note', id: item.id, notes, question, answer });
    else {
      const id = revisionProblemId(problem);
      if (!id) throw new Error('Enter a LeetCode problem link or a problem slug such as two-sum.');
      await act({ type: 'revision-add', id, title: title.trim() || undefined });
    }
    onSave();
  });
  return <Sheet title={item ? 'Notes for ' + item.title : 'Add a problem'} onClose={() => { if (!action.busy) onClose(); }}
    dock={<Button busy={action.busy} onPress={save}>{item ? 'Save notes' : 'Add to queue'}</Button>}>
    {item ? <>
      <Field label="Intuition, complexity and mistakes" value={notes} onChangeText={setNotes} maxLength={4000} multiline />
      <Field label="Personal flashcard question (optional)" value={question} onChangeText={setQuestion} maxLength={300} />
      <Field label="Personal flashcard answer (optional)" value={answer} onChangeText={setAnswer} maxLength={4000} multiline />
    </> : <>
      <Field label="LeetCode link or problem slug" value={problem} onChangeText={setProblem} autoCapitalize="none" maxLength={200} placeholder="two-sum" />
      <Field label="Title (optional)" value={title} onChangeText={setTitle} maxLength={240} />
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Sheet>;
}

export function DigestSheet({ onClose }) {
  const { state, act, api, accountId, config } = useWorkspace();
  const digest = state.revision?.digest ?? defaultRevisionDigest;
  const [enabled, setEnabled] = useState(digest.enabled ? 'On' : 'Off');
  const [time, setTime] = useState(digest.time);
  const [status, setStatus] = useState('');
  const [pushEnabled, setPushEnabled] = useRevisionPushStatus(accountId);
  const action = useAction();
  return <Sheet title="Daily reminder" onClose={() => { if (!action.busy) onClose(); }}>
    <Muted>Combine due reviews and new suggestions in one daily digest.</Muted>
    <Segments label="Daily digest" items={['On', 'Off']} value={enabled} onChange={setEnabled} />
    <Field label={`Time in ${state.preferences.timezone} (HH:MM)`} value={time} onChangeText={setTime} maxLength={5} />
    <Button busy={action.busy} onPress={() => action.run(async () => {
      await act({ type: 'revision-digest', enabled: enabled === 'On', time: time.trim() });
      setStatus('Daily reminder preferences saved.');
    })}>Save reminder</Button>
    {config.revisionPush ? <Button variant="secondary" disabled={action.busy} onPress={() => action.run(async () => {
      if (pushEnabled) await disableRevisionPush(api, accountId);
      else await enableRevisionPush(api, accountId);
      setPushEnabled(!pushEnabled);
      setStatus(pushEnabled ? 'Push disabled on this device.' : 'Push enabled on this device.');
    })}>{pushEnabled ? 'Disable push on this device' : 'Enable push on this device'}</Button> : <Muted>Mobile push delivery is unavailable on this server.</Muted>}
    {status && <Notice>{status}</Notice>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Sheet>;
}
