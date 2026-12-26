import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { filterProjects, githubRepository, hoursLabel, popularStacks, projectDifficulties, projectFromTemplate, projectItem, projectProgress, projectStats, projectStatuses, projectTemplates, projectTracks, suggestedProjectSteps } from '../shared/projects.js';
import { safeURL } from '../shared/model.js';
import { ErrorBox, useApp, useSubmit } from './ui.jsx';
import './projects-design.css';

const Icon = ({ children }) => <span className="pj-icon" aria-hidden="true">{children}</span>;
const Action = ({ primary, children, className = '', ...props }) => <button type="button" className={`pj-button ${primary ? 'pj-primary' : ''} ${className}`} {...props}>{children}</button>;
const Field = ({ label, children, className = '' }) => <label className={`pj-field ${className}`}><span>{label}</span>{children}</label>;
const Chip = ({ children, track, success }) => <span className={`pj-chip ${track ? 'pj-track' : ''} ${success ? 'pj-success' : ''}`}>{children}</span>;
const Card = ({ children, className = '' }) => <section className={`pj-panel ${className}`}>{children}</section>;
const Progress = ({ project }) => { const stats = projectProgress(project); return <div className="pj-progress" role="progressbar" aria-label={`${project.title} milestones`} aria-valuenow={stats.percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: stats.percent + '%' }} /></div>; };
const identity = () => crypto.randomUUID();

function ProjectCard({ project, save, pending }) {
  const progress = projectProgress(project);
  const repo = githubRepository(project.url);
  const backlog = project.status === 'Backlog';
  const completed = project.status === 'Completed';
  const remaining = project.milestones?.filter(item => !item.completed) ?? [];
  const checked = project.milestones?.filter(item => item.completed) ?? [];
  const steps = backlog ? project.milestones?.slice(0, 2) : progress.total >= 5 && checked.length ? [...checked.slice(-1), ...remaining.slice(0, 1)] : remaining.slice(0, 1);
  return <article className={`pj-project ${project.status === 'In progress' ? 'pj-active-project' : ''}`}>
    <div className="pj-between pj-card-meta"><div className="pj-chips">{project.techStack?.length > 0 && <Chip>{project.techStack.join(' · ')}</Chip>}{project.track && <Chip track>{project.track}</Chip>}</div>
      <span className="pj-mono">{completed ? <Chip success>Shipped</Chip> : backlog ? `Est. ${hoursLabel(project.estimatedHours)}` : `${progress.completed} / ${progress.total} steps`}</span></div>
    <h3><Link to={'?project=' + project.id}>{project.title}</Link></h3><p>{project.goal || 'Add a goal to define what you want to build and learn.'}</p>
    {!backlog && !completed && <Progress project={project} />}
    {progress.total > 0 ? <div className="pj-next-milestones">
      <small>{completed ? `${progress.completed} of ${progress.total} milestones checked` : backlog ? `Planned milestones (${progress.total})` : 'Next milestones'}</small>
      {!completed && steps?.map(step => <div className={`pj-preview-step ${step.completed ? 'pj-preview-done' : ''}`} key={step.id}><Icon>{step.completed ? 'check_circle' : 'radio_button_unchecked'}</Icon><span>{step.title}</span></div>)}
      {!completed && !backlog && !steps?.length && <small>All milestones checked. Ready to ship?</small>}
      {completed && <span className="pj-mono pj-green">{progress.percent}%</span>}
    </div> : <Link className="pj-next-milestones pj-empty-steps" to={'?project=' + project.id}>Add your first milestone <Icon>arrow_forward</Icon></Link>}
    <div className="pj-repo-line"><Icon>{repo ? 'code' : 'link_off'}</Icon>{safeURL(project.url) ? <a href={project.url} target="_blank" rel="noopener noreferrer">{repo || 'Project evidence'}</a> : <span>No repo linked yet</span>}<span>{backlog ? project.difficulty : project.hoursLogged ? `${hoursLabel(project.hoursLogged)} logged` : ''}</span></div>
    <footer className="pj-between"><span className="pj-status-tag">{project.status}</span>{completed ? <Link className="pj-button pj-small" to={'?project=' + project.id}>View project <Icon>arrow_forward</Icon></Link> : <Action primary disabled={pending} className="pj-small" onClick={() => save({ ...project, status: backlog ? 'In progress' : 'Completed' })}>{backlog ? 'Start building' : 'Mark completed'}</Action>}</footer>
  </article>;
}

function TemplatePicker({ onChoose, onClose }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog className="pj-dialog" ref={dialog} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="pj-template-title">
    <div className="pj-between"><h2 id="pj-template-title">Choose a project to build</h2><Action aria-label="Close suggestions" onClick={onClose}><Icon>close</Icon></Action></div>
    <p>Start with a scoped idea, then edit the stack, milestones and estimates before creating your project.</p>
    <div className="pj-template-list">{projectTemplates.map(project => <button type="button" key={project.id} onClick={() => onChoose(project.id)}><div className="pj-between"><h3>{project.title}</h3><Icon>arrow_forward</Icon></div><Chip track>{project.track}</Chip><p>{project.goal}</p><small>{project.milestones.length} milestones · {project.techStack.join(' · ')}</small></button>)}</div>
  </dialog>;
}

function ProjectBoard({ onNew, onSuggest }) {
  const { state, act, pending } = useApp();
  const [query, setQuery] = useState('');
  const [stack, setStack] = useState('All stacks');
  const [track, setTrack] = useState('All skill tracks');
  const [status, setStatus] = useState('All');
  const [view, setView] = useState('Board');
  const stats = projectStats(state.projects);
  const stacks = [...new Set(state.projects.flatMap(item => item.techStack ?? []))].sort();
  const items = filterProjects(state.projects, { query, stack, track, status });
  const save = useSubmit(project => act({ type: 'project', id: project.id, item: projectItem(project) }));
  const cards = list => list.map(project => <ProjectCard key={project.id} project={project} pending={pending || save.pending} save={save.submit} />);
  return <>
    <header className="pj-heading"><div><h1>Build projects</h1><p>Turn what you learn into shipped portfolio projects—track milestones, link GitHub repos, and update build status.</p></div>
      <div className="pj-actions"><Action onClick={onSuggest} className="pj-desktop"><Icon>auto_awesome</Icon> Suggest project</Action><Action primary onClick={onNew}><Icon>add</Icon><span className="pj-desktop">New project</span><span className="pj-mobile">New</span></Action></div></header>
    <div className="pj-stats">
      <Card><small>Active builds</small><div className="pj-between"><strong>{stats.active}</strong><span className="pj-mono">{stats.steps} / {stats.total} steps</span></div><p>{stats.total - stats.steps} milestones remaining</p></Card>
      <Card className="pj-desktop"><small>Shipped portfolio</small><div className="pj-between"><strong>{stats.completed}</strong>{stats.completed > 0 && <Chip success>Shipped</Chip>}</div><p>{stats.backlog} backlog queued</p></Card>
      <Card className="pj-repo-stat"><small><span className="pj-desktop">GitHub linked</span><span className="pj-mobile">GitHub & time</span></small><div className="pj-between"><strong>{stats.repos}<span className="pj-mobile"> repos</span></strong><span className="pj-mono pj-green pj-mobile">{hoursLabel(stats.hours)}</span></div><p>Linked repositories</p></Card>
      <Card className="pj-desktop"><small>Build time</small><div><strong>{hoursLabel(stats.hours)}</strong></div><p>Logged across {state.projects.length} projects</p></Card>
    </div>
    <Card className="pj-filters"><label className="pj-search"><Icon>search</Icon><input aria-label="Filter projects or tech stack" placeholder="Filter projects or tech stack..." value={query} onChange={event => setQuery(event.target.value)} /></label>
      <select className="pj-desktop" aria-label="Tech stack filter" value={stack} onChange={event => setStack(event.target.value)}><option value="All stacks">All stacks ({stacks.length})</option>{stacks.map(item => <option key={item}>{item}</option>)}</select>
      <select className="pj-desktop" aria-label="Skill track filter" value={track} onChange={event => setTrack(event.target.value)}><option>All skill tracks</option>{projectTracks.map(item => <option key={item}>{item}</option>)}</select>
      <div className="pj-view-toggle pj-desktop" role="group" aria-label="Project view">{['Board', 'List'].map(item => <Action key={item} aria-pressed={view === item} onClick={() => setView(item)}><Icon>{item === 'Board' ? 'view_column' : 'view_list'}</Icon>{item}</Action>)}</div>
    </Card>
    <div className="pj-status-filters" role="group" aria-label="Project status">{['All', ...projectStatuses].map(item => <Action key={item} aria-pressed={status === item} onClick={() => setStatus(item)}>{item} ({item === 'All' ? state.projects.length : state.projects.filter(project => project.status === item).length})</Action>)}</div>
    <ErrorBox error={save.error} />
    {!state.projects.length ? <Card className="pj-empty"><Icon>construction</Icon><h2>Start your first build</h2><p>Turn a learning goal into a project you can show. Add milestones and follow it from idea to completion.</p><div className="pj-actions"><Action primary onClick={onNew}>New project</Action><Action onClick={onSuggest}>Suggest project</Action></div></Card> : !items.length ? <Card className="pj-empty"><h2>No matching projects</h2><p>Try another search, stack or skill track.</p><Action onClick={() => { setQuery(''); setStack('All stacks'); setTrack('All skill tracks'); setStatus('All'); }}>Clear filters</Action></Card> : <>
      <div className={view === 'Board' ? 'pj-board pj-desktop-board' : 'pj-project-list pj-desktop-board'}>{view === 'Board' ? projectStatuses.filter(item => status === 'All' || status === item).map(column => <section key={column} className={`pj-column ${column === 'In progress' ? 'pj-active-column' : ''}`}><header className="pj-between"><h2><span className={`pj-dot ${column === 'Completed' ? 'pj-dot-green' : column === 'In progress' ? 'pj-dot-purple' : ''}`} />{column}</h2><span className="pj-count">{items.filter(item => item.status === column).length}</span></header>{cards(items.filter(item => item.status === column))}{!items.some(item => item.status === column) && <p className="pj-column-empty">No projects here yet.</p>}</section>) : cards(items)}</div>
      <div className="pj-phone-list">{cards([...items].sort((a, b) => ({ 'In progress': 0, Backlog: 1, Completed: 2 }[a.status] - { 'In progress': 0, Backlog: 1, Completed: 2 }[b.status])))}</div>
    </>}
  </>;
}

function ProjectForm({ project, template, onSaved, onCancel }) {
  const { state, act, pending } = useApp();
  const form = useRef(null);
  useEffect(() => { const submit = () => form.current?.requestSubmit(); window.addEventListener('projects-submit', submit); return () => window.removeEventListener('projects-submit', submit); }, []);
  const [draft, setDraft] = useState(() => projectItem(project ?? projectFromTemplate(template)));
  const [point, setPoint] = useState('');
  const [pointHours, setPointHours] = useState('');
  const [custom, setCustom] = useState(false);
  const [customStack, setCustomStack] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const change = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const save = useSubmit(async () => { const result = await act({ type: 'project', ...(project && { id: project.id }), item: projectItem(draft) }, { message: project ? 'Project updated.' : 'Project created.' }); onSaved(result.id); });
  const add = () => {
    if (!point.trim() || !Number.isFinite(Number(pointHours)) || Number(pointHours) < 0 || Number(pointHours) > 1000 || draft.milestones.length >= 100) return;
    change('milestones', [...draft.milestones, { id: identity(), title: point.trim(), description: '', hours: Number(pointHours || 1), completed: false }]); setPoint(''); setPointHours('');
  };
  const stackOptions = [...new Set([...popularStacks.slice(0, 5), ...draft.techStack])];
  return <form ref={form} onSubmit={save.submit} className="pj-editor">
    <header className="pj-heading pj-form-heading"><div><h1><span className="pj-desktop">{project ? 'Edit your build project' : 'Create a build project'}</span><span className="pj-mobile">{project ? 'Edit project' : 'New project'}</span></h1><p>Define your project scope, tech stack, starting status, and milestone checklist before you start coding.</p></div><div className="pj-actions"><Action onClick={onCancel}>Cancel</Action><button type="submit" className="pj-button pj-primary" disabled={pending || save.pending}><Icon>check</Icon>{save.pending ? 'Saving…' : project ? 'Save project' : 'Create project'}</button></div></header>
    <ErrorBox error={save.error} />
    <div className="pj-editor-grid"><div className="pj-editor-main"><Card className="pj-basics"><h2 className="pj-desktop">Project basics</h2><Field label="Project title"><input required maxLength={120} value={draft.title} onChange={event => change('title', event.target.value)} placeholder="What are you building?" /></Field>
      <Field label="Summary & learning goal"><textarea maxLength={2000} rows={3} value={draft.goal} onChange={event => change('goal', event.target.value)} placeholder="What will it do, and what will you learn?" /></Field>
      <div className="pj-field"><span>Tech stack</span><div className="pj-stack-options">{stackOptions.map(item => <Action key={item} aria-pressed={draft.techStack.includes(item)} onClick={() => change('techStack', draft.techStack.includes(item) ? draft.techStack.filter(value => value !== item) : [...draft.techStack, item])}>{item}</Action>)}<Action onClick={() => setCustom(value => !value)}><Icon>add</Icon><span className="pj-desktop">Custom</span><span className="pj-mobile">Add</span></Action></div>
        {custom && <div className="pj-row"><input aria-label="Custom tech stack" maxLength={40} placeholder="e.g. SQLite" value={customStack} onChange={event => setCustomStack(event.target.value)} /><Action disabled={!customStack.trim() || draft.techStack.length >= 16} onClick={() => { if (!draft.techStack.includes(customStack.trim())) change('techStack', [...draft.techStack, customStack.trim()]); setCustomStack(''); setCustom(false); }}>Add stack</Action></div>}</div>
    </Card>
    <Card className="pj-form-milestones"><div className="pj-between"><div><h2>Milestones & points</h2><p className="pj-desktop">Add the exact steps you want to complete. You can add more points later.</p></div><Action className="pj-small" disabled={!draft.title.trim() || draft.milestones.length >= 100} onClick={() => { const steps = suggestedProjectSteps(draft); change('milestones', [...draft.milestones, ...steps].slice(0, 100)); setSuggestion(steps.length ? 'Suggested steps added. Edit them to fit your scope.' : 'These suggested steps are already in your checklist.'); }}><Icon>auto_awesome</Icon> Suggest steps</Action></div>
      <div className="pj-draft-steps">{draft.milestones.map((item, index) => <div className="pj-draft-step" key={item.id}><span>{index + 1}.</span><input aria-label={`Milestone ${index + 1} title`} required maxLength={240} value={item.title} onChange={event => change('milestones', draft.milestones.map(step => step.id === item.id ? { ...step, title: event.target.value } : step))} /><input aria-label={`Milestone ${index + 1} estimated hours`} type="number" min="0" max="1000" step="0.1" value={item.hours || ''} onChange={event => change('milestones', draft.milestones.map(step => step.id === item.id ? { ...step, hours: Number(event.target.value) } : step))} /><Action aria-label={`Remove milestone ${index + 1}`} onClick={() => change('milestones', draft.milestones.filter(step => step.id !== item.id))}><Icon>close</Icon></Action></div>)}</div>
      {!draft.milestones.length && <p className="pj-muted">Break your build into small, testable steps.</p>}
      <div className="pj-add-point"><input aria-label="New milestone title" maxLength={240} placeholder="Add another milestone point..." value={point} onChange={event => setPoint(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} /><input aria-label="New milestone estimated hours" type="number" min="0" max="1000" step="0.1" placeholder="Est. 1h" value={pointHours} onChange={event => setPointHours(event.target.value)} /><Action primary disabled={!point.trim() || draft.milestones.length >= 100 || Number(pointHours) < 0 || Number(pointHours) > 1000} onClick={add}><Icon>add</Icon><span className="pj-desktop">Add point</span><span className="pj-mobile">Add</span></Action></div>
      {suggestion && <p role="status">{suggestion}</p>}
    </Card>
    </div><aside className="pj-editor-aside">    <Card className="pj-placement"><h2 className="pj-desktop">Placement & track</h2><div className="pj-placement-fields"><Field label="Starting column"><select aria-label="Starting column" value={draft.status} onChange={event => change('status', event.target.value)}>{projectStatuses.map(item => <option key={item}>{item}</option>)}</select></Field><Field label="Skill track"><select aria-label="Skill track" value={draft.track} onChange={event => change('track', event.target.value)}>{projectTracks.map(item => <option key={item}>{item}</option>)}</select></Field><Field label="Difficulty"><select aria-label="Difficulty" value={draft.difficulty} onChange={event => change('difficulty', event.target.value)}>{projectDifficulties.map(item => <option key={item}>{item}</option>)}</select></Field><Field label="Est. hours"><input type="number" min="0" max="10000" step="0.1" value={draft.estimatedHours || ''} onChange={event => change('estimatedHours', Number(event.target.value))} placeholder="e.g. 5" /></Field></div>
      {state.enrollments.length > 0 && <Field label="Link a learning plan (optional)"><select aria-label="Link a learning plan (optional)" value={draft.planId} onChange={event => change('planId', event.target.value)}><option value="">No linked plan</option>{state.enrollments.map(item => <option key={item.id} value={item.id}>{item.plan.title}</option>)}</select></Field>}
    </Card>
    <Card className="pj-form-repo"><h2>GitHub repo (optional)</h2><Field label="Repository or evidence URL"><input type="url" maxLength={1000} placeholder="https://github.com/your-name/project" value={draft.url} onChange={event => change('url', event.target.value)} /></Field><p>You can also link a repository after creating the project.</p></Card>
</aside>
    </div><div className="pj-mobile pj-create-footer"><button type="submit" className="pj-button pj-primary" disabled={pending || save.pending}>{save.pending ? 'Saving…' : project ? 'Save project' : 'Create project'}</button></div>
  </form>;
}

function ProjectDetail({ project, onBack, onEdit }) {
  const { state, act, pending } = useApp();
  const [point, setPoint] = useState('');
  const [hours, setHours] = useState('');
  const [repo, setRepo] = useState(project.url);
  const [notes, setNotes] = useState(project.notes ?? '');
  const [reflection, setReflection] = useState(project.reflection ?? '');
  const [logged, setLogged] = useState(project.hoursLogged ?? 0);
  const [reference, setReference] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refURL, setRefURL] = useState('');
  const [message, setMessage] = useState('');
  const item = projectItem(project);
  const stats = projectProgress(project);
  const save = useSubmit(change => act({ type: 'project', id: project.id, item: { ...projectItem(project), ...change } }));
  const busy = pending || save.pending;
  const add = async () => {
    if (!point.trim()) return;
    const result = await save.submit({ milestones: [...item.milestones, { id: identity(), title: point.trim(), description: '', hours: Number(hours), completed: false }] });
    if (result !== undefined) { setPoint(''); setHours(''); }
  };
  const linked = state.enrollments.find(entry => entry.id === item.planId);
  return <>
    <div className="pj-detail-toolbar"><Action onClick={onBack}><Icon>arrow_back</Icon> Build Projects</Action><div className="pj-actions"><select aria-label="Project status" value={item.status} disabled={busy} onChange={event => save.submit({ status: event.target.value })}>{projectStatuses.map(value => <option key={value}>{value}</option>)}</select>{item.status !== 'Completed' && <Action primary disabled={busy} onClick={() => save.submit({ status: item.status === 'Backlog' ? 'In progress' : 'Completed' })}><Icon>{item.status === 'Backlog' ? 'play_arrow' : 'check'}</Icon>{item.status === 'Backlog' ? 'Start building' : 'Mark completed'}</Action>}</div></div>
    <Card className="pj-project-summary"><div className="pj-between"><div className="pj-chips"><Chip>{item.status}</Chip><Chip track>{item.track}</Chip><Chip>{item.techStack.join(' · ') || 'Choose a tech stack'}</Chip><span className="pj-muted">{item.difficulty} · Est. {hoursLabel(item.estimatedHours)}</span><span className="pj-mobile pj-summary-est">Est. {hoursLabel(item.estimatedHours)}</span></div><span className="pj-mono">{stats.completed} / {stats.total} milestones</span></div><h1>{item.title}</h1><p>{item.goal || 'Add a summary and learning goal for this build.'}</p><div className="pj-mobile pj-phone-tech"><span>{item.techStack.join(' · ')}</span><span>{stats.completed} / {stats.total} steps</span></div><Progress project={item} />{linked && <Link className="pj-linked-plan" to={'/app/plans?run=' + linked.id}>Linked to {linked.plan.title}</Link>}<div className="pj-mobile pj-phone-status"><span>Status</span><select aria-label="Project status" value={item.status} disabled={busy} onChange={event => save.submit({status:event.target.value})}>{projectStatuses.map(value=><option key={value}>{value}</option>)}</select></div></Card>
    <ErrorBox error={save.error} />{message && <p role="status" className="pj-notice">{message}</p>}
    <div className="pj-detail-grid"><Card className="pj-milestone-panel"><header className="pj-desktop"><h2>Milestones & extra points</h2><p>Break the build into clear steps. Add extra points, edge cases or stretch goals any time.</p></header>
      <div className="pj-add-milestone"><div className="pj-between"><h2><span className="pj-desktop">Add a milestone or extra point</span><span className="pj-mobile">Add extra point</span></h2><Action className="pj-small" onClick={() => { setPoint(suggestedProjectSteps(item)[0]?.title ?? 'Document one edge case and its expected behavior'); setHours('1'); }}><Icon>auto_awesome</Icon> Suggest</Action></div><div className="pj-add-point"><input aria-label="Milestone or extra point" maxLength={240} value={point} onChange={event => setPoint(event.target.value)} placeholder="Add milestone or edge case..." /><input aria-label="Milestone estimated hours" type="number" min="0" max="1000" step="0.1" value={hours} onChange={event => setHours(event.target.value)} placeholder="Est. 1h" /><Action primary disabled={busy || !point.trim() || item.milestones.length >= 100 || Number(hours) < 0 || Number(hours) > 1000} onClick={add}><Icon>add</Icon><span className="pj-desktop">Add point</span><span className="pj-mobile">Add to milestones</span></Action></div></div>
      <div className="pj-milestone-list"><h2 className="pj-mobile">Planned milestones</h2>{item.milestones.map((step, index) => <label className={`pj-milestone ${step.completed ? 'pj-milestone-done' : ''}`} key={step.id}><input type="checkbox" checked={step.completed} disabled={busy} aria-label={(step.completed ? 'Reopen ' : 'Complete ') + step.title} onChange={event => save.submit({ milestones: item.milestones.map(row => row.id === step.id ? { ...row, completed: event.target.checked } : row) })} /><span><strong>{index + 1}. {step.title}</strong>{step.description && <small>{step.description}</small>}</span><small className="pj-mono">{hoursLabel(step.hours)}</small></label>)}{!item.milestones.length && <p className="pj-muted">Add the first small step for this project.</p>}</div>
    </Card>
    <aside className="pj-detail-aside"><Card><div className="pj-between"><h2>GitHub repository</h2><small className="pj-mono">{githubRepository(item.url) ? 'Linked' : 'Not linked'}</small></div><p>Link your code to keep the build and its evidence together.</p>{safeURL(item.url) && <a className="pj-evidence" href={item.url} target="_blank" rel="noopener noreferrer">{githubRepository(item.url) || 'Open project evidence'}<Icon>open_in_new</Icon></a>}<form className="pj-row" onSubmit={event => { event.preventDefault(); save.submit({ url: repo }).then(result => { if (result) setMessage('Repository link saved.'); }); }}><input aria-label="GitHub repository or evidence URL" type="url" maxLength={1000} placeholder="https://github.com/your-name/repo" value={repo} onChange={event => setRepo(event.target.value)} /><button type="submit" className="pj-button pj-primary" disabled={busy || repo === item.url}>Link</button></form></Card>
      <Card><h2>Build notes & scope</h2><Field label="Build notes"><textarea maxLength={6000} rows={4} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Capture scope, decisions and trade-offs..." /></Field><div className="pj-right"><Action disabled={busy || notes === item.notes} onClick={() => save.submit({ notes }).then(result => { if (result) setMessage('Build notes saved.'); })}>Save notes</Action></div>
        <details className="pj-more"><summary>Learning reflection & build time</summary><Field label="Learning reflection"><textarea maxLength={3000} rows={3} value={reflection} onChange={event => setReflection(event.target.value)} /></Field><Field label="Total hours logged"><input type="number" min="0" max="100000" step="0.1" value={logged} onChange={event => setLogged(Number(event.target.value))} /></Field><Action disabled={busy} onClick={() => save.submit({ reflection, hoursLogged: Number(logged) }).then(result => { if (result) setMessage('Reflection and build time saved.'); })}>Save reflection & time</Action></details>
      </Card>
      <Card><div className="pj-between"><h2>Linked references</h2><Action className="pj-small" aria-label="Add reference" onClick={() => setReference(value => !value)}><Icon>add</Icon></Action></div><div className="pj-references">{item.references.map(ref => <div className="pj-row" key={ref.id}><a href={ref.url} target="_blank" rel="noopener noreferrer">{ref.title}<Icon>open_in_new</Icon></a><Action aria-label={'Remove reference ' + ref.title} disabled={busy} onClick={() => save.submit({ references: item.references.filter(row => row.id !== ref.id) })}><Icon>close</Icon></Action></div>)}</div>{!item.references.length && <p>Add a useful article, document or demo for this build.</p>}{reference && <form className="pj-reference-form" onSubmit={async event => { event.preventDefault(); const result = await save.submit({ references: [...item.references, { id: identity(), title: refTitle.trim(), url: refURL.trim() }] }); if (result) { setReference(false); setRefTitle(''); setRefURL(''); } }}><Field label="Reference title"><input required maxLength={150} value={refTitle} onChange={event => setRefTitle(event.target.value)} /></Field><Field label="Reference URL"><input type="url" required maxLength={1000} value={refURL} onChange={event => setRefURL(event.target.value)} /></Field><button type="submit" className="pj-button" disabled={busy || item.references.length >= 30}>Save reference</button></form>}</Card>
      <div className="pj-management"><Action onClick={onEdit}><Icon>edit</Icon> Edit project</Action><Action className="pj-danger" disabled={busy} onClick={async () => { if (window.confirm('Delete this project and its milestone checklist?')) { await act({ type: 'project-delete', id: project.id }); onBack(); } }}><Icon>delete</Icon> Delete project</Action></div>
    </aside></div>
  </>;
}

export default function ProjectsDesign() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const selected = params.get('project') || params.get('edit');
  const project = state.projects.find(item => item.id === selected);
  useEffect(() => { const layout = document.querySelector('.layout'); layout?.classList.add('projects-page'); return () => layout?.classList.remove('projects-page'); }, []);
  return <div className="projects-design">{params.has('new') || params.has('edit') && project ? <ProjectForm key={params.get('edit') || 'new-' + params.get('template')} project={project} template={params.get('template')} onSaved={id => setParams({ project: id })} onCancel={() => setParams(project ? { project: project.id } : {})} /> : selected ? project ? <ProjectDetail key={project.id} project={project} onBack={() => setParams({})} onEdit={() => setParams({ edit: project.id })} /> : <Card className="pj-empty"><h1>Project not found</h1><Action onClick={() => setParams({})}>Back to projects</Action></Card> : <ProjectBoard onNew={() => setParams({ new: '1' })} onSuggest={() => setParams({ suggest: '1' })} />}
    {params.has('suggest') && <TemplatePicker onChoose={template => setParams({ new: '1', template })} onClose={() => setParams({})} />}
  </div>;
}
