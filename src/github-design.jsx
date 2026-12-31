import { Chip as MuiChip, Dialog as MuiDialog, Alert, Box, IconButton, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Paper, Typography, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useEffect, useState } from 'react';
import { useApp, useRemote } from './ui.jsx';
import SaveRepository from './save-repository.jsx';
import { githubSuggestions, githubTopics, githubQueries, radarViews, radarList, radarStatus, radarDate, growthText, followsRepo, followAction } from '../shared/github-explore.js';
import './github-design.css';
export default function GithubDesign() {
  const {
    state, user,
    act,
    simple,
    pending,
    confirm
  } = useApp();
  const [tab, setTab] = useState('discover'),
    [text, setText] = useState(''),
    [language, setLanguage] = useState(''),
    [topic, setTopic] = useState(0),
    [sort, setSort] = useState('stars'),
    [filter, setFilter] = useState(''),
    [request, setRequest] = useState(null),
    [edit, setEdit] = useState(null),
    [creating, setCreating] = useState(false),
    [name, setName] = useState(''),
    [error, setError] = useState('');
  const [view, setView] = useState('relevant');
  const radar = tab === 'radar';
  const radarRemote = useRemote(radar ? '/github/radar' : null, { revision: user?.id });
  const searchRemote = useRemote(request);
  const remote = radar ? radarRemote : searchRemote;
  useEffect(() => {
    const layout = document.querySelector('.layout');
    layout?.classList.add('github-design-page');
    return () => layout?.classList.remove('github-design-page');
  }, []);
  const collections = state.repoCollections ?? [],
    pins = state.pinnedRepos ?? [];
  const members = repo => collections.filter(c => c.repos.includes(repo)).map(c => c.name);
  const search = (q = text, l = language, s = sort) => {
    const path = '/github?' + new URLSearchParams({
      q: q.trim() || githubQueries[topic],
      language: l,
      sort: s
    });
    if (path === request) remote.refresh();else setRequest(path);
  };
  const shown = radar ? radarList(remote.data?.items ?? [], state, view) : tab === 'saved' ? (collections.find(c => c.name === filter)?.repos ?? state.repos).filter(n => n.toLowerCase().includes(text.toLowerCase())).slice().sort((a, b) => Number(pins.includes(b)) - Number(pins.includes(a))).map(n => remote.data?.items.find(r => r.name === n) ?? githubSuggestions.find(r => r.name === n) ?? {
    name: n,
    title: n.split('/')[1]
  }) : remote.data?.items ?? githubSuggestions;
  return <Box className="github-design"><Box component="header" className="gx-heading"><Box><Typography component="h1" variant="inherit">GitHub Explore</Typography><Typography component="p" variant="inherit">{radar ? 'Open Source Radar tracks public projects and their latest stable releases.' : tab === 'discover' ? 'Discover high-signal open-source codebases and save repos into study collections.' : 'Organize saved repositories into study collections and pin priority codebases.'}</Typography></Box><ToggleButtonGroup component="nav" aria-label="Repository views" exclusive={true} value={tab} onChange={(_, value) => {
        if (value !== null) {
          setTab(value);
          setText("");
        }
      }}><ToggleButton type="button" onClick={() => {
          setTab('discover');
          setText('');
        }} selected={tab === "discover"} value="discover">Discover</ToggleButton><ToggleButton type="button" value="radar">Radar</ToggleButton><ToggleButton type="button" onClick={() => {
          setTab('saved');
          setText('');
        }} selected={tab === "saved"} value="saved">Saved & Collections ({state.repos.length})</ToggleButton></ToggleButtonGroup></Box>
 <Box component="section" className="gx-toolbar" sx={{
    "& form": { display: "flex", gap: 1.5, alignItems: "center" },
    "@media(max-width:1050px)": {
      "& form": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", rowGap: 2 },
      "& form > .MuiTextField-root:first-of-type, & form > button": { gridColumn: "1 / -1" },
      "& .gx-topics": { flexWrap: "wrap" },
      "& .gx-topics .MuiToggleButton-root": { flexGrow: 1, px: 1 }
    },
    "@media(max-width:359px)": { "& form": { gridTemplateColumns: "minmax(0,1fr)" } }
  }}>{radar ? <>
        <Box className="gx-between gx-wrap">
          <Typography variant="h6" component="h2">Open Source Radar</Typography>
          <MuiButton onClick={remote.refresh} disabled={remote.loading}>Refresh</MuiButton>
        </Box>
        <Box className="gx-topics" sx={{ flexWrap: 'wrap', my: 1 }}>
          {radarViews.map(([id, title]) => <ToggleButton key={id} value={id} selected={view === id}
            onClick={() => setView(id)}>{title}</ToggleButton>)}
        </Box>
        <Typography variant="body2" color="text.secondary">{radarStatus(remote.data)}</Typography>
        <Typography variant="body2" color="text.secondary">{view === 'following'
          ? user ? 'Follow public projects to check releases on scheduled syncs.' : 'Guest follows stay on this device. Sign in for background checks outside the shared list.'
          : 'Growth compares observed star counts. Intervals may vary with sync time.'}</Typography>
      </> : tab === 'discover' ? <><Box component="form" onSubmit={e => {
          e.preventDefault();
          search();
        }}><TextField value={text} onChange={e => setText(e.target.value)} placeholder="Search by repo, architecture, or topic (e.g. raft, agent, compiler)" slotProps={{
            htmlInput: {
              "aria-label": "Search GitHub repositories"
            }
          }} label="Search GitHub repositories" fullWidth size="small" sx={{
            minWidth: 0
          }} /><TextField value={language} onChange={e => {
            setLanguage(e.target.value);
            search(text, e.target.value);
          }} slotProps={{
            htmlInput: {
              "aria-label": "Language"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} label="Language" size="small" fullWidth={true} select={true} sx={{
            minWidth: 0
          }}>{['', 'Go', 'Python', 'Rust', 'TypeScript', 'JavaScript', 'Java', 'C++'].map(l => <option key={l} value={l}>{l || 'All languages'}</option>)}</TextField><TextField value={sort} onChange={e => {
            setSort(e.target.value);
            search(text, language, e.target.value);
          }} slotProps={{
            htmlInput: {
              "aria-label": "Sort repositories"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} label="Sort repositories" size="small" fullWidth={true} select={true} sx={{
            minWidth: 0
          }}><option value="stars">Most stars</option><option value="updated">Recently updated</option></TextField><MuiButton variant="contained" type="submit" sx={{ flexShrink: 0 }}>Search</MuiButton></Box><Box className="gx-topics">{githubTopics.map((t, i) => <ToggleButton type="button" sx={{ flexShrink: 0, whiteSpace: "nowrap" }} key={t} onClick={() => {
            setTopic(i);
            search(githubQueries[i]);
          }} selected={topic === i} value={i}>{t}</ToggleButton>)}</Box></> : <Box className="gx-between gx-wrap"><Box className="gx-topics">{[{
            name: '',
            repos: state.repos
          }, ...collections].map(c => <ToggleButton type="button" sx={{ flexShrink: 0 }} key={c.name} onClick={() => setFilter(c.name)} selected={filter === c.name} value={c.name}>{c.name || 'All saved'} ({c.repos.length})</ToggleButton>)}</Box><TextField value={text} onChange={e => setText(e.target.value)} placeholder="Filter saved repos…" slotProps={{
          htmlInput: {
            "aria-label": "Filter saved repos"
          }
        }} label="Filter saved repos" fullWidth size="small" sx={{
          minWidth: 0
        }} /><MuiButton type="button" onClick={() => setCreating(true)} variant="contained"><MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'add'}</MuiIcon>New collection</MuiButton></Box>}</Box>
 {remote.error ? <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert> : null}{remote.loading && <Typography component="p" variant="inherit" role="status">{radar ? 'Loading Radar…' : 'Searching GitHub…'}</Typography>}<Box className={'gx-body ' + (tab !== 'discover' ? 'gx-saved' : '')}><Box className="gx-grid">{shown.map(repo => <Paper component="article" elevation={0} className={'gx-card ' + (pins.includes(repo.name) ? 'gx-pinned' : '')} key={repo.name}><Box className="gx-between"><Box component="span" className="gx-mono">{repo.name.replace('/', ' / ')}</Box>{pins.includes(repo.name) && <MuiChip size="small" className="selected" label={<> Pinned</>} />}</Box><Typography component="h2" variant="inherit">{repo.title || repo.name.split('/')[1]}</Typography>{repo.description && <Typography component="p" variant="inherit">{repo.description}</Typography>}<Box className="gx-stats">{Number.isFinite(repo.stars) && <Box component="span"><MuiIcon aria-hidden="true" sx={{
                fontSize: 13
              }}>{'star_outline'}</MuiIcon>{Intl.NumberFormat('en', {
                notation: 'compact'
              }).format(repo.stars)}</Box>}{repo.language && <MuiChip size="small" label={<> {repo.language}</>} />}</Box>
          {radar && <Box sx={{ my: 1, display: 'grid', gap: 0.65, overflowWrap: 'anywhere' }}>
            <Typography variant="body2" color="primary" fontWeight={600}>{growthText(repo)}</Typography>
            <Typography variant="caption">{[repo.match && 'Matches ' + repo.match, repo.archived && 'Archived',
              repo.forks != null && repo.forks + ' forks', repo.license, repo.updatedAt && 'Pushed ' + radarDate(repo.updatedAt)].filter(Boolean).join(' · ')}</Typography>
            {repo.observedAt && <Typography variant="caption" color="text.secondary">{repo.cached && 'Cached · '}Observed {new Date(repo.observedAt).toLocaleString()}</Typography>}
            {repo.release && <MuiLink href={repo.release.url} target="_blank" rel="noopener noreferrer">
              Release {repo.release.tag} · {radarDate(repo.release.publishedAt)}</MuiLink>}
            {repo.releaseCheckedAt && <Typography variant="caption" color="text.secondary">
              {repo.release ? 'Checked ' : 'No stable release as of '}{radarDate(repo.releaseCheckedAt)}</Typography>}
          </Box>}
          {repo.id && tab !== 'saved' && <MuiButton size="small" sx={{ alignSelf: 'flex-start' }} disabled={pending}
            aria-label={(followsRepo(state, repo) ? 'Unfollow ' : 'Follow ') + repo.name}
            onClick={() => simple(followAction(state, repo))}>{followsRepo(state, repo) ? 'Unfollow' : 'Follow releases'}</MuiButton>}
          {tab === 'saved' && state.repoStudyNotes?.find(n => n.name === repo.name)?.note && <MuiButton type="button" className="gx-focus" onClick={() => setEdit(repo.name)}>{state.repoStudyNotes.find(n => n.name === repo.name).note}</MuiButton>}{repo.focus && tab === 'discover' && <Box className="gx-focus"><MuiIcon aria-hidden="true" sx={{
              fontSize: 14
            }}>{'menu_book'}</MuiIcon>Study focus: {repo.focus}</Box>}<Box component="footer">{tab === 'saved' ? <><ToggleButton type="button" aria-label={(pins.includes(repo.name) ? 'Unpin ' : 'Pin ') + repo.name} onClick={() => simple({
                type: 'repo-pin',
                name: repo.name,
                pinned: !pins.includes(repo.name)
              })} selected={pins.includes(repo.name)} value={repo.name}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 13
                }}>{'push_pin'}</MuiIcon>{pins.includes(repo.name) ? 'Pinned' : 'Pin'}</ToggleButton><MuiButton type="button" onClick={() => setEdit(repo.name)}>{members(repo.name).join(', ') || 'Collections'}</MuiButton></> : <MuiButton type="button" className="gx-save" aria-label={'Save ' + repo.name} onClick={() => setEdit(repo.name)}><MuiIcon aria-hidden="true" sx={{
                fontSize: 13
              }}>{'bookmark_border'}</MuiIcon>{state.repos.includes(repo.name) ? 'Saved' : 'Save'}</MuiButton>}<MuiLink underline="none" className="gx-open" href={'https://github.com/' + repo.name} target="_blank" rel="noopener noreferrer" aria-label={'Open ' + repo.name}><MuiIcon aria-hidden="true" sx={{
                fontSize: 15
              }}>{'open_in_new'}</MuiIcon></MuiLink>{tab === 'saved' && <IconButton type="button" aria-label={'Remove ' + repo.name} onClick={async () => (await confirm('Remove this repository from saved collections?')) && simple({
              type: 'repo',
              name: repo.name,
              saved: false
            })}><MuiIcon aria-hidden="true" sx={{
                fontSize: 14
              }}>{'delete_outline'}</MuiIcon></IconButton>}</Box></Paper>)}{!shown.length && !remote.loading && !remote.error && <Typography component="p" variant="inherit">{!radar ? 'No repositories found. Try another search or save a repository.' :
          view === 'following' ? 'Follow a project in Discover or Radar to see it here.' : view === 'relevant' ? 'No observations available yet.' : 'No comparable snapshots yet. Check back after the next observation window.'}</Typography>}</Box>{tab === 'discover' && <Box component="aside" className="gx-card"><Box className="gx-between"><Typography component="h3" variant="inherit">Saved collections</Typography><Box component="span" className="gx-mono">{state.repos.length} repos</Box></Box>{state.repos.slice(0, 5).map(repo => <MuiButton type="button" className="gx-mini" key={repo} onClick={() => setEdit(repo)}><Box component="span">{repo}</Box><Typography component="small" variant="inherit">{members(repo).join(' · ') || 'Uncategorized'}{pins.includes(repo) && ' · Pinned'}</Typography></MuiButton>)}{!state.repos.length && <Typography component="p" variant="inherit">Save repositories to build your study collection.</Typography>}<MuiButton type="button" onClick={() => setCreating(true)}><MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'add'}</MuiIcon>New collection</MuiButton></Box>}</Box>
 {edit && <SaveRepository name={edit} saved={state.repos.includes(edit)} pinned={pins.includes(edit)} collections={collections} memberships={members(edit)} onClose={() => setEdit(null)} />}
 {creating && <MuiDialog open disablePortal onClose={() => setCreating(false)} slotProps={{
      paper: {
        "aria-label": "New collection",
        className: "gx-modal"
      }
    }} aria-labelledby="github-collection-title"><Box component="form" onSubmit={async e => {
        e.preventDefault();
        try {
          await act({
            type: 'repo-collection',
            name
          });
          setCreating(false);
          setName('');
          setError('');
        } catch (e) {
          setError(e.message);
        }
      }}><Typography component="h2" variant="inherit" id="github-collection-title">New collection</Typography><TextField required value={name} onChange={e => setName(e.target.value)} autoFocus slotProps={{
          htmlInput: {
            "aria-label": "Collection name",
            "maxLength": 60
          }
        }} size="small" fullWidth={true} sx={{
          minWidth: 0
        }} />{error ? <Alert severity="error" className="error">{error}</Alert> : null}<MuiButton type="button" onClick={() => setCreating(false)}>Cancel</MuiButton><MuiButton type="submit" disabled={pending} variant="contained">Create collection</MuiButton></Box></MuiDialog>}</Box>;
}
