import { Chip as MuiChip, Alert, Box, FormLabel, IconButton, Button as MuiButton, Icon as MuiIcon, ToggleButton, Typography, TextField, FormControl } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { api, useApp, useRemote } from './ui.jsx';
import { blankResource, readingStatuses, resourceDraftItem, resourceFormats, savedResourceImports } from '../shared/learning-library.js';
import './library-add.css';
const icons = ["menu_book", "description", "description", "videocam"];
export default function AddLibraryResource({
  onClose
}) {
  const {
      state,
      user,
      act,
      pending
    } = useApp(),
    [form, setForm] = useState(blankResource),
    [error, setError] = useState(''),
    [fetching, setFetching] = useState(false);
  const request = useRef(null);
  const remote = useRemote(user ? '/library/imports' : null, {
      revision: user?.id
    }),
    imports = user ? remote.data?.items ?? [] : savedResourceImports(state);
  useEffect(() => () => request.current?.abort(), []);
  const change = (key, value) => {
    if (key === 'url') {
      request.current?.abort();
      setFetching(false);
    }
    setForm(f => ({
      ...f,
      [key]: value
    }));
  };
  const fetchDetails = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const before = {
      ...form
    };
    setFetching(true);
    setError('');
    try {
      const data = await api('/library/metadata?url=' + encodeURIComponent(form.url), {
        signal: controller.signal
      });
      if (!controller.signal.aborted) setForm(f => ({
        ...f,
        ...Object.fromEntries(Object.entries(data).filter(([key, value]) => ['title', 'author', 'type'].includes(key) && value && f[key] === before[key]))
      }));
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (request.current === controller) setFetching(false);
    }
  };
  const save = async e => {
    e?.preventDefault();
    if (pending) return;
    setError('');
    try {
      await act({
        type: 'resource',
        item: resourceDraftItem(form)
      });
      onClose();
    } catch (e) {
      setError(e.message);
    }
  };
  const importItem = item => {
    request.current?.abort();
    setFetching(false);
    setForm({
      ...blankResource(),
      ...Object.fromEntries(['title', 'author', 'url', 'type'].map(key => [key, item[key] || '']))
    });
    setError('');
  };
  return <Box component="section" className="library-add" aria-label="Add resource to library">
  <Box component="header" className="la-heading"><IconButton type="button" className="la-mobile-back" onClick={onClose} aria-label="Back to library"><MuiIcon aria-hidden="true" sx={{
          fontSize: 20
        }}>{'arrow_back'}</MuiIcon></IconButton><Box><Typography component="h1" variant="inherit">Add resource <Box component="span">to library</Box></Typography><Typography component="p" variant="inherit">Save a book, engineering paper, or documentation link to track your reading progress and capture notes.</Typography></Box><MuiButton type="submit" className="la-mobile-save" form="library-add-form" disabled={pending} variant="contained" sx={{
        ml: "auto"
      }}>Save</MuiButton></Box>
  <Box className="la-layout" sx={{ "&.la-layout": { "@media(max-width:1050px)": { gridTemplateColumns: "minmax(0,1fr)" } } }}><Box component="form" id="library-add-form" className="la-form" onSubmit={save}>
   <FormControl component="fieldset" className="la-formats"><FormLabel component="legend"><Box component="span" className="la-label-wide">Resource format</Box><Box component="span" className="la-label-short">Format</Box></FormLabel><Box sx={{ "&&": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))" } }}>{resourceFormats.map((format, i) => {
              const Icon = icons[i];
              return <ToggleButton value="toggle" selected={form.type === format} type="button" key={format} onClick={() => change('type', format)}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{Icon}</MuiIcon><Box component="span" className="la-format-full">{format}</Box><Box component="span" className="la-format-short">{['Book', 'Docs', 'Paper', 'Video'][i]}</Box></ToggleButton>;
            })}</Box></FormControl>
   <Box className="la-autofill"><FormLabel component="label" htmlFor="library-url">Paste URL to auto-fill <Box component="span">(optional)</Box></FormLabel><Box><TextField id="library-url" type="url" placeholder="https://..." value={form.url} onChange={e => change('url', e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Resource URL",
                "maxLength": 1000
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><MuiButton type="button" disabled={fetching || !form.url.trim()} onClick={fetchDetails}><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'download'}</MuiIcon>{fetching ? 'Fetching…' : 'Fetch'}</MuiButton></Box></Box>
   <Box className="la-details" sx={{ "&.la-details": { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,215px),1fr))" } }}>{<TextField name={'title'} value={form['title']} required={'title' === 'title'} type={'title' === 'url' ? 'url' : 'text'} placeholder={'e.g. Designing Data-Intensive Applications'} onChange={e => change('title', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": 'Title',
              "maxLength": 150
            }
          }} label={'title' === 'length' ? <><Box component="span" className="la-label-wide">{'Title'}</Box><Box component="span" className="la-label-short">Length</Box></> : 'Title'} fullWidth size="small" sx={{
            minWidth: 0
          }} />}{<TextField name={'author'} value={form['author']} required={'author' === 'title'} type={'author' === 'url' ? 'url' : 'text'} placeholder={'e.g. Martin Kleppmann'} onChange={e => change('author', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": 'Author or source',
              "maxLength": 150
            }
          }} label={'author' === 'length' ? <><Box component="span" className="la-label-wide">{'Author or source'}</Box><Box component="span" className="la-label-short">Length</Box></> : 'Author or source'} fullWidth size="small" sx={{
            minWidth: 0
          }} />}{<TextField name={'length'} value={form['length']} required={'length' === 'title'} type={'length' === 'url' ? 'url' : 'text'} placeholder={'e.g. 12 chapters or ~4 hrs'} onChange={e => change('length', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": 'Length (chapters or est. time)',
              "maxLength": 100
            }
          }} label={'length' === 'length' ? <><Box component="span" className="la-label-wide">{'Length (chapters or est. time)'}</Box><Box component="span" className="la-label-short">Length</Box></> : 'Length (chapters or est. time)'} fullWidth size="small" sx={{
            minWidth: 0
          }} />}<TextField value={form.status} onChange={e => change('status', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": "Reading status"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} label="Reading status" size="small" fullWidth={true} select={true} className="la-field la-status" sx={{
            minWidth: 0
          }}>{Object.entries(readingStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</TextField>{<TextField name={'bookmark'} value={form['bookmark']} required={'bookmark' === 'title'} type={'bookmark' === 'url' ? 'url' : 'text'} placeholder={'e.g. Ch. 1: Storage Engines'} onChange={e => change('bookmark', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": 'Starting chapter / bookmark',
              "maxLength": 150
            }
          }} label={'bookmark' === 'length' ? <><Box component="span" className="la-label-wide">{'Starting chapter / bookmark'}</Box><Box component="span" className="la-label-short">Length</Box></> : 'Starting chapter / bookmark'} fullWidth size="small" sx={{
            minWidth: 0
          }} />}{<TextField name={'tags'} value={form['tags']} required={'tags' === 'title'} type={'tags' === 'url' ? 'url' : 'text'} placeholder={'e.g. system-design, storage, networking'} onChange={e => change('tags', e.target.value)} slotProps={{
            htmlInput: {
              "aria-label": 'Topic tags',
              "maxLength": 1200
            }
          }} label={'tags' === 'length' ? <><Box component="span" className="la-label-wide">{'Topic tags'}</Box><Box component="span" className="la-label-short">Length</Box></> : 'Topic tags'} fullWidth size="small" sx={{
            minWidth: 0
          }} />}<Typography component="p" variant="inherit" className="la-tag-help">Separate tags with commas.</Typography></Box>
   {error && <Alert severity="error" className="la-error">{error}</Alert>}
   <Box component="footer" className="la-actions"><MuiButton type="button" onClick={onClose}>Cancel</MuiButton><MuiButton type="submit" disabled={pending} variant="contained"><MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'add'}</MuiIcon>{pending ? 'Adding…' : 'Add to library'}</MuiButton></Box>
  </Box>
  <Box component="aside" className="la-aside"><Box component="section" className="la-preview"><Typography component="h2" variant="inherit">Library card preview</Typography><Box component="article"><Box><Box component="span" className="la-preview-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 20
                }}>{'menu_book'}</MuiIcon></Box><Box component="span">{form.type}</Box><MuiChip size="small" className="la-preview-status" label={<> {form.status === 'Not started' ? 'Queued' : form.status === 'In progress' ? 'Reading' : 'Completed'}</>} /></Box><Typography component="h3" variant="inherit">{form.title.trim() || 'Your resource title'}</Typography><Typography component="p" variant="inherit">{[form.author.trim() || 'Author or source', form.length.trim()].filter(Boolean).join(' · ')}</Typography>{form.bookmark && <Typography component="p" variant="inherit">{form.bookmark}</Typography>}</Box></Box>
  <Box component="section" className="la-imports"><Box component="header"><Typography component="h2" variant="inherit"><Box component="span" className="la-label-wide">Quick import from DevOrbit</Box><Box component="span" className="la-label-short">Import from saved</Box></Typography><Box component="span" className="la-label-wide">Saved items</Box></Box><Typography component="p" variant="inherit">Start from something you already saved in Feed or GitHub.</Typography>{remote.loading && <Typography component="p" variant="inherit" role="status">Loading saved items…</Typography>}{remote.error && <Alert severity="error"><Typography component="p" variant="inherit">{remote.error}</Typography><MuiButton type="button" onClick={remote.refresh} sx={{
              width: "100%",
              justifyContent: "flex-start",
              textAlign: "left",
              mt: 1.25,
              p: 1.5
            }}>Retry</MuiButton></Alert>}{!remote.loading && !remote.error && !imports.length && <Typography component="p" variant="inherit">Your saved Feed articles and GitHub repositories will appear here.</Typography>}{imports.map(item => <MuiButton key={item.id} type="button" onClick={() => importItem(item)} sx={{
            width: "100%",
            justifyContent: "flex-start",
            textAlign: "left",
            mt: 1.25,
            p: 1.5
          }}><Box component="span" className="la-import-icon">{item.source === 'GitHub' ? <MuiIcon aria-hidden="true" sx={{
                fontSize: 18
              }}>{'fork_right'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
                fontSize: 18
              }}>{'newspaper'}</MuiIcon>}</Box><Box component="span"><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">{item.source} · {item.author}</Typography></Box><MuiIcon aria-hidden="true" sx={{
              fontSize: 20
            }}>{'add'}</MuiIcon></MuiButton>)}</Box></Box></Box>
  <Box className="la-mobile-dock" sx={{ "&.la-mobile-dock": { bottom: "calc(68px + env(safe-area-inset-bottom))" } }}><MuiButton fullWidth type="submit" form="library-add-form" disabled={pending} variant="contained"><MuiIcon aria-hidden="true" sx={{
          fontSize: 18
        }}>{'add'}</MuiIcon>{pending ? 'Adding…' : 'Add to Learning Library'}</MuiButton></Box>
 </Box>;
}
