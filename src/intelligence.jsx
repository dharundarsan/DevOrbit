import { useRef, useState } from 'react';
import { ArrowRight, BrainCircuit, Check, Compass, FlaskConical, Layers3, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Badge, Button, Page, Panel, SectionTitle, Tabs, api, useApp } from './ui.jsx';
import { decisionDestination, decisionTasks, localDecision } from '../shared/intelligence.js';
import './intelligence.css';

export function Intelligence() {
  const { config, user } = useApp();
  const [tab, setTab] = useState('Workspace');
  const [task, setTask] = useState('navigation');
  const [text, setText] = useState(decisionTasks.navigation.example);
  const [live, setLive] = useState(false);
  const [outage, setOutage] = useState(false);
  const [threshold, setThreshold] = useState(80);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const definition = decisionTasks[task];
  const canLive = Boolean(config.intelligence && user);
  function selectTask(next) { setTask(next); setText(decisionTasks[next].example); setResult(null); }
  async function run(event) {
    event.preventDefault();
    if (running.current) return;
    running.current = true;
    setPending(true);
    setResult(null);
    const started = performance.now();
    let answer;
    let notice = '';
    try {
      if (live && canLive && !outage) {
        try { answer = await api('/intelligence/decide', { method: 'POST', data: { task, text, consent: true } }); }
        catch { notice = 'Live decision unavailable. Showing a local rule match; no model confidence is available.'; }
      }
      if (!answer) {
        answer = localDecision(task, text);
        if (outage) notice = 'Provider outage simulated. This request stayed on your device.';
      }
      const next = { ...answer, task, text, notice, milliseconds: Math.round(performance.now() - started), id: Date.now() };
      setResult(next);
      setHistory(previous => [next, ...previous].slice(0, 12));
    } finally { running.current = false; setPending(false); }
  }
  const review = result && (result.choice === 'unknown' || (result.confidence !== null && result.confidence * 100 < threshold) || (result.matches?.length > 1));
  const destination = result && decisionDestination(result.task, result.choice);
  return <div className="oi-page">
    <Page eyebrow="YOUR WORKSPACE, CONNECTED" title="Orbit Intelligence" description="A little less searching. A little more learning." action={<Badge tone={canLive && live && !outage ? 'green' : 'violet'}><span className="oi-dot" />{canLive && live && !outage ? 'Clef ready' : 'Local mode'}</Badge>} />
    <div className="oi-hero"><div><div className="oi-kicker"><Sparkles size={14} /> INTELLIGENCE THAT FITS YOUR ORBIT</div><h2>Your next step.<br /><span>A little clearer.</span></h2><p>Find your next learning destination, choose the right help, and connect your ideas. You stay in control of every decision.</p><a href="#orbit-input" className="button primary">Try Orbit Command <ArrowRight size={15} /></a></div><div className="oi-orbit" aria-hidden="true"><i /><i /><i /><span className="oi-satellite one"><Compass size={21} /></span><span className="oi-satellite two"><Layers3 size={21} /></span><span className="oi-satellite three"><Zap size={21} /></span><div className="oi-core"><BrainCircuit size={43} /></div><small>CONTEXT → DECISION → NEXT STEP</small></div></div>
    <div className="oi-toolbar"><Tabs items={['Workspace', 'Decision Lab']} value={tab} onChange={setTab} label="Intelligence view" /><span className="muted"><ShieldCheck size={14} /> Every suggestion is yours to review</span></div>
    {tab === 'Workspace' ? <div className="oi-capabilities">{Object.entries(decisionTasks).map(([key, item], index) => <button disabled={pending} className={'oi-capability ' + (task === key ? 'selected' : '')} key={key} onClick={() => selectTask(key)}><span className="oi-cap-number">0{index + 1}</span><strong>{item.title}</strong><span>{item.description}</span><span className="oi-cap-link">{task === key ? 'Selected' : 'Explore'} <ArrowRight size={14} /></span></button>)}</div> : <Panel className="oi-lab"><SectionTitle action={<FlaskConical size={18} />}>Decision controls</SectionTitle><div className="oi-lab-grid"><label>Model confidence threshold <strong>{threshold}%</strong><input aria-label="Model confidence threshold" type="range" min="50" max="99" value={threshold} onChange={e => setThreshold(Number(e.target.value))} /><small>Lower confidence results ask you to clarify. Local rules have no confidence score.</small></label><label className="oi-outage"><input type="checkbox" checked={outage} disabled={pending} onChange={e => { setOutage(e.target.checked); setResult(null); }} /><span><strong>Simulate provider outage</strong><small>Use local rules and keep navigation available.</small></span></label></div></Panel>}
    <div className="oi-workbench"><Panel className="oi-composer"><SectionTitle action={<Badge tone="violet">{task === 'navigation' ? 'NAVIGATE' : task === 'mentor' ? 'ROUTE' : 'CLASSIFY'}</Badge>}>{definition.title}</SectionTitle><p className="muted">{task === 'navigation' ? 'Tell Orbit what you want to do.' : 'Paste a short question or idea to classify.'}</p><form onSubmit={run} className="form-stack"><label htmlFor="orbit-input" className="sr-only">Your request</label><textarea id="orbit-input" value={text} onChange={e => { setText(e.target.value); setResult(null); }} disabled={pending} required minLength={3} maxLength={3000} rows={4} /><div className="oi-examples">{(task === 'navigation' ? ['I have 15 minutes today', 'Find my notes about retries', 'I want to compete with a friend'] : [definition.example]).map(example => <button type="button" disabled={pending} onClick={() => { setText(example); setResult(null); }} key={example}>{example} <ArrowRight size={12} /></button>)}</div><label className="oi-consent"><input type="checkbox" checked={live} disabled={!canLive || pending} onChange={e => { setLive(e.target.checked); setResult(null); }} /><span>Use live Clef and send this request to Cloudflare.<small>{!config.intelligence ? 'Live decisions need server configuration. You can try local rules now.' : !user ? 'Sign in to use live decisions.' : 'Only the text above is sent. Your workspace and notes are not included.'}</small></span></label><Button kind="primary" disabled={pending || text.trim().length < 3}><Sparkles size={16} />{pending ? 'Finding your next step…' : 'Find my next step'}<ArrowRight size={15} /></Button></form></Panel>
    <Panel className="oi-result"><div className="oi-kicker"><Zap size={14} /> THE NEXT STEP</div>{result ? <div aria-live="polite"><div className="oi-result-icon"><Check size={25} /></div><Badge tone={review ? 'amber' : 'violet'}>{review ? 'Review suggestion' : 'Suggestion ready'}</Badge><h2>{decisionTasks[result.task].options[result.choice]?.split(':')[0]}</h2><p className="muted">{result.choice === 'unknown' ? 'Add a topic or a clear action and try again.' : result.source === 'Local rules' ? 'Matched keywords in your request. This is a rule-based suggestion.' : 'Clef selected this option from a fixed set of allowed choices.'}</p>{review && result.choice !== 'unknown' && <p className="oi-notice">{result.matches?.length > 1 ? 'Your request matches several areas. Review the suggestion or make your request more specific.' : 'Model confidence is below your threshold. Clarify your request or open the suggestion yourself.'}</p>}{result.notice && <p className="oi-notice">{result.notice}</p>}<div className="oi-result-meta"><span>{result.source}</span><span>{result.milliseconds} ms</span></div>{result.confidence !== null && <div className="oi-probabilities"><small>Model confidence: {Math.round(result.confidence * 100)}% · threshold: {threshold}%</small>{Object.entries(result.probabilities).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key, value]) => <div key={key}><span>{decisionTasks[result.task].options[key].split(':')[0]} <b>{Math.round(value * 100)}%</b></span><meter min="0" max="1" value={value} aria-label={key + ' probability'} /></div>)}</div>}{destination && <Button to={destination}>Open {result.task === 'mentor' ? 'AI Mentor' : result.task === 'topics' ? 'Knowledge Vault' : decisionTasks[result.task].options[result.choice].split(':')[0]}<ArrowRight size={14} /></Button>}{result.task !== 'navigation' && destination && <small className="oi-handoff">Opens the existing screen. Review and apply the suggested mode or topic there.</small>}</div> : <div className="oi-result-empty"><div className="oi-result-icon"><Compass size={30} /></div><h2>A direction, not a detour.</h2><p>Run a request to see the selected destination, its source, and any uncertainty.</p><div><span>01 &nbsp; Understand the request</span><span>02 &nbsp; Choose an allowed option</span><span>03 &nbsp; Let you take the next step</span></div></div>}</Panel></div>
    {tab === 'Decision Lab' && <Panel className="oi-history"><SectionTitle action={history.length > 0 && <Button onClick={() => { setHistory([]); setResult(null); }}>Clear history</Button>}>This session’s decisions <Badge>{history.length}</Badge></SectionTitle><p className="muted">Kept in memory for this page only. Requests are not saved to your learning history.</p>{history.length ? history.map(item => <div className="oi-history-row" key={item.id}><span><strong>{item.text}</strong><small>{decisionTasks[item.task].title} · {item.source}</small></span><Badge>{item.choice}</Badge><small>{item.confidence === null ? 'No model score' : Math.round(item.confidence * 100) + '% confidence'}</small></div>) : <div className="oi-history-empty">Run your first request to inspect a decision here.</div>}</Panel>}
    <div className="oi-footer"><ShieldCheck size={16} /><p>Clef chooses between allowed options. Your AI Mentor writes explanations. Scheduling, progress and community moderation keep their existing rules.</p></div>
  </div>;
}
