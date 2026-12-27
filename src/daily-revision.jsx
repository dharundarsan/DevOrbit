import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, BookmarkPlus, Check, CheckCircle2, ChevronRight, Clock3,
  CodeXml, Layers3, Lightbulb, NotebookPen, Plus, XCircle,
} from 'lucide-react';
import { dailyReading, readingCardId, readingKey } from '../shared/daily-reading.js';
import { addDays, localDay } from '../shared/model.js';
import { dailyRevision } from '../shared/daily-revision.js';
import { usePlanningClock } from './planning.jsx';
import { DigestSettings, FlashcardRevision, ReviewSession, SmartRevision } from './revision.jsx';
import { Button, ErrorBox, Panel, Tabs, cls, dateText, useApp, useSubmit } from './ui.jsx';
import './daily-revision.css';

const dateLabel = (day, format) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, format);

export function Revision() {
  const { state, user } = useApp();
  const today = localDay(usePlanningClock(), state.preferences.timezone);
  return <RevisionPage key={user?.id ?? 'guest'} today={today} />;
}

function RevisionPage({ today }) {
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [session, setSession] = useState(null);
  const view = params.has('session') || params.get('view') === 'problems' ? 'problems'
    : params.get('view') === 'flashcards' ? 'flashcards' : 'daily';
  useEffect(() => { window.scrollTo(0, 0); }, [view, session]);
  const navigate = value => {
    setSession(null);
    setEditing(null);
    setParams(value === 'daily' ? {} : { view: value });
  };
  return <div className="dr-page">
    <header className="dr-header">
      <div><p>{dateLabel(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>Daily revision</h1></div>
      <Button onClick={() => { navigate('flashcards'); setEditing('new'); }}><Plus size={16} /> New flashcard</Button>
    </header>
    <Tabs className="dr-nav" label="Revision materials" items={[['daily', 'Today'], ['problems', 'Problems'], ['flashcards', 'Flashcards']]} value={view} onChange={navigate} />
    {view === 'daily' && (session ? <ReviewSession entries={session} today={today} onClose={() => setSession(null)} />
      : <DailyOverview today={today} start={setSession} />)}
    {view === 'problems' && <SmartRevision today={today} />}
    {view === 'flashcards' && <FlashcardRevision today={today} editing={editing} setEditing={setEditing} />}
  </div>;
}

function DailyOverview({ today, start }) {
  const { state, user, pending, simple } = useApp();
  const { problems, flashcards, round, total, upcoming, week, active, reviewed, note, suggested, hasProblemHistory } = dailyRevision(state, today);
  const suggestion = suggested[0];
  const lesson = dailyReading(state, today);
  const tomorrow = addDays(today, 1);
  const startButton = total > 0 && <Button kind="primary" aria-label="Start revision" onClick={() => start(round.entries)}>
    Start revision <span>· {round.minutes} min</span><ArrowRight size={16} />
  </Button>;
  return <div className="dr-layout">
    <div className="dr-main">
      {total > 0 && <div className="dr-mobile-start"><strong>{total} due</strong>{startButton}</div>}
      <Reading key={today + lesson.id} today={today} lesson={lesson} tomorrow={tomorrow} />
      {Boolean(note) && <Link className="dr-note" to={'/app/vault?note=' + encodeURIComponent(note.id)}>
        <NotebookPen size={19} /><div><span className="dr-label">From your vault</span>
          <h3>{note.title}</h3><p>{note.body}</p></div><ChevronRight size={18} />
      </Link>}
    </div>
    <aside className="dr-side">
      <Panel className="dr-queue">
        <div className="between"><h2>Review queue</h2><strong>{total} due</strong></div>
        <Link to="?view=problems"><CodeXml size={17} />Problems <span>{problems.length}</span><ChevronRight size={15} /></Link>
        <Link to="?view=flashcards"><Layers3 size={17} />Flashcards <span>{flashcards.length}</span><ChevronRight size={15} /></Link>
        {total ? <>
          <p>{round.entries.length < total ? 'Start with ' + round.entries.length + ' of ' + total + ' due. The rest stay in your queue.'
            : 'Recall the answer, then compare and rate it.'}</p>
          {startButton}
        </> : <p>{upcoming ? 'Next review ' + (upcoming === tomorrow ? 'tomorrow.' : 'on ' + dateText(upcoming) + '.')
          : 'Save a question from the daily read to review it tomorrow.'}</p>}
      </Panel>
      <Panel className="dr-week">
        <div className="between"><h2>Last 7 days</h2><small>{week.filter(day => active.has(day)).length} of 7 active</small></div>
        <div className="dr-days">{week.map(day => <time key={day} dateTime={day} aria-current={day === today ? 'date' : undefined}
          aria-label={dateText(day) + (active.has(day) ? ', completed' : ', no revision')} className={active.has(day) ? 'dr-active' : ''}>
          {dateLabel(day, { weekday: 'short' })}<span>{active.has(day) ? <Check size={15} /> : Number(day.slice(-2))}</span>
        </time>)}</div>
        <p>{reviewed || state.events[readingKey(today)]
          ? [state.events[readingKey(today)] && 'Daily read complete', reviewed > 0 && reviewed + ' reviewed today'].filter(Boolean).join(' · ')
          : 'Answer the daily question or finish one review to mark today.'}</p>
        {hasProblemHistory && <Link className="inline-link" to="?view=problems&history=1">Problem history <ArrowRight size={14} /></Link>}
      </Panel>
      {suggestion && <Panel className="dr-suggestion">
        <span className="dr-label">From your practice</span><h3>{suggestion.title}</h3>
        <div className="row"><Button disabled={pending} onClick={() => simple({ type: 'revision-add', id: suggestion.id }, { message: 'Added to your revision queue.' })}>Add to queue</Button>
          <Link className="inline-link" to="?view=problems">All suggestions ({suggested.length})</Link></div>
      </Panel>}
      {user && <DigestSettings key={user.id} />}
    </aside>
  </div>;
}

function Reading({ today, lesson, tomorrow }) {
  const { state, act } = useApp();
  const saved = state.events[readingKey(today)];
  const card = state.cards.find(item => item.id === readingCardId(lesson));
  const next = dailyReading(state, tomorrow);
  const action = { day: today, lessonId: lesson.id };
  const feedback = useRef(null);
  const check = useSubmit(async choice => {
    await act({ type: 'revision-read', ...action, choice });
    requestAnimationFrame(() => feedback.current?.scrollIntoView({ block: 'nearest' }));
  });
  const bookmark = useSubmit(() => act({ type: 'revision-bookmark', ...action }));
  const correct = saved?.choice === lesson.answer;
  return <article className="dr-reading">
    <div className="dr-meta">
      <span className="dr-label"><BookOpen size={16} /> Daily read</span>
      <span>{lesson.topic}</span><span><Clock3 size={14} /> 2 min</span>
    </div>
    <h2>{lesson.title}</h2>
    <p>{lesson.concept}</p>
    <div className="dr-example">
      <Lightbulb size={18} /><div><strong>In practice</strong><p>{lesson.example}</p></div>
    </div>
    <section className="dr-question" aria-labelledby="dr-question-title">
      <span className="dr-label">Quick check</span>
      <h3 id="dr-question-title">{lesson.question}</h3>
      <div className="dr-options">{lesson.choices.map((choice, index) => {
        const right = saved && index === lesson.answer;
        const picked = index === saved?.choice;
        return <button key={choice} className={cls(right && 'dr-right', picked && !right && 'dr-wrong')}
          disabled={Boolean(saved) || check.pending} aria-pressed={picked} onClick={() => check.submit(index)}>
          <span>{String.fromCharCode(65 + index)}</span>{choice}
          {right ? <CheckCircle2 size={18} aria-label="Correct answer" /> : picked && <XCircle size={18} aria-label="Incorrect answer" />}
        </button>;
      })}</div>
      <ErrorBox error={check.error} />
      <div ref={feedback} role="status" aria-live="polite" aria-atomic="true">
        {saved && <div className="dr-feedback">
          <strong className={correct ? 'dr-success' : 'dr-miss'}>{correct ? 'Correct' : 'Not quite. The answer is ' + String.fromCharCode(65 + lesson.answer) + '.'}</strong>
          <p>{lesson.why}</p>
        </div>}
      </div>
      {saved && <>
        {card ? <Link className="inline-link" to={'?view=flashcards&card=' + card.id}>
          <Check size={16} /> Saved to flashcards · {card.due <= today ? 'Due now' : 'Due ' + dateText(card.due)} <ArrowRight size={15} />
        </Link> : <Button onClick={bookmark.submit} disabled={bookmark.pending}><BookmarkPlus size={16} /> Add to tomorrow’s review</Button>}
        <ErrorBox error={bookmark.error} />
        <div className="dr-next"><span className="dr-label">Tomorrow’s read</span><strong>{next.title}</strong></div>
      </>}
    </section>
  </article>;
}
