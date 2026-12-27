import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { addDays, localDay, reviewSchedule, safeURL } from '../shared/model.js';
import { drills } from '../shared/practice-experience.js';
import { defaultRevisionDigest, flashcardOverview, revisionInterval, revisionImportSummary, revisionModes, revisionOverview, revisionProblem, revisionProblemId, revisionPrompt, revisionRatings, revisionRetention, revisionSessionSize, revisionViews } from '../shared/revision.js';
import { Badge, Button, Empty, ErrorBox, External, Field, Panel, SectionTitle, Tabs, dateText, downloadJSON, readJSON, useApp, useSubmit } from './ui.jsx';

const fields = event => Object.fromEntries(new FormData(event.currentTarget));

export function SmartRevision({ today }) {
  const { state, act, user, pending, simple } = useApp();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(params.get('history') ? 'Reviewed' : revisionViews[0]);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('');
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
    setParams(previous => { const next = new URLSearchParams(previous); next.delete('session'); next.delete('problem'); next.set('view', 'problems'); return next; }, { replace: true });
  }, [params, daily, due, setParams]);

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

  if (session) return <ReviewSession entries={session.map(id => ({ type: 'problem', id }))} today={today} onClose={() => setSession(null)} />;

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
      <SectionTitle>Problem reviews</SectionTitle>
      <dl className="revision-stats"><div><dt>Problems due</dt><dd>{due.length}</dd></div><div><dt>Problems reviewed today</dt><dd>{history.filter(item => localDay(new Date(item.at), state.preferences.timezone) === today).length}</dd></div><div><dt>New suggestions</dt><dd>{suggested.length}</dd></div></dl>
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

export function DigestSettings() {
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

function Ratings({ item, isCard, mode, today, onSaved }) {
  const { act } = useApp();
  const request = useRef(null);
  const rate = useSubmit(async rating => {
    request.current ??= {
      ...(isCard ? { type: 'review' } : { type: 'revision-rate', mode }),
      id: item.id, rating, requestId: crypto.randomUUID(),
    };
    const { state } = await act(request.current);
    const saved = (isCard ? state.cards : state.revision.items).find(row => row.id === item.id);
    onSaved(saved.due, rating);
  });
  return <div className="stack">
    <strong>How well did you recall it?</strong>
    <div className="dr-ratings">{revisionRatings.map(rating => {
      const due = isCard ? reviewSchedule(item.stage, rating, today).due : addDays(today, revisionInterval(rating, item.history));
      const label = due === addDays(today, 1) ? 'Tomorrow' : dateText(due);
      return <Button key={rating} aria-label={rating} aria-description={'Next due ' + label}
        disabled={rate.pending || Boolean(request.current && request.current.rating !== rating)}
        onClick={() => rate.submit(rating)}>{rating}<small>{label}</small></Button>;
    })}</div>
    <ErrorBox error={rate.error} />
  </div>;
}

function RecallQuestion({ item, isCard, today, onSaved }) {
  const { state, pending } = useApp();
  const [mode, setMode] = useState(revisionModes[0]);
  const [revealed, setRevealed] = useState(false);
  const note = isCard && item.noteId && state.notes.find(row => row.id === item.noteId);
  const prompt = isCard ? { answer: item.back } : revisionPrompt(item, mode);
  const practice = !isCard && state.practice[item.id];
  const drill = !isCard && drills.find(row => 'drill-' + row.id === item.id);
  const provider = !isCard && !drill && revisionProblem(item.id);
  const source = safeURL(practice?.reflection?.url) || (!practice?.reflection && provider?.url);
  const solution = practice?.solutions?.[0];
  const practiceNote = practice?.attempts?.find(attempt => attempt.notes)?.notes;
  const reSolve = mode === 'Re-solve';
  return <>
    {item.topic && <Badge>{item.topic}</Badge>}
    <h2>{isCard ? item.front : item.title}</h2>
    {!isCard && <><Tabs label="Review method" items={revisionModes} value={mode}
      onChange={value => { if (!pending) { setMode(value); setRevealed(false); } }} />
      <p>{prompt.question}</p></>}
    {reSolve ? (source ? <External url={source} kind="primary">{practice?.reflection ? 'Open original problem' : 'Open on ' + provider.provider}</External>
      : <Button to={'/app/coding?' + new URLSearchParams(drill ? { section: 'drills', drill: drill.id } : { section: 'log', reflect: item.id })}>Open practice</Button>)
      : <Button kind={revealed ? 'text' : 'primary'} disabled={pending} aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>
        {revealed ? 'Hide' : 'Reveal'} {isCard ? 'answer' : 'explanation'} {!revealed && <ArrowRight size={15} />}
      </Button>}
    {revealed && <div className="stack">
      <p className="prewrap answer">{prompt.answer}</p>
      {practiceNote && !prompt.answer.includes(practiceNote) && <p className="prewrap"><strong>From your practice log</strong>{'\n'}{practiceNote}</p>}
      {solution && <details><summary>Saved solution · {solution.language}</summary><pre>{solution.code}</pre></details>}
      {note && <Link className="inline-link" to={'/app/vault?note=' + encodeURIComponent(note.id)}>Read original note <ArrowRight size={15} /></Link>}
      {!isCard && source && <External url={source}>Open problem</External>}
    </div>}
    {(revealed || reSolve) && item.due <= today && <Ratings item={item} isCard={isCard} mode={mode} today={today} onSaved={onSaved} />}
  </>;
}

export function ReviewSession({ entries, today, onClose }) {
  const { state, pending } = useApp();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState([]);
  const current = entries[index];
  const isCard = current?.type === 'card';
  const item = current && (isCard ? state.cards : state.revision.items).find(row => row.id === current.id);
  const ready = item && (isCard || item.status === 'queued') && item.due <= today;
  const saved = results.find(row => row.index === index);
  const next = () => setIndex(position => position + 1);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [index, saved]);
  return <Panel className="flashcard revision-session dr-session">
    <div className="between">
      <span ref={heading} tabIndex={-1} className="dr-label">{current ? (isCard ? 'Flashcard' : 'Problem') + ' · ' + (index + 1) + ' of ' + entries.length : 'Session complete'}</span>
      <Button kind="text" disabled={pending} onClick={onClose}>Back to revision</Button>
    </div>
    <progress aria-label="Session progress" max={entries.length} value={index + Number(Boolean(saved))} />
    {!current ? <>
      <h2>{results.length} {results.length === 1 ? 'review' : 'reviews'} completed</h2>
      {results.map(row => <div className="dr-result" key={row.index}><CheckCircle2 size={18} />
        <div><strong>{row.title}</strong><small>{row.rating} · Next due {dateText(row.due)}</small></div></div>)}
      <Button kind="primary" onClick={onClose}>Done</Button>
    </> : saved ? <>
      <h2>Review saved</h2><p role="status">{saved.rating} · Next due {dateText(saved.due)}</p>
      <Button kind="primary" onClick={next}>{index + 1 === entries.length ? 'Finish revision' : entries[index + 1].type === 'card' ? 'Next flashcard' : 'Next problem'} <ArrowRight size={16} /></Button>
    </> : ready ? <RecallQuestion key={index} item={item} isCard={isCard} today={today}
      onSaved={(due, rating) => setResults(rows => [...rows, { index, title: isCard ? item.front : item.title, due, rating }])} />
      : <><p>This item is no longer due.</p><Button onClick={next}>Continue</Button></>}
  </Panel>;
}

export function FlashcardRevision({ today, editing, setEditing }) {
  const { state, act, simple, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('Due for review');
  const { cards, due } = flashcardOverview(state.cards, today);
  const pinned = params.get('card');
  const card = pinned ? cards.find(item => item.id === pinned) : due[0];
  const edit = cards.find(item => item.id === editing);
  const nextDate = cards.map(item => item.due).sort()[0];
  const save = useSubmit(async event => {
    const result = await act({ type: 'card', id: edit?.id, item: fields(event) }, { message: 'Flashcard saved.' });
    if (!edit) { setTab('Due for review'); setParams({ view: 'flashcards', card: result.id }); }
    setEditing(null);
  });
  const history = tab === 'Review history' && state.cards.flatMap(item => item.history.map(row => ({ ...row, title: item.front })))
    .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  return <div className="stack">
    <Tabs items={['Due for review', 'All flashcards', 'Review history']} value={tab} onChange={setTab} />
    {editing && <Panel><SectionTitle>{edit ? 'Edit flashcard' : 'New flashcard'}</SectionTitle>
      <form key={editing} className="form-stack" onSubmit={save.submit}>
        <Field label="Question"><input name="front" required maxLength={300} defaultValue={edit?.front} /></Field>
        <Field label="Answer"><textarea name="back" required maxLength={6000} defaultValue={edit?.back} /></Field>
        <Field label="Topic"><input name="topic" maxLength={80} defaultValue={edit?.topic} /></Field>
        <ErrorBox error={save.error} /><div className="row"><Button kind="primary" disabled={save.pending}>Save card</Button>
          <Button type="button" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form></Panel>}
    {tab === 'Due for review' && <Panel className="flashcard revision-session dr-session">
      {pinned && <Button kind="text" onClick={() => setParams({ view: 'flashcards' })}>Back to due cards</Button>}
      {card ? <>
        <div className="dr-label">{card.due > today ? 'Preview · Due ' + dateText(card.due) + ' · Schedule unchanged' : due.length + ' due'}</div>
        <RecallQuestion key={card.id} item={card} isCard today={today} onSaved={date => {
          notify('Review saved · Next due ' + dateText(date));
          if (pinned) setParams({ view: 'flashcards' }, { replace: true });
        }} />
      </> : pinned ? <Empty title="This flashcard is unavailable" detail="Open All flashcards to find a saved question." />
        : <Empty icon={RotateCcw} title="You’re caught up" detail={nextDate ? 'Your next card is due ' + dateText(nextDate) + '.' : 'Save a question from today’s reading or create your own flashcard.'}
          action={<Button to="/app/revision">Today’s reading <ArrowRight size={15} /></Button>} />}
    </Panel>}
    {tab === 'All flashcards' && <Panel>{cards.length ? cards.map(item => <div className="list-row revision-row" key={item.id}>
      <div><strong>{item.front}</strong><small>Due {dateText(item.due)} · {item.history.length} reviews</small></div>
      <div className="row"><Button onClick={() => { setParams({ view: 'flashcards', card: item.id }); setTab('Due for review'); }}>{item.due > today ? 'Preview' : 'Review'}</Button>
        <Button onClick={() => setEditing(item.id)}>Edit</Button>
        <Button kind="danger" aria-label={'Delete ' + item.front} onClick={() => window.confirm('Delete this flashcard?') && simple({ type: 'card-delete', id: item.id }, { message: 'Flashcard deleted.' })}><Trash2 size={15} /></Button></div>
    </div>) : <Empty title="No flashcards yet" />}</Panel>}
    {tab === 'Review history' && <Panel>{history.length ? history.map(item => <div className="list-row" key={item.id}>
      <div><strong>{item.title}</strong><small>Rated {item.rating} · Next due {dateText(item.due)}</small></div>
      <time>{dateText(item.at)}</time></div>) : <Empty title="No reviews recorded" />}</Panel>}
  </div>;
}
