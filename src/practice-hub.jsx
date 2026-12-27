import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, CodeXml, Link2, Plus, RotateCcw, Target, Terminal } from 'lucide-react';
import { curatedPlans } from '../shared/catalog.js';
import { planDayAccess, planSchedule, planTaskProblem } from '../shared/model.js';
import { drills, drillModes, emptyReflection, practiceRows, practicePlanStats, practiceSubmissions, practiceSections, practiceTarget } from '../shared/practice-experience.js';
import { Badge, Button, Empty, ErrorBox, External, Field, Metric, Page, Panel, Progress, SectionTitle, Tabs, useApp, useSubmit } from './ui.jsx';
import { CodingTracker, PracticeSync } from './learning.jsx';
import { MockInterview } from './interview-prep.jsx';
import { planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { planSessionFocus, taskIdentity } from '../shared/planning.js';
import './plans.css';
import './practice.css';

function Reflection({ target, onClose }) {
  const { act } = useApp();
  const [value, setValue] = useState({ ...emptyReflection, ...target, ...target.reflection });
  const [queue, setQueue] = useState(Boolean(target.revision || target.queueRevision));
  const change = (key, next) => setValue(previous => ({ ...previous, [key]: next }));
  const form = useSubmit(async () => {
    await act({ type: 'practice-reflection', id: target.id, values: value });
    if (queue && !target.revision) await act({ type: 'revision-add', id: target.id, title: value.title });
    if (target.planReview) await act(target.planReview);
    onClose();
  });
  return <Panel className="reflection-panel"><SectionTitle action={<Button type="button" onClick={onClose}>Close</Button>}>Post-solve reflection</SectionTitle><form className="form-stack" onSubmit={form.submit}><Field label="Problem title"><input required maxLength={240} value={value.title} onChange={e => change('title', e.target.value)} /></Field><External url={value.url}>Open problem</External>
    {[['pattern', 'Core pattern'], ['invariant', 'Pattern / invariant']].map(([key, label]) => <Field key={key} label={label}><input value={value[key]} maxLength={key === 'pattern' ? 120 : 1000} onChange={e => change(key, e.target.value)} /></Field>)}
    <div className="form-grid">{[['time', 'Time complexity'], ['space', 'Space complexity']].map(([key, label]) => <Field key={key} label={label}><input value={value[key]} maxLength={120} placeholder="O(n)" onChange={e => change(key, e.target.value)} /></Field>)}</div>
    <Field label="Key edge case / gotcha"><textarea aria-label="Key edge case / gotcha" maxLength={1500} value={value.gotcha} onChange={e => change('gotcha', e.target.value)} /></Field><Field label="Initial struggle tag"><select value={value.struggle} onChange={e => change('struggle', e.target.value)}>{['Solved solo', 'Needed hint', 'Looked up'].map(text => <option key={text}>{text}</option>)}</select></Field><label className="routine-toggle">Include in Smart Revision<input type="checkbox" checked={queue} disabled={Boolean(target.revision)} onChange={e => setQueue(e.target.checked)} /></label><ErrorBox error={form.error} /><Button kind="primary" disabled={form.pending}>Save reflection</Button></form></Panel>;
}

function Drill({ mode, setMode }) {
  const { act } = useApp();
  const drill = drills.find(item => item.mode === mode) || drills[0];
  const [selected, setSelected] = useState(null);
  const [complexity, setComplexity] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [promote, setPromote] = useState(false);
  const correct = selected === drill.answer && (mode !== 'Pattern ID' || complexity === 0);
  const choose = index => { setSelected(index); setRevealed(false); };
  const submit = useSubmit(async () => {
    if (promote) {
      await act({ type: 'practice-reflection', id: 'drill-' + drill.id, solved: false, values: { ...emptyReflection, title: drill.title, pattern: mode, invariant: drill.explanation, time: drill.complexity, struggle: selected === drill.answer && (mode !== 'Pattern ID' || complexity === 0) ? 'Solved solo' : 'Needed hint' } });
      await act({ type: 'revision-add', id: 'drill-' + drill.id, title: drill.title });
    }
    setRevealed(true);
  });
  return <><Tabs items={drillModes} value={mode} onChange={setMode} label="Drill modes" /><div className="practice-split"><Panel className="drill-question">
    <div className="between"><Badge tone="violet">{mode} · {drill.minutes} min</Badge><Target size={20} /></div><h2>{drill.title}</h2><p>{drill.prompt}</p>
    <strong>Select the {mode === 'Pattern ID' ? 'core pattern' : 'best answer'}</strong>
    <div className="drill-choices">{drill.choices.map((choice, index) => <Button key={choice} aria-pressed={selected === index} className={selected === index ? index === drill.answer ? 'drill-right' : 'drill-wrong' : ''} onClick={() => choose(index)}>{selected === index && (index === drill.answer ? <Check size={16} /> : <span aria-hidden="true">×</span>)}{choice}</Button>)}</div>
    <div aria-live="polite" aria-atomic="true">{selected !== null && <p className={'drill-verdict ' + (selected === drill.answer ? 'right' : 'wrong')}>{selected === drill.answer ? mode === 'Pattern ID' ? 'Correct pattern. Now check the complexity.' : 'Correct answer.' : 'Incorrect answer. Try another choice, or reveal the explanation.'}</p>}</div>
    {mode === 'Pattern ID' && <><strong>Target complexity</strong><div className="row">{['O(n) / O(n)', 'O(n log n) / O(1)', 'O(n²) / O(1)'].map((item, index) => <Button key={item} aria-pressed={complexity === index} className={complexity === index ? index === 0 ? 'drill-right' : 'drill-wrong' : ''} onClick={() => { setComplexity(index); setRevealed(false); }}>{item}</Button>)}</div><div aria-live="polite" aria-atomic="true">{complexity !== null && <p className={'drill-verdict ' + (complexity === 0 ? 'right' : 'wrong')}>{complexity === 0 ? 'Correct complexity.' : 'Incorrect complexity. Count how often each index is pushed and popped.'}</p>}</div></>}
    <label className="routine-toggle">Promote tricky drills to Smart Revision<input type="checkbox" checked={promote} onChange={e => setPromote(e.target.checked)} /></label><ErrorBox error={submit.error} />
    {revealed ? <div className="drill-breakdown" role="status"><strong>{correct ? 'Correct approach' : 'Incorrect — review the explanation'}</strong><p>{drill.explanation}</p><small>{drill.complexity}</small></div> : <Button kind="primary" disabled={selected === null || (mode === 'Pattern ID' && complexity === null) || submit.pending} onClick={submit.submit}>Reveal breakdown</Button>}
    {selected !== null && <Button kind="text" onClick={() => { setSelected(null); setComplexity(null); setRevealed(false); }}>Try again</Button>}
  </Panel><Panel><SectionTitle>Up next in drills</SectionTitle>{drills.filter(item => item.mode !== mode).map(item => <button className="practice-list-button" key={item.id} onClick={() => setMode(item.mode)}><small>{item.mode} · {item.minutes} min</small><strong>{item.title}</strong><ArrowRight size={16} /></button>)}</Panel></div></>;
}

export function PracticeHub() {
  const { state, act } = useApp();
  const [params, setParams] = useSearchParams();
  const section = params.get('section') || 'overview';
  const setSection = value => setParams({ section: value });
  const [input, setInput] = useState('');
  const [target, setTarget] = useState(null);
  const [error, setError] = useState('');
  const [pattern, setPattern] = useState('');
  const [revision, setRevision] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [mode, setMode] = useState(() => drills.find(item => item.id === params.get('drill'))?.mode ?? 'Pattern ID');
  const [onlyUnqueued, setOnlyUnqueued] = useState(false);
  const reflectionId = params.get('reflect');
  const reflectionRun = params.get('run');
  const reflectionDay = params.get('day');
  useEffect(() => {
    if (reflectionId) {
      try {
        const linked = practiceTarget('https://leetcode.com/problems/' + reflectionId + '/');
        const entry = state.enrollments.find(item => item.id === reflectionRun);
        const day = reflectionDay === null ? -1 : Number(reflectionDay);
        const tasks = entry?.plan.days[day]?.tasks ?? [];
        const task = tasks.findIndex(item => item.kind === 'Review' && item.title === 'Explain the invariant, time/space complexity, and one edge case');
        const editable = entry && planDayAccess(entry.plan, day, planSchedule(entry, state.preferences.timezone).currentDay) === 'editable';
        const planReview = editable && task >= 0 && tasks.some(item => planTaskProblem(item) === linked.id) && !entry.done[`${day}:${task}`]
          ? { type: 'plan-task', id: entry.id, day, task, taskId: taskIdentity(entry, day, task), completed: true } : undefined;
        setTarget({ ...(practiceRows(state).find(row => row.id === linked.id) ?? linked), queueRevision: true, planReview });
      }
      catch (failure) { setError(failure.message); }
    }
  }, [reflectionId, reflectionRun, reflectionDay]);
  const rows = practiceRows(state);
  const due = rows.filter(item => item.due);
  const pinned = state.enrollments.find(item => item.id === state.activePlan);
  const filtered = rows.filter(item => (!pattern || item.pattern === pattern) && (!difficulty || item.difficulty === difficulty) && (!revision || (revision === 'Due now' ? item.due : revision === 'Queued' ? item.revision : !item.revision)));
  const enrollPlan = useSubmit(async entry => { for (const row of practicePlanStats(state, entry).completed) await act({ type: 'revision-add', id: row.id, title: row.title }); });
  const queue = useSubmit(async row => act({ type: 'revision-add', id: row.id, title: row.title }, { message: 'Added to Smart Revision.' }));
  const quickLog = event => { event.preventDefault(); try { const next = practiceTarget(input); setTarget(rows.find(row => row.id === next.id) || next); setError(''); setSection('log'); } catch (error) { setError(error.message); } };
  const logRows = list => list.length ? list.map(row => <article key={row.id + (row.submissionId || '')} className="pattern-log-row"><div><button className="problem-title-button" onClick={() => { setSection('log'); setTarget(row); }}>{row.title}</button><div className="row"><Badge>{row.pattern}</Badge>{row.at && <small className="muted">Accepted · {new Date(row.at).toLocaleDateString()}</small>}<small className="muted">{row.difficulty} {row.reflection ? `${row.reflection.time} / ${row.reflection.space} · ${row.reflection.struggle}` : row.status}</small></div>{row.reflection?.invariant && <p>Invariant: {row.reflection.invariant}</p>}{row.reflection?.gotcha && <small className="muted">Gotcha: {row.reflection.gotcha}</small>}</div>{row.revision ? <Badge tone={row.due ? 'amber' : 'violet'}>{row.due ? 'Due · Review' : 'Queued'}</Badge> : <Button kind="text" disabled={queue.pending} onClick={() => queue.submit(row)}>+ Add to Revision</Button>}<Button kind="text" to={'/app/coding?problem=' + row.id}>Open <ArrowRight size={14} /></Button></article>) : <Empty icon={BookOpen} title="Your practice log starts here" detail="Paste a problem link above, or browse the problem tracker to log your first solve." action={<Button to="/app/coding?view=leetcode">Browse problems</Button>} />;
  const planCard = entry => {
    const focus = planSessionFocus(state, entry);
    const stats = practicePlanStats(state, entry);
    return <Panel className="practice-plan-card" key={entry.id}><div className="between"><span className="practice-plan-label"><i />{entry.id === state.activePlan ? 'Active practice plan' : 'Practice plan'}</span><small>Day {focus.day + 1} of {entry.plan.days.length}</small></div><div className="between practice-plan-heading"><div><h2>{planDisplayTitle(entry.plan)}</h2><p>{focus.catchUp ? 'Catch-up' : 'Next'} pattern focus: {entry.plan.days[focus.day].topic}</p></div><Button to={'/app/plans?run=' + entry.id}>Open plan <ArrowRight size={16} /></Button></div>
      {planDurationNote(entry.plan) && <p className="plan-duration-note">{planDurationNote(entry.plan)}</p>}
      <div className="practice-plan-stats"><strong>{stats.practiced}<small>Practiced</small></strong><strong>{stats.queued}<small>In revision</small></strong><strong>{stats.due}<small>Due today</small></strong></div>{stats.completed.length > 0 && <Button disabled={enrollPlan.pending} onClick={() => enrollPlan.submit(entry)}>Enroll completed in Revision</Button>}<ErrorBox error={enrollPlan.error} /></Panel>;
  };
  if (params.has('problem') || params.has('view') || params.has('sync')) return <CodingTracker />;
  if (section === 'mock') return <MockInterview />;
  const titles = { overview: ['Practice', 'Apply concepts, log external solves in seconds, and turn patterns into lasting recall.'], log: ['Problem & pattern log', 'Track external solves by pattern and reflection, without maintaining a spreadsheet.'], drills: ['Quick drills', 'Train pattern recognition, complexity judgment, and debugging in 3–5 minutes—no IDE required.'], plans: ['Practice plans', 'Follow pattern-first roadmaps tied to your DevOrbit plans.'], progress: ['LeetCode progress', 'Track your linked LeetCode solved counts and past submissions.'] };
  const title = titles[section] || titles.overview;
  return <div className={"plans-redesign practice-redesign practice-" + section}><Page title={title[0]} description={title[1]} action={<div className="row"><Badge>{rows.length} logged problems</Badge></div>}><Tabs items={practiceSections.map(([key, title]) => [key, key === 'log' ? <><span className="desktop-label">Problem & Pattern Log</span><span className="mobile-label">Problem Log</span></> : key === 'plans' ? <><span className="desktop-label">Practice Plans</span><span className="mobile-label">Plans</span></> : title])} value={section} onChange={setSection} label="Practice sections" /><div className="stack practice-content"><ErrorBox error={queue.error} />
    {section === 'overview' && <>
      <Panel className="quick-log"><SectionTitle action={<small className="muted">Paste any LeetCode, NeetCode, Codeforces, or custom URL—duplicates auto-merge.</small>}><CodeXml size={18} /> 10-second quick log</SectionTitle><form id="practice-quick-log" className="row" onSubmit={quickLog}><label className="search-field"><Link2 size={18} /><input aria-label="Problem URL or title" placeholder="Paste problem URL or type title (e.g., Daily Temperatures)" value={input} onChange={e => setInput(e.target.value)} required /></label><Button kind="primary">Log & reflect</Button></form><ErrorBox error={error} /><div className="row recent-patterns"><small>Recent patterns:</small>{[...new Set(rows.map(item => item.pattern))].slice(0, 4).map(item => <Button key={item} kind="text" onClick={() => { setPattern(item); setSection('log'); }}>{item}</Button>)}</div></Panel>
      <div className="practice-revision-banner"><span className="feature-icon"><RotateCcw size={19} /></span><div><strong>{due.length ? due.length + (due.length === 1 ? ' practice problem due' : ' practice problems due') : 'Today’s reading is ready'}</strong><p>Read a concept or review your practice in a short round.</p></div><Button to="/app/revision">Daily revision <ArrowRight size={16} /></Button></div>
      <div className="practice-overview-columns"><div className="stack practice-overview-main">
        {pinned ? planCard(pinned) : <Panel><SectionTitle>Active practice plan</SectionTitle><Empty title="Choose your next learning track" detail="Pin a plan to bring its daily practice here." action={<Button to="/app/plans?tab=Discover+plans">Explore practice plans</Button>} /></Panel>}
        <section><SectionTitle action={<Button kind="text" onClick={() => setSection('drills')}>All drill modes</Button>}>Suggested 3–5 min drills</SectionTitle><div className="grid two mobile-drill-rail">{[drills[0], drills[2]].map(item => <Panel className="suggested-drill" key={item.id}><div className="between"><Badge>{item.mode}</Badge><small>{item.minutes} min</small></div><h2>{item.mode === 'Pattern ID' ? 'Monotonic Stack vs. Sliding Window' : 'Which input breaks this LRU eviction?'}</h2><p>{item.mode === 'Pattern ID' ? 'Pick the invariant from constraints and recognize the right approach.' : 'Spot the concurrency & edge-case bug in a cache design.'}</p><Button onClick={() => { setMode(item.mode); setSection('drills'); }}>▷ Start {item.mode === 'Pattern ID' ? 'pattern drill' : 'bug spot'}</Button></Panel>)}</div></section>
        <section className="overview-log"><SectionTitle action={<Button kind="text" onClick={() => setSection('log')}>View all {rows.length}</Button>}>Recent practice log</SectionTitle><Panel>{logRows(rows.slice(0, 3))}</Panel></section>
      </div><aside className="stack practice-overview-sidebar"><Panel><SectionTitle>Pattern blind spots</SectionTitle><p className="muted">Based on recent solve struggle and Smart Revision recall.</p>{rows.length ? [...new Set(rows.map(item => item.pattern))].slice(0, 5).map(item => { const list = rows.filter(row => row.pattern === item); const needsDrill = list.some(row => row.reflection ? row.reflection.struggle !== 'Solved solo' : ['With hints', 'Reviewed solution'].includes(row.attempt?.confidence)); const recall = Math.round(list.filter(row => row.revision?.history?.length).length / list.length * 100); return <div className="blind-spot" key={item}><div className="between"><strong>{item}</strong><small>{needsDrill ? 'Needs drill' : recall > 50 ? 'Steady recall' : 'Building'}</small></div><Progress value={needsDrill ? 40 : Math.max(20, recall)} /></div>; }) : <p className="muted">Log a reflection to see the patterns to revisit.</p>}</Panel><Panel className="feed-practice-card"><small><BookOpen size={16} /> FROM YOUR TECH FEED</small><h2>Put what you read into practice</h2><p>Turn a technical article into a short scenario prompt or a recall note.</p><Button to="/app/feed">Explore your Tech Feed <ArrowRight size={15} /></Button></Panel></aside></div>
    </>}
    {section === 'log' && <><form className="row quick-log-inline" onSubmit={quickLog}><input aria-label="Problem URL or title" placeholder="Paste a link or enter a problem title" value={input} onChange={e => setInput(e.target.value)} required /><Button kind="primary"><Plus size={16} /> Log problem</Button></form><ErrorBox error={error} /><div className="filter-row"><select aria-label="Pattern" value={pattern} onChange={e => setPattern(e.target.value)}><option value="">All patterns ({rows.length})</option>{[...new Set(rows.map(item => item.pattern))].map(item => <option key={item}>{item}</option>)}</select><select aria-label="Revision" value={revision} onChange={e => setRevision(e.target.value)}><option value="">Revision: All</option>{['Due now', 'Queued', 'Not in queue'].map(item => <option key={item}>{item}</option>)}</select><select aria-label="Difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">Difficulty: All</option>{['Easy', 'Medium', 'Hard'].map(item => <option key={item}>{item}</option>)}</select></div><div className={target ? 'practice-split reflection-layout' : ''}><Panel>{logRows(filtered)}</Panel>{target && <Reflection key={target.id} target={target} onClose={() => setTarget(null)} />}</div></>}
    {section === 'drills' && <Drill key={mode} {...{ mode, setMode }} />}
    {section === 'plans' && <>{pinned && planCard(pinned)}<section><SectionTitle action={<Button to="/app/plans?tab=Discover+plans" kind="text"><Plus size={16} /> Attach track</Button>}>More practice tracks</SectionTitle><div className="grid two">{curatedPlans.filter(plan => ['Coding', 'System design'].includes(plan.category)).map(plan => <Panel className="suggested-drill" key={plan.id}><Badge>{plan.category} · {plan.days.length} days</Badge><h2>{plan.title}</h2><p>{plan.desc}</p><Button to={'/app/plans?plan=' + plan.id}>Open track <ArrowRight size={16} /></Button></Panel>)}</div></section><Panel><SectionTitle>Pattern progress matrix</SectionTitle>{[...new Set(rows.map(row => row.pattern))].map(pattern => { const list = rows.filter(row => row.pattern === pattern); return <div className="blind-spot" key={pattern}><strong>{pattern}</strong><span>{list.filter(row => row.status === 'Solved').length}/{list.length} practiced · {list.filter(row => row.revision).length} in Revision</span></div>; })}{!rows.length && <p className="muted">Your practiced patterns will appear here.</p>}</Panel></>}
    {section === 'progress' && <><div className="grid four"><Metric title="LeetCode solved" value={state.connectors.leetcode?.progressTotals?.solved ?? '—'} icon={CodeXml} note="Linked LeetCode profile" />{['Easy', 'Medium', 'Hard'].map(level => <Metric key={level} title={level} value={state.connectors.leetcode?.progressTotals?.solvedByDifficulty?.[level] ?? '—'} icon={Terminal} note="Solved on LeetCode" />)}</div><small className="muted">{rows.filter(row => row.status === 'Solved').length} solved in the DevOrbit tracker across both platforms.</small><Panel><PracticeSync /></Panel><Panel><SectionTitle action={<Button kind={onlyUnqueued ? 'selected' : 'text'} onClick={() => setOnlyUnqueued(value => !value)} aria-pressed={onlyUnqueued}>Not in Revision</Button>}>Past submissions</SectionTitle>{logRows(practiceSubmissions(state).filter(row => !onlyUnqueued || !row.revision))}</Panel></>}
    <div className="practice-tracker-link"><Button kind="text" to="/app/coding?view=leetcode">Problem tracker <ArrowRight size={14} /></Button></div>
  </div></Page></div>;
}
