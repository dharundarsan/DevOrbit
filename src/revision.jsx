import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, FileUp, Plus, RotateCcw } from 'lucide-react';
import { localDay } from '../shared/model.js';
import { defaultRevisionDigest, revisionImportSummary, revisionModes, revisionOverview, revisionProblem, revisionProblemId, revisionPrompt, revisionRatings, revisionRetention, revisionSessionSize, revisionViews } from '../shared/revision.js';
import { Badge, Button, Empty, ErrorBox, External, Field, Panel, SectionTitle, Tabs, dateText, downloadJSON, readJSON, useApp, useSubmit } from './ui.jsx';

const fields = event => Object.fromEntries(new FormData(event.currentTarget));

export function SmartRevision() {
  const { state, act, user, pending, simple } = useApp();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(revisionViews[0]);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('');
  const today = localDay(new Date(), state.preferences.timezone);
  const { suggested, queue, due, history, daily } = useMemo(() => {
    const overview = revisionOverview(state, today);
    return { ...overview, daily: overview.due.slice(0, revisionSessionSize).map(item => item.id) };
  }, [state, today]);
  const file = useRef(null);
  const selected = state.revision?.items.find(item => item.id === editing);
  const retention = revisionRetention(history);

  useEffect(() => {
    if (params.get('session') !== 'due') return;
    const problem = params.get('problem');
    const selected = problem ? due.filter(item => item.id === problem).map(item => item.id) : daily;
    if (selected.length) setSession(selected);
    else setView('My queue');
    setParams(previous => { const next = new URLSearchParams(previous); next.delete('session'); return next; }, { replace: true });
  }, [params, daily, setParams]);

  const add = useSubmit(async event => {
    const { problem, title } = fields(event);
    const id = revisionProblemId(problem);
    if (!id) throw new Error('Enter a LeetCode problem link or a problem slug such as two-sum.');
    await act({ type: 'revision-add', id, title: title.trim() || undefined }, { message: 'Problem added to your revision queue.' });
    setShowAdd(false);
    setView('My queue');
  });
  const importActivity = useSubmit(async event => {
    const input = event.currentTarget;
    if (!input.files.length) return;
    try {
      const { revision } = await act({ type: 'revision-import', submissions: await readJSON(input.files[0]) });
      setView('Suggested');
      setStatus(revisionImportSummary(revision));
    } finally { input.value = ''; }
  });
  const note = useSubmit(async event => {
    await act({ type: 'revision-note', id: selected.id, ...fields(event) }, { message: 'Revision notes saved.' });
    setEditing('');
  });

  if (session) return <ProblemSession ids={session} items={queue} today={today} onClose={() => setSession(null)} />;

  const row = item => <div className="list-row revision-row" key={item.id}>
    <div><strong>{item.title}</strong><small>{[
      item.topic,
      item.activity && `${item.activity.attempts} observed ${item.activity.attempts === 1 ? 'attempt' : 'attempts'} · ${item.activity.accepted ? 'Accepted' : 'No acceptance observed'}`,
      item.due && (item.due <= today ? 'Ready to review' : `Due ${dateText(item.due)}`),
    ].filter(Boolean).join(' · ') || 'Practice logged in DevOrbit'}</small></div>
    <div className="row">
      {item.status === 'suggested' ? <Button disabled={pending} onClick={() => simple({ type: 'revision-add', id: item.id }, { message: 'Added to your revision queue.' })}>Add to queue</Button>
        : item.due <= today && <Button kind="primary" onClick={() => setSession([item.id])}>Review</Button>}
      {item.status === 'queued' && <Button onClick={() => { note.setError(''); setEditing(item.id); }}>Notes</Button>}
      <Button kind="text" disabled={pending} onClick={() => simple({ type: 'revision-dismiss', id: item.id })}>{item.status === 'suggested' ? 'Dismiss' : 'Remove from queue'}</Button>
    </div>
  </div>;

  return <div className="stack">
    <Panel className="revision-today">
      <SectionTitle>Today’s smart revision</SectionTitle>
      <dl className="revision-stats"><div><dt>Due today</dt><dd>{due.length}</dd></div><div><dt>Reviewed today</dt><dd>{history.filter(item => localDay(new Date(item.at), state.preferences.timezone) === today).length}</dd></div><div><dt>New suggestions</dt><dd>{suggested.length}</dd></div></dl>
      <div className="row">
        {daily.length > 0 && <Button kind="primary" onClick={() => setSession(daily)}>Start revision <ArrowRight size={16} /></Button>}
        {daily.length > 0 && <span className="muted">{daily.length} {daily.length === 1 ? 'problem' : 'problems'} · About {daily.length * 3} min</span>}
        {daily.length === 0 && <p className="muted">{suggested.length ? 'Add a suggestion to start reviewing.' : 'You’re caught up on problem reviews.'}</p>}
      </div>
    </Panel>
    <div className="row">
      <Button onClick={() => { add.setError(''); setShowAdd(!showAdd); }} aria-expanded={showAdd}><Plus size={16} /> Add problem</Button>
      <Button onClick={() => file.current.click()} disabled={importActivity.pending}><FileUp size={16} /> Import activity</Button>
      <input type="file" ref={file} onChange={importActivity.submit} accept=".json,application/json" hidden />
      <Button kind="text" onClick={() => downloadJSON('revision-activity-example.json', [{ slug: 'two-sum', title: 'Two Sum', at: `${today}T12:00:00Z`, accepted: true }])}>Download import example</Button>
    </div>
    <ErrorBox error={importActivity.error} />
    {status && <small role="status" className="muted">{status}</small>}
    {showAdd && <Panel><SectionTitle>Add a problem</SectionTitle><form className="form-stack" onSubmit={add.submit}>
      <Field label="LeetCode link or problem slug"><input name="problem" required maxLength={200} placeholder="two-sum" /></Field>
      <Field label="Title (optional)"><input name="title" maxLength={240} /></Field>
      <ErrorBox error={add.error} /><div className="row"><Button kind="primary" disabled={add.pending}>Add to queue</Button><Button type="button" onClick={() => setShowAdd(false)}>Cancel</Button></div>
    </form></Panel>}
    {selected && <Panel><SectionTitle>Notes for {selected.title}</SectionTitle><form className="form-stack" key={selected.id} onSubmit={note.submit}>
      <Field label="Intuition, complexity and mistakes"><textarea name="notes" defaultValue={selected.notes} maxLength={4000} /></Field>
      <Field label="Personal flashcard question (optional)"><input name="question" defaultValue={selected.question} maxLength={300} /></Field>
      <Field label="Personal flashcard answer (optional)"><textarea name="answer" defaultValue={selected.answer} maxLength={4000} /></Field>
      <ErrorBox error={note.error} /><div className="row"><Button kind="primary" disabled={note.pending}>Save notes</Button><Button type="button" onClick={() => setEditing('')}>Cancel</Button></div>
    </form></Panel>}
    <Tabs items={revisionViews} value={view} onChange={value => { setView(value); setLimit(20); }} />
    {view === 'Suggested' && <Panel>{suggested.length ? suggested.slice(0, limit).map(row) : <Empty title="No suggestions yet" detail="Log a practice attempt, sync a linked LeetCode profile, or import a submission file." />}</Panel>}
    {view === 'My queue' && <Panel>{queue.length ? queue.slice(0, limit).map(row) : <Empty title="Your queue is empty" detail="Add a problem or pick a suggestion to schedule your first review." />}</Panel>}
    {view === 'Reviewed' && <>
      {retention.length > 0 && <Panel><SectionTitle>Recall by topic</SectionTitle><p className="muted">Share of reviews you rated Good or Easy.</p>{retention.map(topic => <div className="list-row" key={topic.name}><div><strong>{topic.name}</strong><small>{topic.confident} of {topic.total} reviews</small></div><Badge>{topic.percent}%</Badge></div>)}</Panel>}
      <Panel><SectionTitle>Problem review history</SectionTitle>{history.length ? history.slice(0, limit).map(item => <div className="list-row" key={`${item.problemId}-${item.id}`}><div><strong>{item.title}</strong><small>{item.mode} · {item.rating} · Next due {dateText(item.due)}</small></div><time dateTime={item.at}>{dateText(item.at)}</time></div>) : <Empty title="No problem reviews yet" />}</Panel>
    </>}
    {(view === 'Reviewed' ? history : view === 'Suggested' ? suggested : queue).length > limit && <Button kind="text" onClick={() => setLimit(limit + 20)}>Show more</Button>}
    {user && <DigestSettings key={user.id} />}
  </div>;
}

function DigestSettings() {
  const { state, act, config } = useApp();
  const digest = state.revision?.digest ?? defaultRevisionDigest;
  const save = useSubmit(async event => {
    const { enabled, time } = fields(event);
    await act({ type: 'revision-digest', enabled: Boolean(enabled), time }, { message: 'Daily reminder preferences saved.' });
  });
  return <Panel><details><summary>Daily reminder</summary><form className="form-stack import-box" onSubmit={save.submit}>
    <label className="row"><input type="checkbox" name="enabled" defaultChecked={digest.enabled} /> Combine due reviews and new suggestions in one daily digest</label>
    <Field label={`Reminder time (${state.preferences.timezone})`}><input type="time" name="time" defaultValue={digest.time} required /></Field>
    <small className="muted">{config.revisionPush ? 'Enable mobile push on the devices where you want reminders.' : 'Mobile push delivery is unavailable on this server.'}</small>
    <ErrorBox error={save.error} /><Button disabled={save.pending}>Save reminder</Button>
  </form></details></Panel>;
}

function ProblemSession({ ids, items, today, onClose }) {
  const { act } = useApp();
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [mode, setMode] = useState(revisionModes[0]);
  const [revealed, setRevealed] = useState(false);
  const [savedDue, setSavedDue] = useState('');
  const request = useRef(null);
  const item = items.find(row => row.id === ids[index]);
  const rate = useSubmit(async event => {
    const rating = event.currentTarget.value;
    request.current ??= { type: 'revision-rate', id: item.id, mode, rating, requestId: globalThis.crypto.randomUUID() };
    const result = await act(request.current);
    setSavedDue(result.state.revision.items.find(row => row.id === item.id).due);
    setReviewed(count => count + 1);
    request.current = null;
  });
  const next = () => { setIndex(index + 1); setMode(revisionModes[0]); setRevealed(false); setSavedDue(''); rate.setError(''); request.current = null; };
  const ready = item && item.due <= today;
  const prompt = item && revisionPrompt(item, mode);
  const provider = item && revisionProblem(item.id);

  return <Panel className="flashcard revision-session">
    <div className="between"><Badge tone="violet">{index < ids.length ? `Problem ${index + 1} of ${ids.length}` : 'Session complete'}</Badge><Button kind="text" disabled={rate.pending} onClick={onClose}>Back to revision</Button></div>
    {index === ids.length ? <Empty icon={RotateCcw} title={`${reviewed} ${reviewed === 1 ? 'problem' : 'problems'} reviewed`} />
      : savedDue ? <><h2>Review saved</h2><p role="status">Next due {dateText(savedDue)}</p><Button kind="primary" onClick={next}>{index + 1 === ids.length ? 'Finish revision' : 'Next problem'} <ArrowRight size={16} /></Button></>
      : ready ? <><h2>{item.title}</h2>{item.topic && <Badge>{item.topic}</Badge>}
        <Tabs items={revisionModes} value={mode} onChange={value => { if (!rate.pending && !request.current) { setMode(value); setRevealed(false); } }} />
        <p>{prompt.question}</p>
        {mode === 'Re-solve' ? <External url={provider.url} kind="primary">Open on {provider.provider}</External> : <>
          <Button onClick={() => setRevealed(!revealed)} disabled={rate.pending} aria-expanded={revealed}>{revealed ? 'Hide explanation' : 'Reveal explanation'}</Button>
          {revealed && <p className="prewrap answer">{prompt.answer}</p>}
        </>}
        {(revealed || mode === 'Re-solve') && <div className="stack"><strong>How well did you recall it?</strong><div className="row">{revisionRatings.map(rating => <Button key={rating} value={rating} onClick={rate.submit} disabled={rate.pending || Boolean(request.current && request.current.rating !== rating)}>{rating}</Button>)}</div></div>}
        <ErrorBox error={rate.error} />
      </> : <><p>This problem is no longer due.</p><Button onClick={next}>Continue</Button></>}
  </Panel>;
}
