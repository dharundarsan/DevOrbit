import React, { useEffect, useRef, useState } from 'react';
import { addDays, localDay } from '../../shared/model.js';
import { dailyReading, readingCardId, readingKey } from '../../shared/daily-reading.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { defaultRevisionDigest, revisionImportSummary, revisionModes, revisionOverview, revisionProblem, revisionProblemId, revisionPrompt, revisionRatings, revisionRetention, revisionSessionSize, revisionViews } from '../../shared/revision.js';
import { openLink } from './api';
import { exportJSON, pickJSON } from './files';
import { disableRevisionPush, enableRevisionPush, useRevisionPushStatus } from './revision-push';
import { useWorkspace } from './state';
import { Actions, Body, Button, Card, Empty, Field, Hero, Label, Metrics, Muted, Notice, Page, Pill, Row, Section, Segments, Sheet, Title, useAction } from './ui';

const localToday = state => localDay(new Date(), state.preferences.timezone);

export function DailyRead({ navigation }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    const unsubscribe = navigation.addListener('focus', () => setNow(new Date()));
    return () => { clearInterval(timer); unsubscribe(); };
  }, [navigation]);
  const day = localDay(now, state.preferences.timezone);
  const { problems, round, total, active, week, suggested, note, upcoming, reviewed } = dailyRevision(state, day);
  const lesson = dailyReading(state, day);
  const saved = state.events[readingKey(day)];
  const card = state.cards.find(item => item.id === readingCardId(lesson));
  const save = values => action.run(() => act({ ...values, day, lessonId: lesson.id }));
  const start = () => {
    const ids = round.entries.filter(item => item.type === 'problem').map(item => item.id);
    const cardIds = round.entries.filter(item => item.type === 'card').map(item => item.id);
    if (ids.length) navigation.navigate('SmartRevisionSession', { ids, cardIds });
    else navigation.navigate('ReviewSession', { ids: cardIds });
  };
  return <>
    {total > 0 && <Card>
      <Body>{total} due · {round.entries.length} in this round · About {round.minutes} min</Body>
      <Button icon="arrow" onPress={start}>{problems.length ? 'Start revision' : 'Start review'}</Button>
    </Card>}
    <Card emphasized>
      <Title compact label={'Daily read · ' + lesson.topic + ' · 2 min'}>{lesson.title}</Title>
      <Body>{lesson.concept}</Body>
      <Label>In practice</Label><Body>{lesson.example}</Body>
      <Label>Quick check</Label>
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
    </Card>
    <Muted>{week.filter(date => active.has(date)).length} of 7 days active · {reviewed} reviewed today{!total && upcoming ? ' · Next review ' + upcoming : ''}</Muted>
    {note && <Row title={note.title} icon="pen" description="From your Knowledge Vault" onPress={() => navigation.navigate('Note', { id: note.id })} />}
    {suggested.length > 0 && <Card><Muted>From your practice</Muted><Body>{suggested[0].title}</Body>
      <Button variant="secondary" disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-add', id: suggested[0].id }))}>Add to queue</Button>
    </Card>}
  </>;
}

export function SmartRevision({ navigation }) {
  const { state, act, user } = useWorkspace();
  const today = localToday(state);
  const { suggested, queue, due, history } = revisionOverview(state, today);
  const daily = due.slice(0, revisionSessionSize);
  const [view, setView] = useState(revisionViews[0]);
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
    <Hero title="Problem reviews" description={daily.length ? `${daily.length} ${daily.length === 1 ? 'problem' : 'problems'} · About ${daily.length * 3} min` : 'No problems are due right now.'} icon="review">
      <Metrics items={[[due.length, 'Due today'], [history.filter(row => localDay(new Date(row.at), state.preferences.timezone) === today).length, 'Reviewed today'], [suggested.length, 'Suggestions']]} />
      {daily.length > 0 && <Button icon="arrow" onPress={() => start(daily.map(item => item.id))}>Start revision</Button>}
    </Hero>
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
    </> : entries.length ? entries.slice(0, limit).map(item => <Card key={item.id}>
      <Row title={item.title} description={[item.topic, item.activity && `${item.activity.attempts} observed ${item.activity.attempts === 1 ? 'attempt' : 'attempts'} · ${item.activity.accepted ? 'Accepted' : 'No acceptance observed'}`, item.due && (item.due <= today ? 'Ready to review' : `Due ${item.due}`)].filter(Boolean).join(' · ') || 'Practice logged in DevOrbit'} />
      <Actions>{view === 'Suggested' ? <Button variant="secondary" disabled={action.busy} onPress={() => action.run(async () => {
        await act({ type: 'revision-add', id: item.id });
        setStatus(`${item.title} added to your queue.`);
      })}>Add to queue</Button> : <>
        {item.due <= today && <Button onPress={() => start([item.id])}>Review</Button>}
        <Button variant="secondary" onPress={() => setEditing(item)}>Notes</Button>
      </>}
        <Button variant="quiet" disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-dismiss', id: item.id }))}>{view === 'Suggested' ? 'Dismiss' : 'Remove from queue'}</Button>
      </Actions>
    </Card>) : <Empty icon="review" title={view === 'Suggested' ? 'No suggestions yet' : 'Your queue is empty'} description={view === 'Suggested' ? 'Log practice, sync a LeetCode profile, or import a submission file.' : 'Add a problem or choose a suggestion to schedule your first review.'} />}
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

function DigestSheet({ onClose }) {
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

export function SmartRevisionSessionScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const cardIds = route.params?.cardIds ?? [];
  const today = localToday(state);
  const [ids] = useState(() => route.params?.ids ?? revisionOverview(state, today).due.slice(0, revisionSessionSize).map(item => item.id));
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [mode, setMode] = useState(revisionModes[0]);
  const [revealed, setRevealed] = useState(false);
  const [savedDue, setSavedDue] = useState('');
  const request = useRef(null);
  const action = useAction();
  const item = state.revision?.items.find(row => row.id === ids[index]);
  const ready = item?.status === 'queued' && item.due <= today;
  const prompt = item && revisionPrompt(item, mode);
  const provider = item && revisionProblem(item.id);
  const next = () => { setIndex(index + 1); setMode(revisionModes[0]); setRevealed(false); setSavedDue(''); action.setError(''); request.current = null; };
  const close = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('ReviewHome');
  const rate = rating => action.run(async () => {
    request.current ??= { type: 'revision-rate', id: item.id, mode, rating, requestId: globalThis.crypto.randomUUID() };
    const result = await act(request.current);
    setSavedDue(result.state.revision.items.find(row => row.id === item.id).due);
    setReviewed(count => count + 1);
    request.current = null;
  });

  return <Page navigation={navigation} title="Smart Revision">
    {index >= ids.length ? <><Hero title={ids.length ? `${reviewed} ${reviewed === 1 ? 'problem' : 'problems'} reviewed` : 'You’re caught up'} icon="done" /><Button onPress={close}>Back to revision</Button></>
      : savedDue ? <><Hero title="Review saved" description={`Next due ${savedDue}`} icon="done" />
        {index + 1 === ids.length && cardIds.length ? <Button icon="arrow" onPress={() => navigation.replace('ReviewSession', { ids: cardIds })}>Next flashcard</Button>
          : <Button icon="arrow" onPress={next}>{index + 1 === ids.length ? 'Finish revision' : 'Next problem'}</Button>}</>
      : ready ? <>
        <Title label={`Problem ${index + 1} of ${ids.length}`}>{item.title}</Title>
        {item.topic && <Actions><Pill>{item.topic}</Pill></Actions>}
        <Segments label="Revision modes" items={revisionModes} value={mode} onChange={value => { if (!action.busy && !request.current) { setMode(value); setRevealed(false); } }} />
        <Card><Body>{prompt.question}</Body></Card>
        {mode === 'Re-solve' ? <Button icon="external" onPress={() => action.run(() => openLink(provider.url))}>Open on {provider.provider}</Button>
          : <><Button variant="secondary" disabled={action.busy} onPress={() => setRevealed(!revealed)}>{revealed ? 'Hide explanation' : 'Reveal explanation'}</Button>
            {revealed && <Card><Body>{prompt.answer}</Body></Card>}
          </>}
        {(revealed || mode === 'Re-solve') && <Section title="How well did you recall it?"><Actions>{revisionRatings.map(rating => <Button key={rating} variant="secondary" onPress={() => rate(rating)} disabled={action.busy || Boolean(request.current && request.current.rating !== rating)}>{rating}</Button>)}</Actions></Section>}
        {action.error && <Notice error>{action.error}</Notice>}
      </> : <><Empty title="This problem is no longer due" /><Button onPress={next}>Continue</Button></>}
  </Page>;
}
