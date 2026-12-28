import { muiMarkdownComponents, muiMarkdownTree } from "./markdown.js";
import { Tabs, Tab, Alert, Toolbar, Box, IconButton, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Paper, Typography, TextField } from '@mui/material';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { api, useApp, useRemote } from './ui.jsx';
import { aiNote, aiCard } from '../shared/contextual-ai.js';
import { safeURL } from '../shared/model.js';
import './contextual-ai.css';
const Markdown = lazy(() => import('react-markdown'));
export default function ContextualAI({
  article,
  prose,
  content,
  onPanelChange,
  takeaways = [],
  next = [],
  queue = []
}) {
  const {
      act,
      user,
      notify
    } = useApp(),
    access = useRemote('/article-ai/access', {
      revision: user?.id
    });
  const [open, setOpen] = useState(false),
    [selection, setSelection] = useState(''),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [toolbar, setToolbar] = useState(null);
  const request = useRef(null),
    scope = useRef(0),
    marked = useRef(null),
    panel = useRef(null),
    chosen = useRef('');
  const trigger = useRef(null);
  const previousOpen = useRef(false);
  useEffect(() => {
    if (open && !previousOpen.current) panel.current?.focus({ preventScroll: true });
    if (!open && previousOpen.current) trigger.current?.focus({ preventScroll: true });
    previousOpen.current = open;
  }, [open]);
  const [tab, setTab] = useState('ai');
  const show = value => {
    if (!value) {
      request.current?.abort();
      setBusy(false);
    }
    setOpen(value);
    if (value) setTab('ai');
    onPanelChange?.(value);
  };
  useEffect(() => {
    if (open) access.refresh();
  }, [open, user?.id]);
  useEffect(() => {
    if (!open) return;
    const update = () => {
      if (!document.hidden) access.refresh();
    };
    window.addEventListener('focus', update);
    return () => window.removeEventListener('focus', update);
  }, [open]);
  const select = (value, node, rect) => {
    value = value.trim().slice(0, 3000);
    if (value.length < 3) return;
    if (chosen.current === value) {
      if (rect) setToolbar({
        top: Math.max(74, rect.top - 42),
        left: Math.max(12, Math.min(innerWidth - 320, rect.left))
      });
      return;
    }
    chosen.current = value;
    request.current?.abort();
    scope.current++;
    setBusy(false);
    setError('');
    setSelection(value);
    setMessages([]);
    setQuestion('');
    marked.current?.classList.remove('ar-context-selected');
    node?.classList.add('ar-context-selected');
    marked.current = node;
    if (rect) setToolbar({
      top: Math.max(74, rect.top - 42),
      left: Math.max(12, Math.min(innerWidth - 320, rect.left))
    });
  };
  useEffect(() => {
    const root = prose.current;
    if (!root) return;
    const choose = event => {
      if (event.target.closest('a,button,input,textarea')) return;
      const selected = window.getSelection();
      const node = event.target.closest('p,pre,blockquote,li,h2,h3');
      if (selected && !selected.isCollapsed && root.contains(selected.anchorNode) && root.contains(selected.focusNode)) {
        select(selected.toString(), node, selected.getRangeAt(0).getBoundingClientRect());
      } else if (node && root.contains(node)) select(node.innerText, node, node.getBoundingClientRect());
    };
    const keyboard = event => {
      if (event.key === 'Enter' && event.target.matches('[data-context-block]')) choose(event);
    };
    const selectionChanged = () => {
      const value = window.getSelection();
      if (!value || value.isCollapsed || !root.contains(value.anchorNode) || !root.contains(value.focusNode)) return;
      const anchor = value.anchorNode.nodeType === 1 ? value.anchorNode : value.anchorNode.parentElement;
      select(value.toString(), anchor.closest('p,pre,blockquote,li,h2,h3'), value.getRangeAt(0).getBoundingClientRect());
    };
    root.addEventListener('mouseup', choose);
    root.addEventListener('touchend', choose);
    root.addEventListener('keyup', keyboard);
    document.addEventListener('selectionchange', selectionChanged);
    root.querySelectorAll('p,pre,blockquote,li').forEach(node => {
      node.tabIndex = 0;
      node.dataset.contextBlock = 'true';
    });
    return () => {
      root.removeEventListener('mouseup', choose);
      root.removeEventListener('touchend', choose);
      root.removeEventListener('keyup', keyboard);
      document.removeEventListener('selectionchange', selectionChanged);
      marked.current?.classList.remove('ar-context-selected');
    };
  }, [article.id, content]);
  useEffect(() => () => {
    request.current?.abort();
    scope.current++;
  }, []);
  useEffect(() => {
    const close = e => {
      if (e.key === 'Escape') {
        show(false);
        setToolbar(null);
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);
  const ask = async (mode = 'ask', prompt = question) => {
    show(true);
    setToolbar(null);
    setError('');
    if (!access.data?.pro || busy) return;
    if (!(access.data?.credits?.remaining > 0)) {
      setError('No AI credits remaining for this month.');
      return;
    }
    if (selection.length < 3) {
      setError('Select a passage or click a paragraph first.');
      return;
    }
    if (!prompt.trim()) {
      setError('Enter a question about this passage.');
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const token = scope.current;
    const last = messages.at(-1);
    setBusy(true);
    try {
      const result = await api('/article-ai', {
        method: 'POST',
        signal: controller.signal,
        data: {
          articleId: article.id,
          selection,
          question: prompt,
          mode,
          ...(last ? {
            previous: {
              question: last.question.slice(0, 400),
              answer: last.answer.slice(0, 1000)
            }
          } : {})
        }
      });
      if (scope.current !== token || controller.signal.aborted) return;
      setMessages(items => [...items, {
        id: crypto.randomUUID(),
        question: prompt,
        answer: result.answer,
        block: result.grounding.block
      }]);
      setQuestion('');
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e.message);
        access.refresh();
      }
    } finally {
      access.refresh();
      if (scope.current === token) setBusy(false);
    }
  };
  const save = async (message, card = false) => {
    setError('');
    try {
      const id = 'ai-' + article.id + '-' + message.id;
      const result = await act(card ? aiCard(article, selection, message.question, message.answer) : aiNote(article, selection, message.question, message.answer, id));
      setMessages(items => items.map(m => m.id === message.id ? {
        ...m,
        [card ? 'cardId' : 'noteId']: result.id
      } : m));
      notify(card ? 'Flashcard queued in Smart Revision.' : 'AI explanation saved to Vault.');
    } catch (e) {
      setError(e.message);
    }
  };
  const highlight = async () => {
    try {
      await act(aiNote(article, selection, '', ''));
      notify('Highlight saved to Vault.');
    } catch (e) {
      setError(e.message);
      show(true);
    }
  };
  const clear = () => {
    request.current?.abort();
    scope.current++;
    chosen.current = '';
    marked.current?.classList.remove('ar-context-selected');
    marked.current = null;
    window.getSelection()?.removeAllRanges();
    setSelection('');
    setMessages([]);
    setBusy(false);
    setToolbar(null);
    setError('');
  };
  return <>
 {!open && <MuiButton ref={trigger} type="button" className="ca-hanger" onClick={() => show(true)} aria-label="Ask AI" variant={"contained"}><MuiIcon aria-hidden="true" sx={{
        fontSize: 20
      }}>{'auto_awesome'}</MuiIcon><Box component="span">Ask AI</Box></MuiButton>}
 {toolbar && selection && <Toolbar variant="dense" disableGutters sx={{
      minHeight: "auto !important"
    }} className="ca-selection-toolbar" style={toolbar} role="toolbar" aria-label="Selected passage actions"><MuiButton type="button" onClick={() => {
        show(true);
        setToolbar(null);
      }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 13
        }}>{'auto_awesome'}</MuiIcon>{access.data?.pro ? 'Ask DevOrbit AI' : 'Ask AI · PRO'}</MuiButton>{access.data?.pro ? <><MuiButton type="button" onClick={() => ask('explain', 'Explain this passage in simple terms. Use an example.')}>Explain</MuiButton><MuiButton type="button" onClick={() => ask('quiz', 'Quiz me on the selected passage.')}>Quiz me</MuiButton></> : <MuiButton type="button" onClick={highlight}><MuiIcon aria-hidden="true" sx={{
          fontSize: 13
        }}>{'bookmark_border'}</MuiIcon>Save highlight</MuiButton>}</Toolbar>}
 {open && <Paper component="section" elevation={0} className="ca-panel" ref={panel} aria-label="Ask AI on selection" tabIndex={-1}><Tabs component="nav" aria-label="Reading companion views" value={tab} onChange={(_, value) => setTab(value)} selectionFollowsFocus variant="fullWidth" slotProps={{
        indicator: {
          sx: {
            display: 'none'
          }
        }
      }} sx={{
        minHeight: 34
      }}>
   <Tab value="ai" label="✧ Ask AI" id="contextual-tab-ai" aria-controls="contextual-panel-ai" />
   <Tab value="takeaways" label="Takeaways" id="contextual-tab-takeaways" aria-controls="contextual-panel-takeaways" />
   <Tab value="next" label={'Next (' + next.length + ')'} id="contextual-tab-next" aria-controls="contextual-panel-next" />
 </Tabs><Box component="header"><Typography component="h2" variant="inherit">{tab === 'ai' ? access.data?.pro ? <MuiIcon aria-hidden="true" sx={{
            fontSize: 17
          }}>{'auto_awesome'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
            fontSize: 17
          }}>{'lock'}</MuiIcon> : null}<Box component="span">{tab === 'ai' ? access.data?.pro ? 'Ask on selection' : 'Unlock Contextual AI' : tab === 'takeaways' ? 'Key takeaways' : 'Next in Tech Feed'}</Box></Typography><IconButton type="button" aria-label="Close AI panel" onClick={() => show(false)}><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'close'}</MuiIcon></IconButton></Box>
 <Box role="tabpanel" id={"contextual-panel-" + tab} aria-labelledby={"contextual-tab-" + tab} sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        gap: 1.5
      }}>{tab !== 'ai' ? <Box className="ca-scroll">{tab === 'takeaways' ? <Box component="ul">{takeaways.map((t, i) => <Box component="li" key={i}>{t}</Box>)}{!takeaways.length && <Box component="li">No takeaways are available for this article.</Box>}</Box> : next.length ? next.map(item => <MuiLink component={RouterLink} underline="none" key={item.id} to={'/app/feed/' + item.id} state={{
            article: item,
            queue,
            fromFeed: true
          }}>{item.title}</MuiLink>) : <Typography component="p" variant="inherit">You’re up to date with this reading queue.</Typography>}</Box> : <>
 <Box className="ca-scroll">
 <Box className="ca-credit-balance" aria-label="AI credits"><Typography component="strong" variant="inherit">{access.data?.credits?.remaining ?? 0} credits remaining</Typography><Box component="span">Total: {access.data?.credits?.total ?? 0} · Used: {access.data?.credits?.used ?? 0}</Box><Typography component="small" variant="inherit">1 credit per successful response · Resets {access.data?.credits?.resetAt ? new Date(access.data.credits.resetAt).toLocaleDateString() : 'monthly'}</Typography></Box>
 <MuiButton type="button" onClick={access.refresh}>Refresh credits</MuiButton>
 {selection && <MuiButton type="button" onClick={clear}>Clear</MuiButton>}
 {access.loading && !access.data ? <Typography component="p" variant="inherit" role="status">Checking Pro access…</Typography> : access.error ? <Alert severity="error">{access.error}<MuiButton type="button" onClick={access.refresh}>Retry</MuiButton></Alert> : !access.data?.pro ? <><Box className="ca-context"><Typography component="small" variant="inherit">Selected passage</Typography><Typography component="blockquote" variant="inherit">{selection || 'Highlight any paragraph or code snippet to ask context-locked questions.'}</Typography></Box><Box component="ul"><Box component="li">Ask questions grounded in your selected passage.</Box><Box component="li">Turn AI explanations into Smart Revision flashcards.</Box><Box component="li">Save article Q&amp;A to your Knowledge Vault.</Box></Box><Typography component="p" variant="inherit">Contextual AI requires a Pro account with available credits. Contact your administrator for access.</Typography>{!user && <MuiLink component={RouterLink} underline="none" to="/login">Sign in</MuiLink>}</> : <><Box className="ca-context"><Typography component="small" variant="inherit">Selected passage · Context-locked</Typography><Typography component="blockquote" variant="inherit">{selection || 'Click a paragraph, select text, or click a code snippet to begin.'}</Typography></Box>{!access.data.configured && <Alert severity="error">Cloudflare AI is not configured on this server.</Alert>}
 {messages.map(m => <Box className="ca-turn" key={m.id}><Typography component="p" variant="inherit" className="ca-question">{m.question}</Typography><Box component="article" className="ca-answer"><Box component="header"><Typography component="small" variant="inherit">✧ DevOrbit AI</Typography><Typography component="small" variant="inherit">{m.block ? 'Grounded in passage ' + m.block : 'Grounded in selection'}</Typography></Box><Box><Suspense fallback={<Typography component="p" variant="inherit">{m.answer}</Typography>}><Markdown components={muiMarkdownComponents} rehypePlugins={[muiMarkdownTree]} urlTransform={url => safeURL(url) || ''} allowedElements={Object.keys(muiMarkdownComponents)}>{m.answer}</Markdown></Suspense></Box><Box component="footer"><MuiButton type="button" disabled={!!m.noteId} onClick={() => save(m)}><MuiIcon aria-hidden="true" sx={{
                        fontSize: 13
                      }}>{'bookmark_border'}</MuiIcon>{m.noteId ? 'Saved to Vault' : 'Save to Vault'}</MuiButton><MuiButton type="button" disabled={!!m.cardId} onClick={() => save(m, true)}><MuiIcon aria-hidden="true" sx={{
                        fontSize: 13
                      }}>{'bolt'}</MuiIcon>{m.cardId ? 'In Smart Revision' : 'Turn into drill'}</MuiButton></Box></Box></Box>)}
 {busy && <Box className="ca-answer" role="status"><Typography component="p" variant="inherit">✧ Generating response…</Typography><Typography component="p" variant="inherit">Using your selected passage as context.</Typography><MuiButton type="button" onClick={() => {
                  request.current?.abort();
                  setBusy(false);
                }}>Stop generating</MuiButton></Box>}
 {!busy && selection && <Box className="ca-suggestions"><MuiButton type="button" disabled={!access.data.configured || !(access.data.credits?.remaining > 0)} onClick={() => ask('explain', 'Explain this passage in simple terms.')}>Explain simply</MuiButton><MuiButton type="button" disabled={!access.data.configured || !(access.data.credits?.remaining > 0)} onClick={() => ask('quiz', 'Quiz me on this passage.')}>Quiz me</MuiButton><MuiButton type="button" disabled={!access.data.configured || !(access.data.credits?.remaining > 0)} onClick={() => ask('ask', 'Give an example and explain a trade-off.')}>Example &amp; trade-off</MuiButton></Box>}
 </>}
 {error && <Alert severity="error">{error}</Alert>}
 </Box>
 {access.data?.pro && <Box component="form" onSubmit={e => {
            e.preventDefault();
            ask();
          }}><TextField placeholder={messages.length ? 'Ask a follow-up…' : 'Ask about the selected passage…'} value={question} onChange={e => setQuestion(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Ask about the selected passage",
                "maxLength": 1000
              }
            }} size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><IconButton type="submit" className="ca-primary" aria-label="Send question" disabled={busy || !selection || !question.trim() || !access.data.configured || !(access.data.credits?.remaining > 0)}><MuiIcon aria-hidden="true" sx={{
                fontSize: 18
              }}>{'arrow_upward'}</MuiIcon></IconButton></Box>}
 </>}</Box>
 </Paper>}
 </>;
}
