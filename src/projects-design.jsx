import { Card, ToggleButton, Accordion, AccordionSummary, AccordionDetails, Dialog as MuiDialog, Alert, Box, Checkbox, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, Typography, TextField, FormControlLabel } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { filterProjects, githubRepository, hoursLabel, popularStacks, projectDifficulties, projectFromTemplate, projectItem, projectProgress, projectStats, projectStatuses, projectTemplates, projectTracks, suggestedProjectSteps } from '../shared/projects.js';
import { safeURL } from '../shared/model.js';
import { useApp, useSubmit } from './ui.jsx';
import './projects-design.css';
const identity = () => crypto.randomUUID();
function ProjectBoard({
  onNew,
  onSuggest
}) {
  const {
    state,
    act,
    pending
  } = useApp();
  const [query, setQuery] = useState('');
  const [stack, setStack] = useState('All stacks');
  const [track, setTrack] = useState('All skill tracks');
  const [status, setStatus] = useState('All');
  const [view, setView] = useState('Board');
  const stats = projectStats(state.projects);
  const stacks = [...new Set(state.projects.flatMap(item => item.techStack ?? []))].sort();
  const items = filterProjects(state.projects, {
    query,
    stack,
    track,
    status
  });
  const save = useSubmit(project => act({
    type: 'project',
    id: project.id,
    item: projectItem(project)
  }));
  return <>
    <Box component="header" className="pj-heading"><Box><Typography component="h1" variant="inherit">Build projects</Typography><Typography component="p" variant="inherit">Turn what you learn into shipped portfolio projects—track milestones, link GitHub repos, and update build status.</Typography></Box>
      <Box className="pj-actions"><MuiButton variant="outlined" type="button" className="pj-desktop" onClick={onSuggest}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon> Suggest project</MuiButton><MuiButton variant="contained" type="button" onClick={onNew}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'add'}</MuiIcon><Box component="span" className="pj-desktop">New project</Box><Box component="span" className="pj-mobile">New</Box></MuiButton></Box></Box>
    <Box className="pj-stats">
      <Paper component="section" elevation={0} className="pj-panel"><Typography component="small" variant="inherit">Active builds</Typography><Box className="pj-between"><Typography component="strong" variant="inherit">{stats.active}</Typography><Box component="span" className="pj-mono">{stats.steps} / {stats.total} steps</Box></Box><Typography component="p" variant="inherit">{stats.total - stats.steps} milestones remaining</Typography></Paper>
      <Paper component="section" elevation={0} className="pj-panel pj-desktop"><Typography component="small" variant="inherit">Shipped portfolio</Typography><Box className="pj-between"><Typography component="strong" variant="inherit">{stats.completed}</Typography>{stats.completed > 0 && <MuiChip size="small" label={<> Shipped</>} color="success" />}</Box><Typography component="p" variant="inherit">{stats.backlog} backlog queued</Typography></Paper>
      <Paper component="section" elevation={0} className="pj-panel pj-repo-stat"><Typography component="small" variant="inherit"><Box component="span" className="pj-desktop">GitHub linked</Box><Box component="span" className="pj-mobile">GitHub & time</Box></Typography><Box className="pj-between"><Typography component="strong" variant="inherit">{stats.repos}<Box component="span" className="pj-mobile"> repos</Box></Typography><Box component="span" className="pj-mono pj-green pj-mobile">{hoursLabel(stats.hours)}</Box></Box><Typography component="p" variant="inherit">Linked repositories</Typography></Paper>
      <Paper component="section" elevation={0} className="pj-panel pj-desktop"><Typography component="small" variant="inherit">Build time</Typography><Box><Typography component="strong" variant="inherit">{hoursLabel(stats.hours)}</Typography></Box><Typography component="p" variant="inherit">Logged across {state.projects.length} projects</Typography></Paper>
    </Box>
    <Paper component="section" elevation={0} className="pj-panel pj-filters"><TextField placeholder="Filter projects or tech stack..." value={query} onChange={event => setQuery(event.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Filter projects or tech stack"
        }
      }} label="Filter projects or tech stack" fullWidth size="small" sx={{
        minWidth: 0
      }} />
      <TextField className="pj-desktop" value={stack} onChange={event => setStack(event.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Tech stack filter"
        },
        inputLabel: { shrink: true },
        select: {
          native: true
        }
      }} label="Tech stack filter" size="small" fullWidth={true} select={true} sx={{
        minWidth: 0
      }}><option value="All stacks">All stacks ({stacks.length})</option>{stacks.map(item => <option key={item}>{item}</option>)}</TextField>
      <TextField className="pj-desktop" value={track} onChange={event => setTrack(event.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Skill track filter"
        },
        inputLabel: { shrink: true },
        select: {
          native: true
        }
      }} label="Skill track filter" size="small" fullWidth={true} select={true} sx={{
        minWidth: 0
      }}><option>All skill tracks</option>{projectTracks.map(item => <option key={item}>{item}</option>)}</TextField>
      <Box className="pj-view-toggle pj-desktop" role="group" aria-label="Project view">{['Board', 'List'].map(item => <ToggleButton value="toggle" type="button" key={item} selected={view === item} onClick={() => setView(item)}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{item === 'Board' ? 'view_column' : 'view_list'}</MuiIcon>{item}</ToggleButton>)}</Box>
    </Paper>
    <Box className="pj-status-filters" sx={{ "@media(max-width:480px)": { "&.pj-status-filters": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))" } } }} role="group" aria-label="Project status">{['All', ...projectStatuses].map(item => <ToggleButton value="toggle" type="button" key={item} selected={status === item} onClick={() => setStatus(item)}>{item} ({item === 'All' ? state.projects.length : state.projects.filter(project => project.status === item).length})</ToggleButton>)}</Box>
    {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}
    {!state.projects.length ? <Paper component="section" elevation={0} className="pj-panel pj-empty"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'construction'}</MuiIcon><Typography component="h2" variant="inherit">Start your first build</Typography><Typography component="p" variant="inherit">Turn a learning goal into a project you can show. Add milestones and follow it from idea to completion.</Typography><Box className="pj-actions"><MuiButton variant="contained" type="button" onClick={onNew}>New project</MuiButton><MuiButton variant="outlined" type="button" onClick={onSuggest}>Suggest project</MuiButton></Box></Paper> : !items.length ? <Paper component="section" elevation={0} className="pj-panel pj-empty"><Typography component="h2" variant="inherit">No matching projects</Typography><Typography component="p" variant="inherit">Try another search, stack or skill track.</Typography><MuiButton variant="outlined" type="button" onClick={() => {
        setQuery('');
        setStack('All stacks');
        setTrack('All skill tracks');
        setStatus('All');
      }}>Clear filters</MuiButton></Paper> : <>
      <Box className={view === 'Board' ? 'pj-board pj-desktop-board' : 'pj-project-list pj-desktop-board'}>{view === 'Board' ? projectStatuses.filter(item => status === 'All' || status === item).map(column => <Box component="section" key={column} className={`pj-column ${column === "In progress" ? 'pj-active-column' : ''}`}><Box component="header" className="pj-between"><Typography component="h2" variant="inherit"><Box component="span" className={`pj-dot ${column === 'Completed' ? 'pj-dot-green' : column === "In progress" ? 'pj-dot-purple' : ''}`} />{column}</Typography><Box component="span" className="pj-count">{items.filter(item => item.status === column).length}</Box></Box>{items.filter(item => item.status === column).map(project => {
            const progress = projectProgress(project);
            const repo = githubRepository(project.url);
            const backlog = project.status === 'Backlog';
            const completed = project.status === 'Completed';
            const remaining = project.milestones?.filter(item => !item.completed) ?? [];
            const checked = project.milestones?.filter(item => item.completed) ?? [];
            const steps = backlog ? project.milestones?.slice(0, 2) : progress.total >= 5 && checked.length ? [...checked.slice(-1), ...remaining.slice(0, 1)] : remaining.slice(0, 1);
            return <Card key={project.id} component="article" elevation={0} className={`pj-project ${project.status === "In progress" ? 'pj-active-project' : ''}`}>
      <Box className="pj-between pj-card-meta"><Box className="pj-chips">{project.techStack?.length > 0 && <MuiChip size="small" label={<> {project.techStack.join(' · ')}</>} />}{project.track && <MuiChip size="small" label={<> {project.track}</>} />}</Box>
        <Box component="span" className="pj-mono">{completed ? <MuiChip size="small" label={<> Shipped</>} color="success" /> : backlog ? `Est. ${hoursLabel(project.estimatedHours)}` : `${progress.completed} / ${progress.total} steps`}</Box></Box>
      <Typography component="h3" variant="inherit"><MuiLink component={RouterLink} underline="none" to={'?project=' + project.id}>{project.title}</MuiLink></Typography><Typography component="p" variant="inherit">{project.goal || 'Add a goal to define what you want to build and learn.'}</Typography>
      {!backlog && !completed && <LinearProgress variant="determinate" className="pj-progress" aria-label={project.title + " milestones"} value={progress.percent} />}
      {progress.total > 0 ? <Box className="pj-next-milestones">
        <Typography component="small" variant="inherit">{completed ? `${progress.completed} of ${progress.total} milestones checked` : backlog ? `Planned milestones (${progress.total})` : 'Next milestones'}</Typography>
        {!completed && steps?.map(step => <Box className={`pj-preview-step ${step.completed ? 'pj-preview-done' : ''}`} key={step.id}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{step.completed ? 'check_circle' : 'radio_button_unchecked'}</MuiIcon><Box component="span">{step.title}</Box></Box>)}
        {!completed && !backlog && !steps?.length && <Typography component="small" variant="inherit">All milestones checked. Ready to ship?</Typography>}
        {completed && <Box component="span" className="pj-mono pj-green">{progress.percent}%</Box>}
      </Box> : <MuiLink component={RouterLink} underline="none" className="pj-next-milestones pj-empty-steps" to={'?project=' + project.id}>Add your first milestone <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiLink>}
      <Box className="pj-repo-line"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{repo ? 'code' : 'link_off'}</MuiIcon>{safeURL(project.url) ? <MuiLink underline="none" href={project.url} target="_blank" rel="noopener noreferrer">{repo || 'Project evidence'}</MuiLink> : <Box component="span">No repo linked yet</Box>}<Box component="span">{backlog ? project.difficulty : project.hoursLogged ? `${hoursLabel(project.hoursLogged)} logged` : ''}</Box></Box>
      <Box component="footer" className="pj-between"><MuiChip size="small" className="pj-status-tag" label={<> {project.status}</>} />{completed ? <MuiButton component={RouterLink} to={'?project=' + project.id} variant="outlined" size="small">View project <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiButton> : <MuiButton variant="contained" type="button" disabled={pending || save.pending} onClick={() => save.submit({
                  ...project,
                  status: backlog ? 'In progress' : 'Completed'
                })} size="small">{backlog ? 'Start building' : 'Mark completed'}</MuiButton>}</Box>
    </Card>;
          })}{!items.some(item => item.status === column) && <Typography component="p" variant="inherit" className="pj-column-empty">No projects here yet.</Typography>}</Box>) : items.map(project => {
          const progress = projectProgress(project);
          const repo = githubRepository(project.url);
          const backlog = project.status === 'Backlog';
          const completed = project.status === 'Completed';
          const remaining = project.milestones?.filter(item => !item.completed) ?? [];
          const checked = project.milestones?.filter(item => item.completed) ?? [];
          const steps = backlog ? project.milestones?.slice(0, 2) : progress.total >= 5 && checked.length ? [...checked.slice(-1), ...remaining.slice(0, 1)] : remaining.slice(0, 1);
          return <Card key={project.id} component="article" elevation={0} className={`pj-project ${project.status === "In progress" ? 'pj-active-project' : ''}`}>
      <Box className="pj-between pj-card-meta"><Box className="pj-chips">{project.techStack?.length > 0 && <MuiChip size="small" label={<> {project.techStack.join(' · ')}</>} />}{project.track && <MuiChip size="small" label={<> {project.track}</>} />}</Box>
        <Box component="span" className="pj-mono">{completed ? <MuiChip size="small" label={<> Shipped</>} color="success" /> : backlog ? `Est. ${hoursLabel(project.estimatedHours)}` : `${progress.completed} / ${progress.total} steps`}</Box></Box>
      <Typography component="h3" variant="inherit"><MuiLink component={RouterLink} underline="none" to={'?project=' + project.id}>{project.title}</MuiLink></Typography><Typography component="p" variant="inherit">{project.goal || 'Add a goal to define what you want to build and learn.'}</Typography>
      {!backlog && !completed && <LinearProgress variant="determinate" className="pj-progress" aria-label={project.title + " milestones"} value={progress.percent} />}
      {progress.total > 0 ? <Box className="pj-next-milestones">
        <Typography component="small" variant="inherit">{completed ? `${progress.completed} of ${progress.total} milestones checked` : backlog ? `Planned milestones (${progress.total})` : 'Next milestones'}</Typography>
        {!completed && steps?.map(step => <Box className={`pj-preview-step ${step.completed ? 'pj-preview-done' : ''}`} key={step.id}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{step.completed ? 'check_circle' : 'radio_button_unchecked'}</MuiIcon><Box component="span">{step.title}</Box></Box>)}
        {!completed && !backlog && !steps?.length && <Typography component="small" variant="inherit">All milestones checked. Ready to ship?</Typography>}
        {completed && <Box component="span" className="pj-mono pj-green">{progress.percent}%</Box>}
      </Box> : <MuiLink component={RouterLink} underline="none" className="pj-next-milestones pj-empty-steps" to={'?project=' + project.id}>Add your first milestone <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiLink>}
      <Box className="pj-repo-line"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{repo ? 'code' : 'link_off'}</MuiIcon>{safeURL(project.url) ? <MuiLink underline="none" href={project.url} target="_blank" rel="noopener noreferrer">{repo || 'Project evidence'}</MuiLink> : <Box component="span">No repo linked yet</Box>}<Box component="span">{backlog ? project.difficulty : project.hoursLogged ? `${hoursLabel(project.hoursLogged)} logged` : ''}</Box></Box>
      <Box component="footer" className="pj-between"><MuiChip size="small" className="pj-status-tag" label={<> {project.status}</>} />{completed ? <MuiButton component={RouterLink} to={'?project=' + project.id} variant="outlined" size="small">View project <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiButton> : <MuiButton variant="contained" type="button" disabled={pending || save.pending} onClick={() => save.submit({
                ...project,
                status: backlog ? 'In progress' : 'Completed'
              })} size="small">{backlog ? 'Start building' : 'Mark completed'}</MuiButton>}</Box>
    </Card>;
        })}</Box>
      <Box className="pj-phone-list">{[...items].sort((a, b) => ({
          'In progress': 0,
          Backlog: 1,
          Completed: 2
        })[a.status] - {
          'In progress': 0,
          Backlog: 1,
          Completed: 2
        }[b.status]).map(project => {
          const progress = projectProgress(project);
          const repo = githubRepository(project.url);
          const backlog = project.status === 'Backlog';
          const completed = project.status === 'Completed';
          const remaining = project.milestones?.filter(item => !item.completed) ?? [];
          const checked = project.milestones?.filter(item => item.completed) ?? [];
          const steps = backlog ? project.milestones?.slice(0, 2) : progress.total >= 5 && checked.length ? [...checked.slice(-1), ...remaining.slice(0, 1)] : remaining.slice(0, 1);
          return <Card key={project.id} component="article" elevation={0} className={`pj-project ${project.status === "In progress" ? 'pj-active-project' : ''}`}>
      <Box className="pj-between pj-card-meta"><Box className="pj-chips">{project.techStack?.length > 0 && <MuiChip size="small" label={<> {project.techStack.join(' · ')}</>} />}{project.track && <MuiChip size="small" label={<> {project.track}</>} />}</Box>
        <Box component="span" className="pj-mono">{completed ? <MuiChip size="small" label={<> Shipped</>} color="success" /> : backlog ? `Est. ${hoursLabel(project.estimatedHours)}` : `${progress.completed} / ${progress.total} steps`}</Box></Box>
      <Typography component="h3" variant="inherit"><MuiLink component={RouterLink} underline="none" to={'?project=' + project.id}>{project.title}</MuiLink></Typography><Typography component="p" variant="inherit">{project.goal || 'Add a goal to define what you want to build and learn.'}</Typography>
      {!backlog && !completed && <LinearProgress variant="determinate" className="pj-progress" aria-label={project.title + " milestones"} value={progress.percent} />}
      {progress.total > 0 ? <Box className="pj-next-milestones">
        <Typography component="small" variant="inherit">{completed ? `${progress.completed} of ${progress.total} milestones checked` : backlog ? `Planned milestones (${progress.total})` : 'Next milestones'}</Typography>
        {!completed && steps?.map(step => <Box className={`pj-preview-step ${step.completed ? 'pj-preview-done' : ''}`} key={step.id}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{step.completed ? 'check_circle' : 'radio_button_unchecked'}</MuiIcon><Box component="span">{step.title}</Box></Box>)}
        {!completed && !backlog && !steps?.length && <Typography component="small" variant="inherit">All milestones checked. Ready to ship?</Typography>}
        {completed && <Box component="span" className="pj-mono pj-green">{progress.percent}%</Box>}
      </Box> : <MuiLink component={RouterLink} underline="none" className="pj-next-milestones pj-empty-steps" to={'?project=' + project.id}>Add your first milestone <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiLink>}
      <Box className="pj-repo-line"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{repo ? 'code' : 'link_off'}</MuiIcon>{safeURL(project.url) ? <MuiLink underline="none" href={project.url} target="_blank" rel="noopener noreferrer">{repo || 'Project evidence'}</MuiLink> : <Box component="span">No repo linked yet</Box>}<Box component="span">{backlog ? project.difficulty : project.hoursLogged ? `${hoursLabel(project.hoursLogged)} logged` : ''}</Box></Box>
      <Box component="footer" className="pj-between"><MuiChip size="small" className="pj-status-tag" label={<> {project.status}</>} />{completed ? <MuiButton component={RouterLink} to={'?project=' + project.id} variant="outlined" size="small">View project <MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></MuiButton> : <MuiButton variant="contained" type="button" disabled={pending || save.pending} onClick={() => save.submit({
                ...project,
                status: backlog ? 'In progress' : 'Completed'
              })} size="small">{backlog ? 'Start building' : 'Mark completed'}</MuiButton>}</Box>
    </Card>;
        })}</Box>
    </>}
  </>;
}
function ProjectForm({
  project,
  template,
  onSaved,
  onCancel
}) {
  const {
    state,
    act,
    pending
  } = useApp();
  const form = useRef(null);
  useEffect(() => {
    const submit = () => form.current?.requestSubmit();
    window.addEventListener('projects-submit', submit);
    return () => window.removeEventListener('projects-submit', submit);
  }, []);
  const [draft, setDraft] = useState(() => projectItem(project ?? projectFromTemplate(template)));
  const [point, setPoint] = useState('');
  const [pointHours, setPointHours] = useState('');
  const [custom, setCustom] = useState(false);
  const [customStack, setCustomStack] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const change = (key, value) => setDraft(previous => ({
    ...previous,
    [key]: value
  }));
  const save = useSubmit(async () => {
    const result = await act({
      type: 'project',
      ...(project && {
        id: project.id
      }),
      item: projectItem(draft)
    }, {
      message: project ? 'Project updated.' : 'Project created.'
    });
    onSaved(result.id);
  });
  const add = () => {
    if (!point.trim() || !Number.isFinite(Number(pointHours)) || Number(pointHours) < 0 || Number(pointHours) > 1000 || draft.milestones.length >= 100) return;
    change('milestones', [...draft.milestones, {
      id: identity(),
      title: point.trim(),
      description: '',
      hours: Number(pointHours || 1),
      completed: false
    }]);
    setPoint('');
    setPointHours('');
  };
  const stackOptions = [...new Set([...popularStacks.slice(0, 5), ...draft.techStack])];
  return <Box component="form" ref={form} onSubmit={save.submit} className="pj-editor">
    <Box component="header" className="pj-heading pj-form-heading"><Box><Typography component="h1" variant="inherit"><Box component="span" className="pj-desktop">{project ? 'Edit your build project' : 'Create a build project'}</Box><Box component="span" className="pj-mobile">{project ? 'Edit project' : 'New project'}</Box></Typography><Typography component="p" variant="inherit">Define your project scope, tech stack, starting status, and milestone checklist before you start coding.</Typography></Box><Box className="pj-actions"><MuiButton variant="outlined" type="button" onClick={onCancel}>Cancel</MuiButton><MuiButton type="submit" disabled={pending || save.pending} variant="contained"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'check'}</MuiIcon>{save.pending ? 'Saving…' : project ? 'Save project' : 'Create project'}</MuiButton></Box></Box>
    {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}
    <Box className="pj-editor-grid"><Box className="pj-editor-main"><Paper component="section" elevation={0} className="pj-panel pj-basics" sx={{ "& > .MuiTextField-root": { mb: 2 } }}><Typography component="h2" variant="inherit" className="pj-desktop">Project basics</Typography><TextField required value={draft.title} onChange={event => change('title', event.target.value)} placeholder="What are you building?" slotProps={{
            htmlInput: {
              "maxLength": 120,
              "aria-label": "Project title"
            }
          }} label={"Project title"} fullWidth size="small" sx={{
            minWidth: 0
          }} />
      <TextField multiline rows={3} value={draft.goal} onChange={event => change('goal', event.target.value)} placeholder="What will it do, and what will you learn?" slotProps={{
            htmlInput: {
              "maxLength": 2000,
              "aria-label": "Summary & learning goal"
            }
          }} label={"Summary & learning goal"} fullWidth size="small" sx={{
            minWidth: 0
          }} />
      <Box className="pj-field"><Box component="span">Tech stack</Box><Box className="pj-stack-options">{stackOptions.map(item => <ToggleButton value="toggle" type="button" key={item} selected={draft.techStack.includes(item)} onClick={() => change('techStack', draft.techStack.includes(item) ? draft.techStack.filter(value => value !== item) : [...draft.techStack, item])}>{item}</ToggleButton>)}<MuiButton variant="outlined" type="button" onClick={() => setCustom(value => !value)}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'add'}</MuiIcon><Box component="span" className="pj-desktop">Custom</Box><Box component="span" className="pj-mobile">Add</Box></MuiButton></Box>
        {custom && <Box className="pj-row"><TextField placeholder="e.g. SQLite" value={customStack} onChange={event => setCustomStack(event.target.value)} slotProps={{
                htmlInput: {
                  "aria-label": "Custom tech stack",
                  "maxLength": 40
                }
              }} size="small" fullWidth={true} sx={{
                minWidth: 0
              }} /><MuiButton variant="outlined" type="button" disabled={!customStack.trim() || draft.techStack.length >= 16} onClick={() => {
                if (!draft.techStack.includes(customStack.trim())) change('techStack', [...draft.techStack, customStack.trim()]);
                setCustomStack('');
                setCustom(false);
              }}>Add stack</MuiButton></Box>}</Box>
    </Paper>
    <Paper component="section" elevation={0} className="pj-panel pj-form-milestones"><Box className="pj-between" sx={{ flexWrap: "wrap" }}><Box><Typography component="h2" variant="inherit">Milestones & points</Typography><Typography component="p" variant="inherit" className="pj-desktop">Add the exact steps you want to complete. You can add more points later.</Typography></Box><MuiButton variant="outlined" type="button" disabled={!draft.title.trim() || draft.milestones.length >= 100} onClick={() => {
              const steps = suggestedProjectSteps(draft);
              change('milestones', [...draft.milestones, ...steps].slice(0, 100));
              setSuggestion(steps.length ? 'Suggested steps added. Edit them to fit your scope.' : 'These suggested steps are already in your checklist.');
            }} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon> Suggest steps</MuiButton></Box>
      <Box className="pj-draft-steps">{draft.milestones.map((item, index) => <Box className="pj-draft-step" key={item.id}><Box component="span">{index + 1}.</Box><TextField required value={item.title} onChange={event => change('milestones', draft.milestones.map(step => step.id === item.id ? {
                ...step,
                title: event.target.value
              } : step))} slotProps={{
                htmlInput: {
                  "aria-label": `Milestone ${index + 1} title`,
                  "maxLength": 240
                }
              }} size="small" fullWidth={true} sx={{
                minWidth: 0
              }} /><TextField type="number" value={item.hours || ''} onChange={event => change('milestones', draft.milestones.map(step => step.id === item.id ? {
                ...step,
                hours: Number(event.target.value)
              } : step))} slotProps={{
                htmlInput: {
                  "aria-label": `Milestone ${index + 1} estimated hours`,
                  "min": "0",
                  "max": "1000",
                  "step": "0.1"
                }
              }} size="small" fullWidth={true} sx={{
                minWidth: 0
              }} /><MuiButton variant="outlined" type="button" aria-label={`Remove milestone ${index + 1}`} onClick={() => change('milestones', draft.milestones.filter(step => step.id !== item.id))}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'close'}</MuiIcon></MuiButton></Box>)}</Box>
      {!draft.milestones.length && <Typography component="p" variant="inherit" className="pj-muted">Break your build into small, testable steps.</Typography>}
      <Box className="pj-add-point" sx={{ "&&": { gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", "& > :first-child": { gridColumn: "1 / -1" }, "@media(min-width:1151px)": { gridTemplateColumns: "minmax(0,1fr) 96px auto", "& > :first-child": { gridColumn: "auto" } } } }}><TextField placeholder="Add another milestone point..." value={point} onChange={event => setPoint(event.target.value)} onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                add();
              }
            }} slotProps={{
              htmlInput: {
                "aria-label": "New milestone title",
                "maxLength": 240
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><TextField type="number" placeholder="Est. 1h" value={pointHours} onChange={event => setPointHours(event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "New milestone estimated hours",
                "min": "0",
                "max": "1000",
                "step": "0.1"
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><MuiButton variant="contained" type="button" aria-label="Add point" disabled={!point.trim() || draft.milestones.length >= 100 || Number(pointHours) < 0 || Number(pointHours) > 1000} onClick={add}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'add'}</MuiIcon><Box component="span" className="pj-desktop">Add point</Box><Box component="span" className="pj-mobile">Add</Box></MuiButton></Box>
      {suggestion && <Typography component="p" variant="inherit" role="status">{suggestion}</Typography>}
    </Paper>
    </Box><Box component="aside" className="pj-editor-aside">    <Paper component="section" elevation={0} className="pj-panel pj-placement"><Typography component="h2" variant="inherit" className="pj-desktop">Placement & track</Typography><Box className="pj-placement-fields" sx={{ "&&": { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,155px),1fr))" } }}><TextField value={draft.status} onChange={event => change('status', event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Starting column"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Starting column" size="small" fullWidth={true} select={true} className="pj-field" sx={{
              minWidth: 0
            }}>{projectStatuses.map(item => <option key={item}>{item}</option>)}</TextField><TextField value={draft.track} onChange={event => change('track', event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Skill track"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Skill track" size="small" fullWidth={true} select={true} className="pj-field" sx={{
              minWidth: 0
            }}>{projectTracks.map(item => <option key={item}>{item}</option>)}</TextField><TextField value={draft.difficulty} onChange={event => change('difficulty', event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Difficulty"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Difficulty" size="small" fullWidth={true} select={true} className="pj-field" sx={{
              minWidth: 0
            }}>{projectDifficulties.map(item => <option key={item}>{item}</option>)}</TextField><TextField type="number" value={draft.estimatedHours || ''} onChange={event => change('estimatedHours', Number(event.target.value))} placeholder="e.g. 5" slotProps={{
              htmlInput: {
                "min": "0",
                "max": "10000",
                "step": "0.1",
                "aria-label": "Est. hours"
              }
            }} label={"Est. hours"} fullWidth size="small" sx={{
              minWidth: 0
            }} /></Box>
      {state.enrollments.length > 0 && <TextField value={draft.planId} onChange={event => change('planId', event.target.value)} slotProps={{
            htmlInput: {
              "aria-label": "Link a learning plan (optional)"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} label="Link a learning plan (optional)" size="small" fullWidth={true} select={true} className="pj-field" sx={{
            minWidth: 0
          }}><option value="">No linked plan</option>{state.enrollments.map(item => <option key={item.id} value={item.id}>{item.plan.title}</option>)}</TextField>}
    </Paper>
    <Paper component="section" elevation={0} className="pj-panel pj-form-repo"><Typography component="h2" variant="inherit">GitHub repo (optional)</Typography><TextField type="url" placeholder="https://github.com/your-name/project" value={draft.url} onChange={event => change('url', event.target.value)} slotProps={{
            htmlInput: {
              "maxLength": 1000,
              "aria-label": "Repository or evidence URL"
            }
          }} label={"Repository or evidence URL"} fullWidth size="small" sx={{
            minWidth: 0
          }} /><Typography component="p" variant="inherit">You can also link a repository after creating the project.</Typography></Paper>
</Box>
    </Box><Box className="pj-mobile pj-create-footer"><MuiButton type="submit" disabled={pending || save.pending} variant="contained">{save.pending ? 'Saving…' : project ? 'Save project' : 'Create project'}</MuiButton></Box>
  </Box>;
}
function ProjectDetail({
  project,
  onBack,
  onEdit
}) {
  const {
    state,
    act,
    pending,
    confirm
  } = useApp();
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
  const save = useSubmit(change => act({
    type: 'project',
    id: project.id,
    item: {
      ...projectItem(project),
      ...change
    }
  }));
  const busy = pending || save.pending;
  const add = async () => {
    if (!point.trim()) return;
    const result = await save.submit({
      milestones: [...item.milestones, {
        id: identity(),
        title: point.trim(),
        description: '',
        hours: Number(hours),
        completed: false
      }]
    });
    if (result !== undefined) {
      setPoint('');
      setHours('');
    }
  };
  const linked = state.enrollments.find(entry => entry.id === item.planId);
  return <>
    <Box className="pj-detail-toolbar"><MuiButton variant="outlined" type="button" onClick={onBack}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_back'}</MuiIcon> Build Projects</MuiButton><Box className="pj-actions"><TextField value={item.status} disabled={busy} onChange={event => save.submit({
          status: event.target.value
        })} slotProps={{
          htmlInput: {
            "aria-label": "Project status"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Project status" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}>{projectStatuses.map(value => <option key={value}>{value}</option>)}</TextField>{item.status !== 'Completed' && <MuiButton variant="contained" type="button" disabled={busy} onClick={() => save.submit({
          status: item.status === 'Backlog' ? 'In progress' : 'Completed'
        })}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{item.status === 'Backlog' ? 'play_arrow' : 'check'}</MuiIcon>{item.status === 'Backlog' ? 'Start building' : 'Mark completed'}</MuiButton>}</Box></Box>
    <Paper component="section" elevation={0} className="pj-panel pj-project-summary"><Box className="pj-between"><Box className="pj-chips"><MuiChip size="small" label={<> {item.status}</>} /><MuiChip size="small" label={<> {item.track}</>} /><MuiChip size="small" label={<> {item.techStack.join(' · ') || 'Choose a tech stack'}</>} /><Box component="span" className="pj-muted">{item.difficulty} · Est. {hoursLabel(item.estimatedHours)}</Box><Box component="span" className="pj-mobile pj-summary-est">Est. {hoursLabel(item.estimatedHours)}</Box></Box><Box component="span" className="pj-mono">{stats.completed} / {stats.total} milestones</Box></Box><Typography component="h1" variant="inherit">{item.title}</Typography><Typography component="p" variant="inherit">{item.goal || 'Add a summary and learning goal for this build.'}</Typography><Box className="pj-mobile pj-phone-tech"><Box component="span">{item.techStack.join(' · ')}</Box><Box component="span">{stats.completed} / {stats.total} steps</Box></Box><LinearProgress variant="determinate" className="pj-progress" aria-label={item.title + " milestones"} value={projectProgress(item).percent} />{linked && <MuiLink component={RouterLink} underline="none" className="pj-linked-plan" to={'/app/plans?run=' + linked.id}>Linked to {linked.plan.title}</MuiLink>}<Box className="pj-mobile pj-phone-status"><Box component="span">Status</Box><TextField value={item.status} disabled={busy} onChange={event => save.submit({
          status: event.target.value
        })} slotProps={{
          htmlInput: {
            "aria-label": "Project status"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Project status" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}>{projectStatuses.map(value => <option key={value}>{value}</option>)}</TextField></Box></Paper>
    {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}{message && <Typography component="p" variant="inherit" role="status" className="pj-notice">{message}</Typography>}
    <Box className="pj-detail-grid"><Paper component="section" elevation={0} className="pj-panel pj-milestone-panel"><Box component="header" className="pj-desktop"><Typography component="h2" variant="inherit">Milestones & extra points</Typography><Typography component="p" variant="inherit">Break the build into clear steps. Add extra points, edge cases or stretch goals any time.</Typography></Box>
      <Box className="pj-add-milestone"><Box className="pj-between"><Typography component="h2" variant="inherit"><Box component="span" className="pj-desktop">Add a milestone or extra point</Box><Box component="span" className="pj-mobile">Add extra point</Box></Typography><MuiButton variant="outlined" type="button" onClick={() => {
              setPoint(suggestedProjectSteps(item)[0]?.title ?? 'Document one edge case and its expected behavior');
              setHours('1');
            }} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon> Suggest</MuiButton></Box><Box className="pj-add-point" sx={{ "&&": { gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", "& > :first-child": { gridColumn: "1 / -1" }, "@media(min-width:1151px)": { gridTemplateColumns: "minmax(0,1fr) 96px auto", "& > :first-child": { gridColumn: "auto" } } } }}><TextField value={point} onChange={event => setPoint(event.target.value)} placeholder="Add milestone or edge case..." slotProps={{
              htmlInput: {
                "aria-label": "Milestone or extra point",
                "maxLength": 240
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><TextField type="number" value={hours} onChange={event => setHours(event.target.value)} placeholder="Est. 1h" slotProps={{
              htmlInput: {
                "aria-label": "Milestone estimated hours",
                "min": "0",
                "max": "1000",
                "step": "0.1"
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><MuiButton variant="contained" type="button" disabled={busy || !point.trim() || item.milestones.length >= 100 || Number(hours) < 0 || Number(hours) > 1000} onClick={add}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'add'}</MuiIcon><Box component="span" className="pj-desktop">Add point</Box><Box component="span" className="pj-mobile">Add to milestones</Box></MuiButton></Box></Box>
      <Box className="pj-milestone-list"><Typography component="h2" variant="inherit" className="pj-mobile">Planned milestones</Typography>{item.milestones.map((step, index) => <FormControlLabel control={<Checkbox size="small" checked={step.completed} disabled={busy} onChange={event => save.submit({
            milestones: item.milestones.map(row => row.id === step.id ? {
              ...row,
              completed: event.target.checked
            } : row)
          })} slotProps={{
            input: {
              "aria-label": (step.completed ? 'Reopen ' : 'Complete ') + step.title
            }
          }} />} label={<><Box component="span"><Typography component="strong" variant="inherit">{index + 1}. {step.title}</Typography>{step.description && <Typography component="small" variant="inherit">{step.description}</Typography>}</Box><Typography component="small" variant="inherit" className="pj-mono">{hoursLabel(step.hours)}</Typography></>} sx={{
            m: 0,
            gap: 1,
            alignItems: "center"
          }} key={step.id} />)}{!item.milestones.length && <Typography component="p" variant="inherit" className="pj-muted">Add the first small step for this project.</Typography>}</Box>
    </Paper>
    <Box component="aside" className="pj-detail-aside"><Paper component="section" elevation={0} className="pj-panel"><Box className="pj-between"><Typography component="h2" variant="inherit">GitHub repository</Typography><Typography component="small" variant="inherit" className="pj-mono">{githubRepository(item.url) ? 'Linked' : 'Not linked'}</Typography></Box><Typography component="p" variant="inherit">Link your code to keep the build and its evidence together.</Typography>{safeURL(item.url) && <MuiLink underline="none" className="pj-evidence" href={item.url} target="_blank" rel="noopener noreferrer">{githubRepository(item.url) || 'Open project evidence'}<MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'open_in_new'}</MuiIcon></MuiLink>}<Box component="form" className="pj-row" onSubmit={event => {
            event.preventDefault();
            save.submit({
              url: repo
            }).then(result => {
              if (result) setMessage('Repository link saved.');
            });
          }}><TextField type="url" placeholder="https://github.com/your-name/repo" value={repo} onChange={event => setRepo(event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "GitHub repository or evidence URL",
                "maxLength": 1000
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><MuiButton type="submit" disabled={busy || repo === item.url} variant="contained">Link</MuiButton></Box></Paper>
      <Paper component="section" elevation={0} className="pj-panel"><Typography component="h2" variant="inherit">Build notes & scope</Typography><TextField multiline rows={4} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Capture scope, decisions and trade-offs..." slotProps={{
            htmlInput: {
              "maxLength": 6000,
              "aria-label": "Build notes"
            }
          }} label={"Build notes"} fullWidth size="small" sx={{
            minWidth: 0
          }} /><Box className="pj-right"><MuiButton variant="outlined" type="button" disabled={busy || notes === item.notes} onClick={() => save.submit({
              notes
            }).then(result => {
              if (result) setMessage('Build notes saved.');
            })}>Save notes</MuiButton></Box>
        <Accordion className="pj-more"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Learning reflection & build time</AccordionSummary><AccordionDetails sx={{
              p: 0
            }}><TextField multiline rows={3} value={reflection} onChange={event => setReflection(event.target.value)} slotProps={{
                htmlInput: {
                  "maxLength": 3000,
                  "aria-label": "Learning reflection"
                }
              }} label={"Learning reflection"} fullWidth size="small" sx={{
                minWidth: 0
              }} /><TextField type="number" value={logged} onChange={event => setLogged(Number(event.target.value))} slotProps={{
                htmlInput: {
                  "min": "0",
                  "max": "100000",
                  "step": "0.1",
                  "aria-label": "Total hours logged"
                }
              }} label={"Total hours logged"} fullWidth size="small" sx={{
                minWidth: 0
              }} /><MuiButton variant="outlined" type="button" disabled={busy} onClick={() => save.submit({
                reflection,
                hoursLogged: Number(logged)
              }).then(result => {
                if (result) setMessage('Reflection and build time saved.');
              })}>Save reflection & time</MuiButton></AccordionDetails></Accordion>
      </Paper>
      <Paper component="section" elevation={0} className="pj-panel"><Box className="pj-between"><Typography component="h2" variant="inherit">Linked references</Typography><MuiButton variant="outlined" type="button" aria-label="Add reference" onClick={() => setReference(value => !value)} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'add'}</MuiIcon></MuiButton></Box><Box className="pj-references">{item.references.map(ref => <Box className="pj-row" key={ref.id}><MuiLink underline="none" href={ref.url} target="_blank" rel="noopener noreferrer">{ref.title}<MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'open_in_new'}</MuiIcon></MuiLink><MuiButton variant="outlined" type="button" aria-label={'Remove reference ' + ref.title} disabled={busy} onClick={() => save.submit({
                references: item.references.filter(row => row.id !== ref.id)
              })}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'close'}</MuiIcon></MuiButton></Box>)}</Box>{!item.references.length && <Typography component="p" variant="inherit">Add a useful article, document or demo for this build.</Typography>}{reference && <Box component="form" className="pj-reference-form" onSubmit={async event => {
            event.preventDefault();
            const result = await save.submit({
              references: [...item.references, {
                id: identity(),
                title: refTitle.trim(),
                url: refURL.trim()
              }]
            });
            if (result) {
              setReference(false);
              setRefTitle('');
              setRefURL('');
            }
          }}><TextField required value={refTitle} onChange={event => setRefTitle(event.target.value)} slotProps={{
              htmlInput: {
                "maxLength": 150,
                "aria-label": "Reference title"
              }
            }} label={"Reference title"} fullWidth size="small" sx={{
              minWidth: 0
            }} /><TextField type="url" required value={refURL} onChange={event => setRefURL(event.target.value)} slotProps={{
              htmlInput: {
                "maxLength": 1000,
                "aria-label": "Reference URL"
              }
            }} label={"Reference URL"} fullWidth size="small" sx={{
              minWidth: 0
            }} /><MuiButton type="submit" disabled={busy || item.references.length >= 30} variant="outlined">Save reference</MuiButton></Box>}</Paper>
      <Box className="pj-management"><MuiButton variant="outlined" type="button" onClick={onEdit}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'edit'}</MuiIcon> Edit project</MuiButton><MuiButton variant="outlined" type="button" className="pj-danger" disabled={busy} onClick={async () => {
            if (await confirm('Delete this project and its milestone checklist?')) {
              await act({
                type: 'project-delete',
                id: project.id
              });
              onBack();
            }
          }} color="error"><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'delete'}</MuiIcon> Delete project</MuiButton></Box>
    </Box></Box>
  </>;
}
export default function ProjectsDesign() {
  const {
    state
  } = useApp();
  const [params, setParams] = useSearchParams();
  const selected = params.get('project') || params.get('edit');
  const project = state.projects.find(item => item.id === selected);
  useEffect(() => {
    const layout = document.querySelector('.layout');
    layout?.classList.add('projects-page');
    return () => layout?.classList.remove('projects-page');
  }, []);
  return <Box className="projects-design">{params.has('new') || params.has('edit') && project ? <ProjectForm key={params.get('edit') || 'new-' + params.get('template')} project={project} template={params.get('template')} onSaved={id => setParams({
      project: id
    })} onCancel={() => setParams(project ? {
      project: project.id
    } : {})} /> : selected ? project ? <ProjectDetail key={project.id} project={project} onBack={() => setParams({})} onEdit={() => setParams({
      edit: project.id
    })} /> : <Paper component="section" elevation={0} className="pj-panel pj-empty"><Typography component="h1" variant="inherit">Project not found</Typography><MuiButton variant="outlined" type="button" onClick={() => setParams({})}>Back to projects</MuiButton></Paper> : <ProjectBoard onNew={() => setParams({
      new: '1'
    })} onSuggest={() => setParams({
      suggest: '1'
    })} />}
    {params.has('suggest') && <MuiDialog open disablePortal onClose={() => setParams({})} slotProps={{
      paper: {
        className: "pj-dialog"
      }
    }} aria-labelledby="pj-template-title">
    <Box className="pj-between"><Typography component="h2" variant="inherit" id="pj-template-title">Choose a project to build</Typography><MuiButton variant="outlined" type="button" aria-label="Close suggestions" onClick={() => setParams({})}><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'close'}</MuiIcon></MuiButton></Box>
    <Typography component="p" variant="inherit">Start with a scoped idea, then edit the stack, milestones and estimates before creating your project.</Typography>
    <Box className="pj-template-list">{projectTemplates.map(project => <MuiButton type="button" key={project.id} onClick={() => (template => setParams({
          new: '1',
          template
        }))(project.id)}><Box className="pj-between"><Typography component="h3" variant="inherit">{project.title}</Typography><MuiIcon baseClassName="material-symbols-outlined" className="pj-icon" aria-hidden="true">{'arrow_forward'}</MuiIcon></Box><MuiChip size="small" label={<> {project.track}</>} /><Typography component="p" variant="inherit">{project.goal}</Typography><Typography component="small" variant="inherit">{project.milestones.length} milestones · {project.techStack.join(' · ')}</Typography></MuiButton>)}</Box>
  </MuiDialog>}
  </Box>;
}
