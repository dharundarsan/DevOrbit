import { Alert, Box, Button, Card, CardActions, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Icon, IconButton, Link, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useSearchParams, useNavigate } from 'react-router-dom';
import { libraryResources, resourceEntries } from '../shared/learning-library.js';
import { useApp } from './ui.jsx';
import AddLibraryResource from './library-add.jsx';
export default function LibraryDesign() {
  const {
      state,
      act,
      pending,
      confirm
    } = useApp(),
    navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mobile = useMediaQuery('(max-width:800px)');
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState('All'),
    [format, setFormat] = useState('All formats'),
    [sort, setSort] = useState('Recently studied'),
    [chapterFilter, setChapterFilter] = useState('all'),
    [entryKind, setEntryKind] = useState('Highlight'),
    [chapter, setChapter] = useState('General'),
    [body, setBody] = useState(''),
    [tags, setTags] = useState(''),
    [vault, setVault] = useState(true),
    [revision, setRevision] = useState(false),
    [editing, setEditing] = useState(null),
    [error, setError] = useState(''),
    [adding, setAdding] = useState(false);
  const all = libraryResources(state),
    resource = all.find(r => r.id === params.get('resource')),
    entries = resource ? resourceEntries(state, resource.id) : [],
    allEntries = state.libraryEntries ?? [];
  const highlights = allEntries.filter(e => e.kind === 'Highlight' && all.some(r => r.id === e.resourceId)),
    syncedHighlights = highlights.filter(e => e.vault);
  const chapters = [...new Set(['General', ...(resource?.chapters ?? []), ...entries.map(e => e.chapter)])];
  const run = async action => {
    try {
      setError('');
      return await act(action);
    } catch (e) {
      setError(e.message);
    }
  };
  const clear = () => {
    setBody('');
    setTags('');
    setEditing(null);
    setRevision(false);
  };
  const save = async () => {
    const result = await run({
      type: 'library-entry',
      ...(editing ? {
        id: editing
      } : {}),
      resourceId: resource.id,
      kind: entryKind,
      chapter,
      body,
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      vault,
      revision
    });
    if (result) clear();
  };
  const open = r => {
    setParams({
      resource: r.id
    });
    setQuery('');
    setChapterFilter('all');
    clear();
  };
  const filtered = all.filter(r => (status === 'All' || r.status === status) && (format === 'All formats' || r.type === format) && [r.title, r.author, r.type, ...(r.tags ?? []), ...resourceEntries(state, r.id).map(e => e.body + ' ' + e.tags.join(' '))].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === 'Most highlights' ? resourceEntries(state, b.id).length - resourceEntries(state, a.id).length : sort === 'Shortest read first' ? (a.minutes || Infinity) - (b.minutes || Infinity) : (resourceEntries(state, b.id)[0]?.updatedAt ?? '').localeCompare(resourceEntries(state, a.id)[0]?.updatedAt ?? ''));
  if (adding === true) return <AddLibraryResource onClose={() => setAdding(false)} />;
  return <Stack id="library-design" spacing={3}>
 {error && <Alert severity="error">{error}</Alert>}
 <Stack direction="row" sx={{
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 2,
      flexWrap: 'wrap'
    }}><Box><Typography variant="h4" component="h1">{resource ? (resource.id === 'curated-0' ? 'DDIA' : resource.title.split(' ').slice(0, 2).join(' ')) + ' Notes' : 'Learning library'}</Typography><Typography color="text.secondary">{resource ? entries.length + ' notes · ' + entries.filter(e => e.vault).length + ' in Vault' : 'Your books, resources, notes and highlights'}</Typography></Box>{resource ? <Link onClick={event => {
        event.preventDefault();
        setParams({});
        setQuery('');
        clear();
      }} href="/app/library">{mobile ? 'Back to Learning Library' : 'Back to Learning library'}</Link> : <Button variant="contained" onClick={() => setAdding(true)}>{mobile ? '+ Add' : 'Add resource'}</Button>}</Stack>
 <TextField label={resource ? 'Search notes' : 'Search resources'} value={query} onChange={e => setQuery(e.target.value)} fullWidth size="small" slotProps={{
      htmlInput: {
        "aria-label": resource ? 'Search notes' : 'Search resources'
      }
    }} sx={{
      minWidth: 0
    }} />
 {!resource ? <>
 <ToggleButtonGroup exclusive value={status} onChange={(_, v) => v !== null && setStatus(v)} aria-label="Resource status" sx={{
        '@media(max-width: 520px)': {
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 0.5,
          '& .MuiToggleButtonGroup-grouped.MuiToggleButton-root': {
            m: 0, border: 1, borderColor: 'divider', borderRadius: 1, px: 0.5
          }
        }
      }}>{['All', 'In progress', 'Not started', 'Completed'].map(v => <ToggleButton key={v} value={v}>{v === 'In progress' ? 'Reading now' : v === 'Not started' ? 'Queued' : v} ({v === 'All' ? all.length : all.filter(r => r.status === v).length})</ToggleButton>)}</ToggleButtonGroup>
 <Stack direction={{
        xs: 'column',
        sm: 'row'
      }} spacing={2}><TextField select label="Filter by format" size="small" value={format} onChange={e => setFormat(e.target.value)} sx={[{
          minWidth: 180
        }, {
          minWidth: 0
        }]} slotProps={{
          htmlInput: {
            "aria-label": "Filter by format"
          }
        }}>{['All formats', ...new Set(all.map(r => r.type))].map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField><TextField select label="Sort resources" size="small" value={sort} onChange={e => setSort(e.target.value)} sx={[{
          minWidth: 180
        }, {
          minWidth: 0
        }]} slotProps={{
          htmlInput: {
            "aria-label": "Sort resources"
          }
        }}>{['Recently studied', 'Most highlights', 'Shortest read first'].map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField></Stack>
 <Box sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0,1fr)',
          md: 'repeat(2,minmax(0,1fr))'
        },
        gap: 2
      }}>{filtered.map(r => {
          const notes = resourceEntries(state, r.id),
            synced = notes.filter(e => e.kind === 'Highlight' && e.vault).length;
          return <Card key={r.id} component="article" variant="outlined" aria-label={r.title} data-testid={'library-resource-' + r.id} sx={{
            minWidth: 0
          }}><CardContent><Stack spacing={2}><Stack direction="row" spacing={1}><Chip label={r.type} size="small" /><Chip label={r.status === 'In progress' ? 'Reading' : r.status === 'Completed' ? 'Completed' : 'Queued'} color={r.status === 'Completed' ? 'success' : 'default'} size="small" /></Stack><Typography component="h2" variant="h6">{r.title}</Typography><Typography color="text.secondary">{[r.author || r.type, r.length].filter(Boolean).join(' · ')}</Typography>{r.bookmark && <Typography>Bookmark: {r.bookmark}</Typography>}{synced > 0 && <Typography>{synced} {synced === 1 ? 'highlight' : 'highlights'} saved to Vault</Typography>}</Stack></CardContent><CardActions sx={{
              flexWrap: 'wrap',
              gap: 1
            }}>{r.status !== 'Completed' && <Button disabled={pending} onClick={() => run({
                type: 'resource',
                id: r.id,
                item: {
                  ...r,
                  status: 'Completed'
                }
              })}>Mark as completed</Button>}{r.status !== 'In progress' && <Button disabled={pending} onClick={() => run({
                type: 'resource',
                id: r.id,
                item: {
                  ...r,
                  status: 'In progress'
                }
              })}>{r.status === 'Completed' ? 'Mark as reading' : 'Start reading'}</Button>}<Button onClick={() => setAdding(r)}>Edit progress</Button><Button onClick={() => open(r)}>Notes ({notes.length})</Button>{r.url && <IconButton component="a" href={r.url} target="_blank" rel="noopener noreferrer" aria-label="Open resource"><Icon aria-hidden="true">open_in_new</Icon></IconButton>}</CardActions></Card>;
        })}</Box>
 {!filtered.length && <Typography>No resources match these filters.</Typography>}
 {highlights.length > 0 && <Card variant="outlined"><CardContent><Typography variant="h6">Daily recall</Typography><Typography>{highlights[0].body}</Typography>{syncedHighlights.length > 0 && <Typography>{syncedHighlights.length} highlights synced to Vault</Typography>}<Button component={RouterLink} to="/app/revision">Review in Smart Revision</Button></CardContent></Card>}
 </> : <>
 <Card component="section" variant="outlined" data-testid="library-resource-context"><CardContent><Typography component="h2" variant="h6">{resource.title}</Typography><Typography>{resource.author || resource.type} · Bookmark: {resource.bookmark || 'Not set'}</Typography><Typography>{entries.filter(e => e.vault).length} synced to Knowledge Vault · {entries.filter(e => e.revision).length} queued in Smart Revision</Typography></CardContent><CardActions sx={{
          flexWrap: 'wrap'
        }}>{resource.status !== 'Completed' && <Button disabled={pending} onClick={() => run({
            type: 'resource',
            id: resource.id,
            item: {
              ...resource,
              status: 'Completed'
            }
          })}>Mark as completed</Button>}{resource.status !== 'In progress' && <Button disabled={pending} onClick={() => run({
            type: 'resource',
            id: resource.id,
            item: {
              ...resource,
              status: 'In progress'
            }
          })}>{resource.status === 'Completed' ? 'Mark as reading' : 'Start reading'}</Button>}<Button onClick={() => setAdding(resource)}>Edit progress</Button><Button disabled={pending} onClick={() => run({
            type: 'library-sync',
            resourceId: resource.id
          })}>Sync all to Vault</Button></CardActions></Card>
 <Card variant="outlined"><CardContent><Stack component="form" id="composer" spacing={2} onSubmit={e => {
            e.preventDefault();
            save();
          }} onReset={e => {
            e.preventDefault();
            clear();
          }} onKeyDown={e => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}><Typography variant="h6">Capture a note or highlight</Typography><ToggleButtonGroup exclusive value={entryKind} aria-label="Entry type" onChange={(_, v) => v !== null && setEntryKind(v)}><ToggleButton value="Highlight">Highlight</ToggleButton><ToggleButton value="Note">Takeaway note</ToggleButton></ToggleButtonGroup><TextField select label="Chapter" size="small" value={chapter} onChange={e => setChapter(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Chapter"
              }
            }} sx={{
              minWidth: 0
            }}>{chapters.map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField><TextField id="note-body" multiline minRows={4} required label={mobile ? 'Note text' : 'Quote or key takeaway'} value={body} onChange={e => setBody(e.target.value)} slotProps={{
              htmlInput: {
                maxLength: 6000,
                'aria-label': mobile ? 'Note text' : 'Quote or key takeaway'
              }
            }} sx={{
              minWidth: 0
            }} /><TextField id="note-tags" label="Tags" value={tags} onChange={e => setTags(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Tags"
              }
            }} sx={{
              minWidth: 0
            }} /><FormControlLabel control={<Checkbox checked={vault} onChange={e => setVault(e.target.checked)} />} label="Sync to Knowledge Vault" /><FormControlLabel control={<Checkbox checked={revision} onChange={e => setRevision(e.target.checked)} slotProps={{
              input: {
                id: 'smart-revision-toggle'
              }
            }} />} label="Send to Smart Revision" /><Stack direction="row" spacing={1}><Button type="submit" variant="contained" disabled={pending}>Save note</Button><Button type="reset">Clear</Button></Stack></Stack></CardContent></Card>
 <ToggleButtonGroup exclusive value={chapterFilter} onChange={(_, v) => v !== null && setChapterFilter(v)} aria-label="Chapter filter" sx={{
        flexWrap: 'wrap'
      }}>{['all', ...chapters].map(v => <ToggleButton key={v} value={v}>{v === 'all' ? 'All chapters' : v} ({v === 'all' ? entries.length : entries.filter(e => e.chapter === v).length})</ToggleButton>)}</ToggleButtonGroup>
 {entries.filter(e => (chapterFilter === 'all' || e.chapter === chapterFilter) && [e.body, ...e.tags].join(' ').toLowerCase().includes(query.toLowerCase())).map(e => <Card key={e.id} component="article" variant="outlined"><CardContent><Stack spacing={1}><Chip label={e.chapter + ' · ' + e.kind} size="small" sx={{
              alignSelf: 'flex-start'
            }} /><Typography component={e.kind === 'Highlight' ? 'blockquote' : 'p'} sx={{
              m: 0,
              whiteSpace: 'pre-wrap'
            }}>{e.body}</Typography><Typography variant="caption">{new Date(e.updatedAt).toLocaleDateString()}</Typography><Stack direction="row" sx={{
              gap: 1,
              flexWrap: 'wrap'
            }}>{e.tags.map(tag => <Chip size="small" key={tag} label={'#' + tag} />)}</Stack></Stack></CardContent><CardActions sx={{
          flexWrap: 'wrap'
        }}><Button onClick={() => run({
            type: 'library-entry',
            ...e,
            vault: true
          })}>{e.vault ? 'Synced to Vault' : 'Sync to Vault'}</Button><Button onClick={() => run({
            type: 'library-entry',
            ...e,
            revision: true
          })}>{e.revision ? 'In Smart Revision' : 'Send to Smart Revision'}</Button><IconButton aria-label="Edit note" onClick={() => {
            setEditing(e.id);
            setEntryKind(e.kind);
            setChapter(e.chapter);
            setBody(e.body);
            setTags(e.tags.join(', '));
            setVault(e.vault);
            setRevision(e.revision);
            document.getElementById('composer')?.scrollIntoView();
            document.getElementById('note-body')?.focus();
          }}><Icon aria-hidden="true">edit</Icon></IconButton><IconButton aria-label="Delete note" onClick={async () => (await confirm('Delete this note and its synced copies?')) && run({
            type: 'library-entry-delete',
            id: e.id
          })}><Icon aria-hidden="true">delete</Icon></IconButton></CardActions></Card>)}
 {!entries.length && <Typography>No notes yet. Capture your first highlight above.</Typography>}
 </>}
 <Dialog open={Boolean(adding && adding !== true)} onClose={() => setAdding(false)} fullWidth aria-labelledby="library-progress-title"><Box component="form" onSubmit={async e => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        const result = await run({
          type: 'resource',
          id: adding.id,
          item: {
            ...adding,
            ...fields,
            chapters: fields.chapters.split(',').map(v => v.trim()).filter(Boolean)
          }
        });
        if (result) setAdding(false);
      }}><DialogTitle id="library-progress-title">Reading progress</DialogTitle><DialogContent><Stack spacing={2} sx={{
            pt: 1
          }}>{['title', 'author', 'type', 'url', 'bookmark', 'chapters'].map(field => <TextField key={field} name={field} label={field} required={['title', 'type'].includes(field)} defaultValue={Array.isArray(adding?.[field]) ? adding[field].join(', ') : adding?.[field] || ''} slotProps={{
              htmlInput: {
                'aria-label': field
              }
            }} sx={{
              minWidth: 0
            }} />)}<TextField select name="status" label="Status" value={adding?.status || 'Not started'} slotProps={{
              htmlInput: {
                "aria-label": "Status"
              }
            }} onChange={event => setAdding(previous => ({
              ...previous,
              status: event.target.value
            }))} sx={{
              minWidth: 0
            }}>{['Not started', 'In progress', 'Completed'].map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField></Stack></DialogContent><DialogActions><Button onClick={() => setAdding(false)}>Cancel</Button><Button type="submit" disabled={pending}>Save resource</Button></DialogActions></Box></Dialog>
 </Stack>;
}
