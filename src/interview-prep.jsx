import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Target } from 'lucide-react';
import { interviewCountdown, interviewRoles, mockScenario, rolePreparation } from '../shared/interview-prep.js';
import { learningTask } from '../shared/learning-flow.js';
import { planTaskProblem } from '../shared/model.js';
import { Badge, Button, ErrorBox, Field, Page, Panel, SectionTitle, dateText, useApp, useSubmit } from './ui.jsx';
import './interview-prep.css';

export function InterviewSetup({ today, entry, sessionFocus }) {
  const { state, act } = useApp();
  const profile = state.preferences.interview;
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState(profile?.role ?? 'Backend engineer');
  const [date, setDate] = useState(profile?.date ?? '');
  const [minutes, setMinutes] = useState(state.preferences.dailyMinutes);
  const save = useSubmit(async () => {
    await act({ type: 'preferences', values: { ...state.preferences, dailyMinutes: Number(minutes), interview: { role, date } } });
    setEditing(false);
  });
  const days = profile && interviewCountdown(profile.date, today);
  const day = entry && sessionFocus?.day;
  const first = day != null && entry.plan.days[day];
  const nextPath = entry ? `/app/plans?run=${entry.id}&view=Today` : `/app/plans?plan=${profile?.role === 'Backend engineer' ? 'backend28' : 'dsa21'}`;
  return <Panel className="interview-setup">
    <SectionTitle action={profile && <Button kind="text" onClick={() => setEditing(value => !value)}>{editing ? 'Cancel' : 'Edit interview goal'}</Button>}><Target size={19} /> Your interview goal</SectionTitle>
    {!profile || editing ? <form className="form-stack" onSubmit={save.submit}>
      <p className="muted">Make your next session fit the role, your timeline and the time you have.</p>
      <div className="interview-fields"><Field label="Target role"><select aria-label="Target role" value={role} onChange={event => setRole(event.target.value)}>{interviewRoles.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Interview date"><input type="date" required value={date} min={today} onChange={event => setDate(event.target.value)} /></Field>
        <Field label="Available minutes per day"><input type="number" min="5" max="1440" required value={minutes} onChange={event => setMinutes(event.target.value)} /></Field></div>
      <ErrorBox error={save.error} /><div><Button kind="primary" disabled={save.pending}>Save interview goal <ArrowRight size={15} /></Button></div>
    </form> : <div className="interview-next"><div><div className="row"><Badge tone="violet">{profile.role}</Badge><small>{dateText(profile.date)} · {days < 0 ? 'Update your interview date' : days === 0 ? 'Interview today' : `${days} days to prepare`} · {state.preferences.dailyMinutes} min/day</small></div>
      <small className="interview-next-label">YOUR NEXT STEP</small><h2>{first ? `${sessionFocus.catchUp ? 'Catch up on' : 'Continue'} Day ${day + 1}: ${first.topic}` : 'Start a focused learning plan'}</h2>
      <p className="muted">{first ? 'Continue your pinned plan. Learn the concept, attempt the problem, explain it, then revisit it from memory.' : 'Preview a plan, then adopt it to bring its daily activities to Today.'}{days >= 0 && days <= 7 ? ' With the interview close, leave time for a mock and due revision.' : ''}</p></div>
      <Button kind="primary" to={nextPath}>{sessionFocus?.session ? 'Resume session' : entry ? 'Continue plan session' : 'Preview your plan'} <ArrowRight size={16} /></Button></div>}
  </Panel>;
}

export function RolePreparation() {
  const { state } = useApp();
  const role = state.preferences.interview?.role;
  return <div className="role-preparation"><SectionTitle>{role ? `Prepare for ${role.toLowerCase()} interviews` : 'Build your interview range'}</SectionTitle>
    <p className="muted">Turn your project experience into clear explanations of decisions, failures and trade-offs.</p>
    <div className="interview-tracks">{rolePreparation(role).map(track => <Link key={track.title} className="shortcut" to={track.path}><span><strong>{track.title}</strong><small>{track.detail}</small></span><ArrowRight size={16} /></Link>)}</div>
  </div>;
}

export function LearningFlow({ entry, dayIndex }) {
  const { state } = useApp();
  const day = entry.plan.days[dayIndex];
  const studyIndex = day.tasks.findIndex(task => task.kind === 'Study');
  const problemIndex = day.tasks.findIndex(task => task.kind === 'Practice' && planTaskProblem(task));
  if (studyIndex < 0 || problemIndex < 0) return null;
  const study = learningTask(entry.plan, dayIndex, day.tasks[studyIndex]);
  const problem = planTaskProblem(day.tasks[problemIndex]);
  const record = state.practice[problem];
  const revision = state.revision?.items.find(item => item.id === problem && item.status === 'queued');
  const steps = [
    { title: 'Concept', detail: study.title, url: study.url, done: entry.done[`${dayIndex}:${studyIndex}`] },
    { title: 'Problem', detail: day.tasks[problemIndex].title, path: `/app/coding?problem=${problem}`, done: record?.status === 'Solved' || entry.done[`${dayIndex}:${problemIndex}`] },
    { title: 'Explanation', detail: 'Explain the invariant, complexity and one edge case.', path: `/app/coding?section=log&reflect=${problem}&run=${entry.id}&day=${dayIndex}`, done: Boolean(record?.reflection) },
    { title: 'Revision', detail: revision ? 'Recall it from memory in Smart Revision.' : 'Save your explanation to queue a review.', path: revision ? `/app/revision?problem=${problem}&session=due` : undefined, done: Boolean(revision?.history?.length) },
  ];
  return <ol className="learning-flow" aria-label="Learning sequence">{steps.map((step, index) => <li key={step.title} className={step.done ? 'done' : ''}>
    <span className="learning-step-number">{step.done ? <Check size={14} /> : index + 1}</span><div><strong>{step.path ? <Link to={step.path}>{step.title}</Link> : step.url ? <a href={step.url} target="_blank" rel="noopener noreferrer">{step.title}</a> : step.title}</strong><small>{step.detail}</small></div>
  </li>)}</ol>;
}

export function MockInterview() {
  const { state, act } = useApp();
  const role = state.preferences.interview?.role ?? 'Backend engineer';
  const scenario = mockScenario(role);
  const minutes = Math.min(40, state.preferences.dailyMinutes);
  const [reflection, setReflection] = useState('');
  const [saved, setSaved] = useState(false);
  const save = useSubmit(async () => {
    await act({ type: 'note', item: { title: 'Mock interview: ' + scenario.title, tag: 'Mock interview', body: reflection, why: scenario.prompt } });
    setSaved(true);
  });
  return <Page eyebrow={role} title="Mock interview" description="A self-guided rehearsal. Speak your reasoning aloud and use a timer. Your reflection is self-assessed." action={<Button to="/app/today">Back to Today</Button>}>
    <div className="stack"><Panel><SectionTitle action={<Badge>{minutes} min</Badge>}>{scenario.title}</SectionTitle><p>{scenario.prompt}</p>
      <ol className="mock-agenda"><li>Clarify requirements and outline the approach · {Math.max(1, Math.round(minutes * .2))} min</li><li>Sketch the solution and walk through a failure case · {Math.max(1, Math.round(minutes * .5))} min</li><li>Explain trade-offs and reflect · {minutes - Math.max(1, Math.round(minutes * .2)) - Math.max(1, Math.round(minutes * .5))} min</li></ol>
      <details><summary>Interviewer follow-up</summary><p>{scenario.followup}</p></details></Panel>
      <Panel>{saved ? <div role="status"><h2>Reflection saved to Knowledge Vault</h2><p>Turn the weakest part of your answer into a recall card for your next revision.</p><div className="row"><Button to="/app/vault">Open reflection</Button><Button to="/app/revision?view=flashcards">Create a revision card</Button></div></div> : <form className="form-stack" onSubmit={save.submit}><Field label="Your mock reflection"><textarea required maxLength={10000} rows={6} placeholder="What did you explain well? Which assumption, edge case or trade-off needs work?" value={reflection} onChange={event => setReflection(event.target.value)} /></Field><ErrorBox error={save.error} /><div><Button kind="primary" disabled={save.pending}>Save mock reflection</Button></div></form>}</Panel></div>
  </Page>;
}
