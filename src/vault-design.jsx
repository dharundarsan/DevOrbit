import {Voice,Mic,useRecording} from './voice/Voice.jsx';
import {VoiceNote} from './voice/VoiceNote.jsx';
import { Chip as MuiChip, DialogTitle, IconButton, Accordion, AccordionSummary, AccordionDetails, Dialog as MuiDialog, Alert, Box, InputBase, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, ToggleButton, ToggleButtonGroup, Typography, TextField, ListItemButton } from '@mui/material';
import { distinctFlashcards } from '../shared/flashcard-identity.js';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useApp, downloadJSON } from './ui.jsx';
import { safeURL } from '../shared/model.js';
import './vault-design.css';
const categories = ['Tech Feed', 'System Design', 'DSA Patterns', 'Build Projects', 'AI Mentor'];
const category = n => categories.includes(n.category) ? n.category : categories.includes(n.tag) ? n.tag : 'Personal';
const age = n => {
  const d = Math.floor((Date.now() - Date.parse(n.updatedAt)) / 86400000);
  return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
};
export default function VaultDesign() {
  const [params] = useSearchParams();
  const {
    state,
    act
  } = useApp();
  const [query, Q] = useState(''),
    [filter, F] = useState('All'),
    [selected, S] = useState(params.get('note')),
    [modal, M] = useState(null),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [flipped, Flip] = useState(false);
  const file = useRef();
  const uniqueCards = distinctFlashcards(state.cards);
  const items = state.notes.filter(n => (filter === 'All' || category(n) === filter) && [n.title, n.tag, n.body, n.why, n.example].join(' ').toLowerCase().includes(query.toLowerCase())).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const note = items.find(n => n.id === selected) || items[0];
  const cards = uniqueCards.filter(c => c.noteId === note?.id);
  const recording = useRecording();
  const [capture, setCapture] = useState(false);
  const [draft, D] = useState({});
  useEffect(() => {
    const add = () => edit(),
      exp = () => downloadJSON('devorbit-notes.json', state.notes);
    window.addEventListener('vault-new', add);
    window.addEventListener('vault-export', exp);
    return () => {
      window.removeEventListener('vault-new', add);
      window.removeEventListener('vault-export', exp);
    };
  });
  function edit(n) {
    D({
      title: n?.title || '',
      category: n ? category(n) : 'Personal',
      tag: n?.tag || '',
      body: n?.body || '',
      example: n?.example || '',
      why: n?.why || '',
      url: n?.url || ''
    });
    S(n?.id || null);
    M(n ? 'edit' : 'new');
    E('');
  }
  function flash() {
    D({
      front: note.title,
      back: note.body.slice(0, 6000),
      topic: note.tag || category(note)
    });
    Flip(false);
    M('card');
    E('');
  }
  async function run(task) {
    if (busy) return;
    B(true);
    E('');
    try {
      await task();
      M(null);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  return <Box className="vault-design"><Box component="header" className="kv-heading"><Box><Typography component="h1" variant="inherit">Knowledge vault</Typography><Typography component="p" variant="inherit">Keep your explanations, real-world applications, and trade-offs structured for fast recall.</Typography></Box><Box className="kv-toolbar"><Typography component="small" variant="inherit">{state.notes.length} notes · {uniqueCards.length} flashcards</Typography><MuiButton variant="outlined" type="button" onClick={() => downloadJSON('devorbit-notes.json', state.notes)}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'download'}</MuiIcon> Export notes</MuiButton><MuiButton className="voice-note-button" variant="outlined" startIcon={<Mic/>} onClick={()=>setCapture(true)}>Voice note</MuiButton>
      {capture&&<VoiceNote onClose={()=>setCapture(false)} onUse={fields=>{setCapture(false);edit();D(d=>({...d,...fields}))}}/>}
      <MuiButton variant="contained" type="button" onClick={() => edit()}>+ New note</MuiButton></Box></Box>
 {state.notes.length > 0 && <Box className="kv-filters"><TextField placeholder="Search private notes, tags, or trade-offs..." value={query} onChange={e => Q(e.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Search private notes"
        }
      }} label="Search private notes" fullWidth size="small" sx={{
        minWidth: 0
      }} /><ToggleButtonGroup className="kv-tabs" exclusive value={filter} aria-label="Note category" onChange={(_, value) => {
        if (value !== null) F(value);
      }} sx={{
        "& .MuiToggleButton-root": {
          flexShrink: 0,
          whiteSpace: "nowrap"
        }
      }}>{['All', ...new Set([...categories.filter(c => c !== 'AI Mentor'), ...state.notes.map(category)])].map(t => <ToggleButton value={t} type="button" key={t}>{t}{t === 'All' ? ` (${state.notes.length})` : ''}</ToggleButton>)}</ToggleButtonGroup></Box>}
 {!items.length ? <Box component="section" className="kv-empty"><Box className="kv-empty-symbol"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'inventory_2'}</MuiIcon></Box><Typography component="h2" variant="inherit">{state.notes.length ? 'No notes match your search' : 'Your knowledge vault is empty'}</Typography><Typography component="p" variant="inherit">{state.notes.length ? 'Try a different search or category.' : "You haven't saved any notes yet. Capture explanations, real-world applications, and trade-offs as you study so you can turn them into Smart Revision flashcards later."}</Typography><Box className="kv-actions" sx={{ "@media(max-width:600px)": { "& .MuiButton-root": { width: "100%" } } }}><MuiButton variant="contained" type="button" onClick={() => edit()}>+ Create first note</MuiButton><MuiButton variant="outlined" type="button" onClick={() => file.current.click()}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'upload_file'}</MuiIcon> Import markdown</MuiButton></Box><Box className="kv-empty-links" sx={{ "& a": { minWidth: 0, overflowWrap: "anywhere" } }}>{[['feed', 'newspaper', 'Save from Tech Feed', 'Highlight engineering takeaways while reading daily stories.'], ['mentor', 'auto_awesome', 'Pin from AI Mentor', 'Save structured complexity breakdowns and code patterns in one click.'], ['plans', 'calendar_month', 'Log a sprint edge case', 'Document gotchas from your learning sprint.']].map(([path, icon, title, desc]) => <MuiLink component={RouterLink} underline="none" to={'/app/' + path} key={path}><Typography component="strong" variant="inherit"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{icon}</MuiIcon>{title}</Typography><Typography component="p" variant="inherit">{desc}</Typography></MuiLink>)}</Box></Box> : <Box className="kv-grid"><Box component="aside" className="kv-list"><Box className="kv-list-heading"><Box component="span">SAVED NOTES</Box><Box component="span">Sorted by recent</Box></Box>{items.map(n => <ListItemButton type="button" key={n.id} onClick={() => S(n.id)} selected={note.id === n.id} className="kv-note" component="button"><Box className="kv-between"><MuiChip size="small" label={<> {category(n)}</>} /><Typography component="small" variant="inherit">{age(n)}</Typography></Box><Typography component="h3" variant="inherit">{n.title}</Typography><Typography component="p" variant="inherit">{n.body}</Typography><Typography component="small" variant="inherit" className="kv-mono"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'style'}</MuiIcon> {uniqueCards.filter(c => c.noteId === n.id).length} flashcards · {n.tag || 'Private note'}</Typography></ListItemButton>)}</Box><Box component="article" className="kv-detail"><Box className="kv-detail-meta"><MuiChip size="small" label={<> {category(note)}</>} /><Typography component="small" variant="inherit">Saved {age(note)} · {Math.max(1, Math.ceil(note.body.split(/\s+/).length / 200))} min read</Typography></Box><Box className="kv-actions kv-detail-actions"><MuiButton variant="outlined" type="button" onClick={() => edit(note)}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'edit'}</MuiIcon><Box component="span" className="kv-desktop">Edit note</Box><Box component="span" className="kv-phone">Edit</Box></MuiButton><MuiButton variant="contained" type="button" onClick={flash}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'add_card'}</MuiIcon><Box component="span" className="kv-desktop">Make flashcard</Box><Box component="span" className="kv-phone">+ Flashcard</Box></MuiButton>{safeURL(note.url) && <MuiButton href={safeURL(note.url)} target="_blank" rel="noopener noreferrer" variant="outlined">Source <MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'open_in_new'}</MuiIcon></MuiButton>}<MuiButton variant="outlined" type="button" onClick={() => {
            M('delete');
            E('');
          }}><Box component="span" className="kv-danger">Delete</Box></MuiButton></Box><Typography component="h2" variant="inherit">{note.title}</Typography>{note.tag && <Box className="kv-tags">{note.tag}</Box>}<Box component="section" className="kv-section"><Typography component="h3" variant="inherit"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'lightbulb'}</MuiIcon>Application</Typography><Typography component="p" variant="inherit">{note.body}</Typography></Box>{note.why && <Box component="section" className="kv-section"><Typography component="h3" variant="inherit"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'balance'}</MuiIcon>Trade-off or edge case</Typography><Typography component="p" variant="inherit">{note.why}</Typography></Box>}{note.example && <Box component="section" className="kv-section"><Typography component="h3" variant="inherit">Code example</Typography><Typography component="pre" variant="inherit">{note.example}</Typography></Box>}{cards.map(c => <Box component="section" className="kv-linked" key={c.id}><Typography component="strong" variant="inherit"><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'style'}</MuiIcon>Linked flashcard · Smart Revision</Typography><Typography component="p" variant="inherit">Q: {c.front}</Typography><MuiButton component={RouterLink} to={'/app/revision?view=flashcards&card=' + c.id} variant="outlined">Practice card →</MuiButton></Box>)}</Box><Box className="kv-recent"><Typography component="small" variant="inherit">RECENT NOTES</Typography>{items.filter(n => n.id !== note.id).map(n => <MuiButton type="button" key={n.id} onClick={() => S(n.id)}><Typography component="strong" variant="inherit">{n.title}</Typography><Typography component="small" variant="inherit">{category(n)} · {uniqueCards.filter(c => c.noteId === n.id).length} flashcards</Typography><Box component="span">›</Box></MuiButton>)}</Box></Box>}
 <InputBase inputRef={file} type="file" hidden onChange={async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        if (f.size > 40000) throw Error('Choose a markdown file smaller than 40 KB.');
        const body = await f.text();
        if (body.length > 10000) throw Error('Notes support up to 10,000 characters.');
        D({
          title: f.name.replace(/\.(md|markdown)$/i, '').slice(0, 120),
          category: 'Personal',
          tag: '',
          body,
          example: '',
          why: '',
          url: ''
        });
        M('new');
        E('');
      } catch (err) {
        E(err.message);
      }
      e.target.value = '';
    }} slotProps={{
      input: {
        "accept": ".md,.markdown,text/markdown,text/plain"
      }
    }} />{!modal && error ? <Alert severity="error" className="error">{!modal && error}</Alert> : null}
 {modal && <MuiDialog open disablePortal aria-labelledby="vault-dialog-title" onClose={() => {
      if (!busy) M(null);
    }} slotProps={{
      paper: {
        "aria-label": modal === 'card' ? 'Make flashcard' : modal === 'delete' ? 'Delete note?' : modal === 'edit' ? 'Edit note' : 'New note',
        className: 'kv-dialog'
      }
    }}>
      <DialogTitle component="header" id="vault-dialog-heading">
        <MuiIcon aria-hidden="true" className="kv-icon kv-dialog-symbol">{modal === 'card' ? 'style' : modal === 'delete' ? 'delete' : 'edit_note'}</MuiIcon>
        <Box><Typography component="h2" variant="inherit" id="vault-dialog-title">{modal === 'card' ? 'Make flashcard' : modal === 'delete' ? 'Delete note?' : modal === 'edit' ? 'Edit note' : 'New note'}</Typography><Typography component="small" variant="inherit">Knowledge Vault · Private workspace</Typography></Box>
        <IconButton aria-label="Close dialog" onClick={() => {
          if (!busy) M(null);
        }}><MuiIcon aria-hidden="true" className="kv-icon">{'close'}</MuiIcon></IconButton>
      </DialogTitle>
      {modal === 'delete' ? <Box className="kv-dialog-body"><Typography component="p" variant="inherit">This will permanently delete <Typography component="strong" variant="inherit">{note.title}</Typography>.</Typography><Typography component="p" variant="inherit">Linked flashcards will remain in Smart Revision and be unlinked from this note.</Typography>{error ? <Alert severity="error" className="error">{error}</Alert> : null}<Box component="footer"><MuiButton variant="outlined" type="button" disabled={busy} onClick={() => M(null)}>Cancel</MuiButton><MuiButton variant="outlined" type="button" disabled={busy} onClick={() => run(() => act({
            type: 'note-delete',
            id: note.id
          }))}><Box component="span" className="kv-danger">Delete note</Box></MuiButton></Box></Box> : <Box component="form" className="kv-dialog-body" onSubmit={e => {
        e.preventDefault();
        if(recording)return;
        run(async () => {
          if (modal === 'card') {
            await act({
              type: 'card',
              item: {
                ...draft,
                noteId: note.id
              }
            });
          } else {
            const result = await act({
              type: 'note',
              id: modal === 'edit' ? note.id : undefined,
              item: draft
            });
            S(result?.id || note?.id);
            F('All');
            Q('');
          }
        });
      }}>{modal === 'card' ? <><Box className="kv-between"><Typography component="small" variant="inherit">LIVE CARD PREVIEW</Typography><MuiButton variant="outlined" type="button" onClick={() => Flip(!flipped)}>Flip card</MuiButton></Box><MuiButton type="button" className="kv-flip" onClick={() => Flip(!flipped)}><MuiChip size="small" label={<> {flipped ? 'Back · Answer' : 'Front · Question'}</>} /><Typography component="h3" variant="inherit">{flipped ? draft.back : draft.front}</Typography><Typography component="small" variant="inherit">Click card to flip {flipped ? 'to question' : 'to answer'}</Typography></MuiButton><Box className="kv-form-grid">{<TextField label={'Revision topic'} value={draft['topic'] || ''} required={false} multiline={false} minRows={false ? 3 : undefined} type={'topic' === 'url' ? 'url' : 'text'} onChange={e => D({
              ...draft,
              ['topic']: e.target.value
            })} fullWidth size="small" slotProps={{
              htmlInput: {
                maxLength: 80,
                'aria-label': 'Revision topic'
              }
            }} sx={{
              minWidth: 0
            }} />}<TextField value="Based on your recall ratings" label={"Review schedule"} fullWidth size="small" slotProps={{
              htmlInput: {
                "aria-label": "Review schedule"
              },
              input: {
                readOnly: true
              }
            }} sx={{
              minWidth: 0
            }} /></Box><div>{<TextField label={'Question (Front)'} value={draft['front'] || ''} required={true} multiline={false} minRows={false ? 3 : undefined} type={'front' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['front']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 300,
              'aria-label': 'Question (Front)'
            }
          }} sx={{
            minWidth: 0
          }} />}<Voice label="Dictate question" value={draft.front||''} limit={300} disabled={busy} onChange={text=>D(d=>({...d,front:text}))}/></div><div>{<TextField label={'Answer (Back)'} value={draft['back'] || ''} required={true} multiline={true} minRows={true ? 3 : undefined} type={'back' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['back']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 6000,
              'aria-label': 'Answer (Back)'
            }
          }} sx={{
            minWidth: 0
          }} />}<Voice label="Dictate answer" value={draft.back||''} limit={6000} disabled={busy} onChange={text=>D(d=>({...d,back:text}))}/></div></> : <>{<TextField label={'Note title'} value={draft['title'] || ''} required={true} multiline={false} minRows={false ? 3 : undefined} type={'title' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['title']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 120,
              'aria-label': 'Note title'
            }
          }} sx={{
            minWidth: 0
          }} />}<Box className="kv-form-grid"><TextField value={draft.category} onChange={e => D({
              ...draft,
              category: e.target.value
            })} slotProps={{
              htmlInput: {
                "aria-label": "Source category"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Source category" size="small" fullWidth={true} select={true} className="kv-field" sx={{
              minWidth: 0
            }}>{[...categories, 'Personal'].map(c => <option key={c}>{c}</option>)}</TextField>{<TextField label={'Tags'} value={draft['tag'] || ''} required={false} multiline={false} minRows={false ? 3 : undefined} type={'tag' === 'url' ? 'url' : 'text'} onChange={e => D({
              ...draft,
              ['tag']: e.target.value
            })} fullWidth size="small" slotProps={{
              htmlInput: {
                maxLength: 70,
                'aria-label': 'Tags'
              }
            }} sx={{
              minWidth: 0
            }} />}</Box><div>{<TextField label={'Application'} value={draft['body'] || ''} required={true} multiline={true} minRows={true ? 3 : undefined} type={'body' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['body']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 10000,
              'aria-label': 'Application'
            }
          }} sx={{
            minWidth: 0
          }} />}<Voice label="Dictate application" value={draft.body||''} limit={10000} disabled={busy} onChange={text=>D(d=>({...d,body:text}))}/></div><div>{<TextField label={'Trade-off or edge case'} value={draft['why'] || ''} required={false} multiline={true} minRows={true ? 3 : undefined} type={'why' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['why']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 3000,
              'aria-label': 'Trade-off or edge case'
            }
          }} sx={{
            minWidth: 0
          }} />}<Voice label="Dictate trade-off" value={draft.why||''} limit={3000} disabled={busy} onChange={text=>D(d=>({...d,why:text}))}/></div><Accordion defaultExpanded={Boolean(draft.example)}><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Code example (optional)</AccordionSummary><AccordionDetails sx={{
              p: 0
            }}>{<TextField label={'Code example'} value={draft['example'] || ''} required={false} multiline={true} minRows={true ? 3 : undefined} type={'example' === 'url' ? 'url' : 'text'} onChange={e => D({
                ...draft,
                ['example']: e.target.value
              })} fullWidth size="small" slotProps={{
                htmlInput: {
                  maxLength: 10000,
                  'aria-label': 'Code example'
                }
              }} sx={{
                minWidth: 0
              }} />}</AccordionDetails></Accordion>{<TextField label={'Source link (optional)'} value={draft['url'] || ''} required={false} multiline={false} minRows={false ? 3 : undefined} type={'url' === 'url' ? 'url' : 'text'} onChange={e => D({
            ...draft,
            ['url']: e.target.value
          })} fullWidth size="small" slotProps={{
            htmlInput: {
              maxLength: 1000,
              'aria-label': 'Source link (optional)'
            }
          }} sx={{
            minWidth: 0
          }} />}</>}{error ? <Alert severity="error" className="error">{error}</Alert> : null}<Box component="footer"><Typography component="small" variant="inherit">{modal === 'card' ? 'Auto-linked to this Knowledge Vault note' : 'Your note stays in your private workspace.'}</Typography><MuiButton variant="outlined" type="button" disabled={busy} onClick={() => M(null)}>Cancel</MuiButton><MuiButton type="submit" disabled={busy||recording} variant="contained">{busy ? 'Saving…' : modal === 'card' ? 'Save to Smart Revision' : modal === 'edit' ? 'Save changes' : 'Create note'}</MuiButton></Box></Box>}
    </MuiDialog>}
 </Box>;
}
