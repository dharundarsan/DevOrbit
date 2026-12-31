import Story from './story.jsx';
import { Chip, Alert, Dialog, Box, IconButton, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, ToggleButton, Typography, TextField, List, ListItem } from '@mui/material';
import ContextualAI from './contextual-ai.jsx';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { articleOptions, readingLabel, storyDate } from '../shared/feed.js';
import { articleBlocks, readerPracticeNote, readerTakeaways, articleTextRuns } from '../shared/article-reader.js';
import { safeURL } from '../shared/model.js';
import { useApp, useRemote } from './ui.jsx';
import './article-reader.css';
export function ReaderPractice({
  article,
  open,
  onClose
}) {
  const {
    act,
    pending,
    notify
  } = useApp();
  const heading = useId();
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const [error, setError] = useState('');
  return <Dialog open={open} disablePortal onClose={pending ? undefined : onClose} aria-labelledby={heading} slotProps={{
    paper: {
      className: "ar-practice"
    }
  }}><Box component="form" onSubmit={async event => {
      event.preventDefault();
      setError('');
      try {
        await act(readerPracticeNote(article, application, tradeoff));
        onClose();
        setApplication('');
        setTradeoff('');
        notify('Your practice answers were saved to Knowledge Vault.');
      } catch (failure) {
        setError(failure.message);
      }
    }}>
    <Box component="header"><Typography component="h2" variant="inherit" id={heading}>Practice this · 2 min</Typography><IconButton type="button" aria-label="Close practice" onClick={onClose}><MuiIcon aria-hidden="true" sx={{
            fontSize: 20
          }}>{'close'}</MuiIcon></IconButton></Box>
    <Typography component="p" variant="inherit">{article.title}</Typography>
    <TextField multiline required value={application} onChange={event => setApplication(event.target.value)} slotProps={{
        htmlInput: {
          "maxLength": 4500,
          "aria-label": "How would you apply this idea in a project?"
        }
      }} label={"How would you apply this idea in a project?"} fullWidth size="small" sx={{
        minWidth: 0
      }} />
    <TextField multiline required value={tradeoff} onChange={event => setTradeoff(event.target.value)} slotProps={{
        htmlInput: {
          "maxLength": 4500,
          "aria-label": "What trade-off or edge case would you test?"
        }
      }} label={"What trade-off or edge case would you test?"} fullWidth size="small" sx={{
        minWidth: 0
      }} />
    {error && <Alert severity="error">{error}</Alert>}
    <MuiButton type="submit" variant="contained" disabled={pending || !application.trim() || !tradeoff.trim()}>Save to Vault</MuiButton>
  </Box></Dialog>;
}
export default function ArticleReader({
  id,
  initialArticle,
  queue = []
}) {
  const {
    state,
    user,
    pending,
    simple
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const valid = /^[a-f0-9]{28}$/.test(id);
  const remote = useRemote(valid ? '/articles/' + id + '/preview' : null);
  const article = remote.data?.article || initialArticle;
  const record = state.articles[id] ?? {};
  const blocks = useMemo(() => articleBlocks(remote.data?.html, article?.url), [remote.data?.html, article?.url]);
  const takeaways = article ? readerTakeaways(article, blocks) : [];
  const [aiOpen, setAiOpen] = useState(false);
  useEffect(() => setAiOpen(false), [id]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const prose = useRef(null);
  const title = useRef(null);
  const back = () => location.state?.fromFeed ? navigate(-1) : navigate('/app/feed', {
    replace: true
  });
  const update = (value, enabled, message) => simple({
    type: 'article',
    id,
    value,
    enabled
  }, {
    ...articleOptions(article),
    message
  });
  const markRead = useEffectEvent(() => {
    if (!record.read) update('read', true);
  });
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);
  useEffect(() => {
    title.current?.focus({
      preventScroll: true
    });
  }, [article?.id]);
  useEffect(() => {
    if (!article || record.read || !blocks.length || !prose.current) return;
    let remaining = 30000;
    let started = null;
    let timer;
    let visible = false;
    let completed = false;
    const sync = () => {
      if (completed) return;
      if (started !== null) {
        remaining -= performance.now() - started;
        started = null;
        clearTimeout(timer);
      }
      if (!visible || document.hidden) return;
      started = performance.now();
      timer = setTimeout(() => {
        completed = true;
        markRead();
      }, Math.max(0, remaining));
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(prose.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [article?.id, record.read, blocks.length]);
  const original = article ? user ? '/api/v1/articles/' + id + '/open' : safeURL(article.url) : '';
  const save = article && <ToggleButton value="toggle" selected={Boolean(record.saved)} type="button" className="ar-save" disabled={pending} aria-label={record.saved ? 'Remove bookmark' : 'Save to Vault'} onClick={() => update('saved', !record.saved, record.saved ? 'Bookmark removed.' : 'Article saved.')}>
    <MuiIcon aria-hidden="true" sx={{
      fontSize: 15
    }}>{'bookmark_border'}</MuiIcon><Box component="span">{record.saved ? 'Saved to Vault' : 'Save to Vault'}</Box></ToggleButton>;
  const source = original && <MuiButton className="ar-original" href={original} target="_blank" rel="noopener noreferrer" aria-label="Open original article"><Box component="span">Open original</Box><MuiIcon aria-hidden="true" sx={{
      fontSize: 14
    }}>{'open_in_new'}</MuiIcon></MuiButton>;
  const actions = article && <>
    <ToggleButton value="toggle" selected={Boolean(record.read)} type="button" className="ar-mark" disabled={pending} onClick={() => update('read', !record.read, record.read ? 'Marked unread.' : 'Marked as read.')}>
      <MuiIcon aria-hidden="true" sx={{
        fontSize: 16
      }}>{'check_circle'}</MuiIcon><Box component="span">{record.read ? 'Read' : <><Box component="span" className="ar-desktop">Mark as read</Box><Box component="span" className="ar-mobile">Mark read</Box></>}</Box>
    </ToggleButton>
    <MuiButton type="button" variant="contained" onClick={() => setSheetOpen(true)}><MuiIcon aria-hidden="true" sx={{
        fontSize: 16
      }}>{'bolt'}</MuiIcon><Box component="span">Practice this<Box component="span" className="ar-desktop"> (2 min)</Box></Box></MuiButton>
  </>;
  const position = queue.findIndex(item => item.id === id);
  const next = queue.slice(position + 1).filter(item => item.id !== id && !state.articles[item.id]?.hidden).slice(0, 2);
  return <Box className={'article-reader' + (aiOpen ? ' ai-panel-open' : '')}>
    <Box component="header" className="ar-topbar">
      <Box className="ar-back-area"><MuiButton type="button" onClick={back} aria-label="Back to Tech Feed"><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'arrow_back'}</MuiIcon><Box component="span">Back to Tech Feed</Box></MuiButton><Box component="span" className="ar-context">Tech Feed / Article Reader</Box></Box>
      <Typography component="code" variant="inherit" className="ar-mobile">{article && <>{article.minutes ? readingLabel(article) + ' read' : ''}</>}</Typography>
      <Box className="ar-top-actions"><Typography component="code" variant="inherit" className="ar-desktop ar-selection-hint">Highlight any text to ask AI</Typography>{save}{source}</Box>
    </Box>
    {!article ? <Box className="ar-missing" role="status"><Typography component="h1" variant="inherit" ref={title} tabIndex={-1}>{remote.loading ? 'Loading article…' : 'Article unavailable'}</Typography>
      <Typography component="p" variant="inherit">{remote.error || !remote.loading && 'Return to the feed to choose another story.'}</Typography>{remote.error && <MuiButton type="button" onClick={remote.refresh}>Try again</MuiButton>}
      <MuiButton type="button" onClick={back}>Back to Tech Feed</MuiButton></Box> : <>
      <Box className="ar-grid">
        <Box component="article" className="ar-paper" aria-label="Article reader">
          <Box component="header" className="ar-article-header">
            <Box className="ar-meta"><Box><Chip size="small" label={article.source} color={article.source === 'Hacker News' ? 'warning' : 'default'} /><Box component="span" className="ar-desktop">{[article.author, storyDate(article)].filter(Boolean).join(' • ')}</Box></Box>
              <Typography component="code" variant="inherit" className="ar-desktop">{article.minutes ? readingLabel(article) + ' read' : ''}</Typography><Box component="span" className="ar-mobile">{storyDate(article)}</Box></Box>
            <Typography component="h1" variant="inherit" ref={title} tabIndex={-1}>{article.title}</Typography>
            <Box className="ar-tags ar-desktop">{article.topics?.map(topic => <Box component="span" key={topic}>{topic}</Box>)}</Box>
            <Typography component="p" variant="inherit" className="ar-mobile ar-author">{[article.author && 'By ' + article.author, article.topics?.join(', ')].filter(Boolean).join(' • ')}</Typography>
          </Box>
          {location.state?.ask && <Alert severity="info">{blocks.length || remote.loading ? 'Select a paragraph or code snippet to ask AI about it.' : 'No readable passage is available for AI. Open the original for details.'}</Alert>}
          <Story article={remote.data?.article || { ...article, brief: undefined }} state={state} reader />
          <Box component="section" className="ar-callout ar-mobile ar-selection-hint"><Typography component="p" variant="inherit">Select text or tap a paragraph to ask DevOrbit AI</Typography></Box>
          <Box className="ar-prose" ref={prose}>
            {remote.data?.fromDiscussion && <Box component="aside" className="ar-preview-notice">This excerpt is from the Hacker News discussion. Open the original for the linked article.</Box>}
            {remote.loading && !blocks.length ? <Typography component="p" variant="inherit" role="status">Loading article…</Typography> : blocks.length ? <>{blocks.map((block, index) => {
                const content = <>{articleTextRuns(block.runs).map((run, i) => run.url ? <MuiLink key={i} href={run.url} target="_blank" rel="noopener noreferrer"><Typography component={run.code ? 'code' : 'span'} variant="inherit" sx={{
                      fontWeight: run.bold ? 'bold' : undefined,
                      fontStyle: run.italic ? 'italic' : undefined,
                      fontFamily: run.code ? 'monospace' : undefined
                    }}>{run.text}</Typography></MuiLink> : <Typography key={i} component={run.code ? 'code' : 'span'} variant="inherit" sx={{
                    fontWeight: run.bold ? 'bold' : undefined,
                    fontStyle: run.italic ? 'italic' : undefined,
                    fontFamily: run.code ? 'monospace' : undefined
                  }}>{run.text}</Typography>)}</>;
                if (block.type === 'code') return <Box component="figure" key={index} className="ar-code"><Typography component="figcaption" variant="inherit">{block.language || 'Code example'}</Typography><Typography component="pre" variant="inherit"><Typography component="code" variant="inherit">{block.text}</Typography></Typography></Box>;
                if (block.type === 'heading') return <Typography key={index} component={block.level > 2 ? 'h3' : 'h2'} variant="inherit">{content}</Typography>;
                if (block.type === 'quote') return <Typography key={index} component="blockquote" variant="inherit">{content}</Typography>;
                if (block.type === 'list') return <List key={index} sx={{
                  listStyleType: 'disc',
                  pl: 3
                }}><ListItem sx={{
                    display: 'list-item'
                  }}>{content}</ListItem></List>;
                return <Typography key={index} component="p" variant="inherit" className={index === blocks.findIndex(item => item.type === 'paragraph') ? 'ar-lead' : undefined}>{content}</Typography>;
              })}</> : <Typography component="p" variant="inherit" className="ar-lead">{article.description || 'Read this story on the original publisher’s site.'}</Typography>}
            {remote.data?.truncated && <Box component="aside" className="ar-preview-notice">You’re reading an excerpt. Continue on the original site for the full article.</Box>}
            {(remote.error || !remote.loading && !blocks.length) && <Box component="aside" className="ar-preview-notice">The article body isn’t available here. Open the original to continue reading.{remote.error && <MuiButton type="button" onClick={remote.refresh}>Retry preview</MuiButton>}</Box>}
          </Box>
          <Box component="footer" className="ar-completion">{actions}</Box>
        </Box>
        <Box component="aside" className="ar-companion" aria-label="Reading companion">
          {takeaways.length > 0 && <Box component="section"><Typography component="h2" variant="inherit"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'lightbulb'}</MuiIcon>Key takeaways</Typography><Box component="ul">{takeaways.map((text, index) => <Box component="li" key={index}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 14
                }}>{'check'}</MuiIcon><Box component="span">{text}</Box></Box>)}</Box></Box>}
          <Box component="section" className="ar-drill"><Box component="header"><Typography component="h2" variant="inherit">Turn into practice</Typography><Typography component="code" variant="inherit">2 min</Typography></Box><Typography component="p" variant="inherit">Apply the main idea to a project and identify a trade-off or edge case in a 2-question drill.</Typography>
            <MuiButton type="button" onClick={() => setSheetOpen(true)}><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'bolt'}</MuiIcon>Start quick drill</MuiButton></Box>
          <Box component="section"><Typography component="h2" variant="inherit">Next in Tech Feed</Typography>{next.map(item => <MuiLink component={RouterLink} underline="none" key={item.id} replace to={'/app/feed/' + item.id} state={{
              article: item,
              queue,
              fromFeed: location.state?.fromFeed
            }}>
            <Typography component="code" variant="inherit" className={item.source === 'Hacker News' ? 'hn' : undefined}>{item.source}{item.minutes ? ' • ' + readingLabel(item) : ''}</Typography><Box component="span">{item.title}</Box></MuiLink>)}
            {!next.length && <Typography component="p" variant="inherit">You’re up to date with this reading queue. Return to Tech Feed for more stories.</Typography>}</Box>
        </Box>
      </Box>
      <Box className="ar-dock" sx={{ "& > button": { flex: 1, px: 0.5 } }}>{actions}</Box>
      <ContextualAI key={article.id} article={article} prose={prose} content={remote.data?.html} onPanelChange={setAiOpen} takeaways={takeaways} next={next} queue={queue} />
      <ReaderPractice article={article} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>}
  </Box>;
}
