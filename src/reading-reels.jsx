import { Alert, Box, Button as MuiButton, Link as MuiLink, ToggleButton, Typography, List, ListItem, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { articleBlocks, readerTakeaways, articleTextRuns } from '../shared/article-reader.js';
import { articleOptions, readingLabel, storyDate, practiceNote } from '../shared/feed.js';
import { ReaderPractice } from './article-reader.jsx';
import { useApp, useRemote } from './ui.jsx';
import './reading-reels.css';
export default function ReadingReels({
  items,
  remote,
  mode,
  setMode,
  source,
  setSource,
  query,
  setQuery,
  more
}) {
  const {
    state,
    user,
    act,
    simple,
    pending,
    notify
  } = useApp();
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState(16);
  const [focus, setFocus] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [completed, setCompleted] = useState([]);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const current = Math.min(index, Math.max(0, items.length - 1));
  const article = items[current];
  const preview = useRemote(article ? '/articles/' + article.id + '/preview' : null);
  const blocks = articleBlocks(preview.data?.html, article?.url);
  const takeaway = article && readerTakeaways(article, blocks)[0];
  const record = state.articles[article?.id] || {};
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setSeconds(value => value + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setIndex(0);
  }, [mode, source, query]);
  const move = offset => {
    setIndex(value => Math.max(0, Math.min(items.length - 1, value + offset)));
    window.scrollTo(0, 0);
  };
  const save = () => simple({
    type: 'article',
    id: article.id,
    value: 'saved',
    enabled: !record.saved
  }, articleOptions(article));
  const finish = async () => {
    try {
      if (!record.read) await act({
        type: 'article',
        id: article.id,
        value: 'read',
        enabled: true
      }, articleOptions(article));
      setCompleted(value => [...new Set([...value, article.id])]);
      if (current < items.length - 1) move(1);else if (more) {
        more();
        setIndex(0);
      } else notify('Reading queue complete.');
    } catch (error) {
      notify(error.message);
    }
  };
  useEffect(() => {
    const keyboard = event => {
      if (practiceOpen || event.target.closest('input,textarea,select,[role=dialog],button,a')) return;
      if (event.key.toLowerCase() === 'j') {
        event.preventDefault();
        move(1);
      }
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        move(-1);
      }
      if (event.key.toLowerCase() === 's' && article) {
        event.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });
  return <Box className={'reading-reels' + (focus ? ' rr-focus' : '')} style={{
    '--reading-size': size + 'px'
  }}>
    <Box component="header" className="rr-header"><MuiLink component={RouterLink} underline="none" to="/app/feed">← <Box component="span">Back to feed</Box></MuiLink><Box component="span">Tech Feed / Tech Reels</Box>
      <Box><TextField placeholder="Search reels" value={query} onChange={e => setQuery(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Search reels"
          }
        }} size="small" fullWidth={true} sx={{
          minWidth: 0
        }} /><TextField value={source} onChange={e => setSource(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Reel sources"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Reel sources" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="">All sources</option>{['DEV Community', 'Hacker News', 'Heap Heap Hurray'].map(name => <option key={name}>{name}</option>)}</TextField></Box>
      <MuiButton type="button" className="rr-phone" onClick={() => setSize(value => value === 16 ? 19 : 16)} aria-label="Change text size">Aa</MuiButton>
    </Box>
    <Box className="rr-title"><Typography component="h1" variant="inherit">Tech Reels</Typography><Typography component="p" variant="inherit">Deep, distraction-free engineering reads—built for long, focused sessions.</Typography></Box>
    <Box className="rr-toolbar"><Box><MuiButton type="button" aria-label="Decrease text size" disabled={size <= 14} onClick={() => setSize(size - 1)}>A−</MuiButton><Box component="span">{size}px</Box><MuiButton type="button" aria-label="Increase text size" disabled={size >= 24} onClick={() => setSize(size + 1)}>A+</MuiButton><ToggleButton value="toggle" selected={focus} type="button" onClick={() => setFocus(!focus)}>⛶ Focus</ToggleButton></Box>
      <Box>{[['for-you', 'For you'], ['latest', 'Latest'], ['trending', 'Trending'], ['saved', 'Saved']].map(([id, label]) => <ToggleButton value="toggle" selected={mode === id} type="button" key={id} onClick={() => setMode(id)}>{label}</ToggleButton>)}</Box></Box>
    {remote.error && <Alert severity="error">{remote.error} <MuiButton type="button" onClick={remote.refresh}>Retry</MuiButton></Alert>}
    {!article ? <Typography component="p" variant="inherit">{remote.loading ? 'Loading stories…' : 'No stories in this view. Change your filters or save an article.'}</Typography> : <Box className="rr-grid">
      <Box component="article" className="rr-paper" aria-label="Reel reader" key={article.id}>
        <Box className="rr-session"><Box component="span">Session: {Math.floor(seconds / 60)} min · {current + 1} of {items.length}</Box><Box component="span">{article.minutes ? readingLabel(article) + ' read' : ''}</Box></Box>
        <Box component="header"><Box className="rr-meta"><Box component="span">{article.source}</Box><Typography component="small" variant="inherit">{[article.author, storyDate(article)].filter(Boolean).join(' • ')}</Typography></Box><Typography component="h2" variant="inherit">{article.title}</Typography></Box>
        {blocks[0]?.type === 'paragraph' && <Box className="ar-prose rr-prose"><>{blocks.slice(0, 1).map((block, index) => {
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
              return <Typography key={index} component="p" variant="inherit" className={index === blocks.slice(0, 1).findIndex(item => item.type === 'paragraph') ? 'ar-lead' : undefined}>{content}</Typography>;
            })}</></Box>}
        {takeaway && <Box component="aside" className="rr-takeaway"><Box><Typography component="strong" variant="inherit">HIGHLIGHTED TAKEAWAY</Typography><MuiButton type="button" disabled={pending} onClick={() => simple(practiceNote(article, takeaway), {
              message: 'Quote saved to Vault.'
            })}>Save quote</MuiButton></Box><Typography component="p" variant="inherit">{takeaway}</Typography></Box>}
        <Box className="ar-prose rr-prose">{preview.data?.fromDiscussion && <Typography component="p" variant="inherit" className="rr-notice">From the Hacker News discussion.</Typography>}{blocks.length ? <>{(blocks[0]?.type === 'paragraph' ? blocks.slice(1) : blocks).map((block, index) => {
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
              return <Typography key={index} component="p" variant="inherit" className={index === (blocks[0]?.type === 'paragraph' ? blocks.slice(1) : blocks).findIndex(item => item.type === 'paragraph') ? 'ar-lead' : undefined}>{content}</Typography>;
            })}</> : <Typography component="p" variant="inherit">{preview.loading ? 'Loading article…' : article.description || 'Open the original for the full article.'}</Typography>}
          {(preview.error || preview.data?.truncated || !preview.loading && !blocks.length) && <Typography component="p" variant="inherit" className="rr-notice">Showing the available excerpt. Continue on the original site for the full story.</Typography>}</Box>
        <Box component="footer" sx={{
          "@media(max-width:800px)": {
            "& .MuiButton-root": { flex: "1 1 110px", px: 0.5 },
            "& .rr-next": { flexBasis: "100%" }
          }
        }}><MuiButton type="button" disabled={pending} onClick={save}>{record.saved ? 'Saved to Vault' : 'Save to Vault'}</MuiButton><MuiButton type="button" onClick={() => setPracticeOpen(true)}>ϟ Practice (2 min)</MuiButton><MuiLink underline="none" href={user ? '/api/v1/articles/' + article.id + '/open' : article.url} target="_blank" rel="noopener noreferrer">Original ↗</MuiLink><MuiButton type="button" variant="contained" className="rr-next" disabled={pending} onClick={finish}>Mark read &amp; Next →</MuiButton></Box>
        <ReaderPractice article={article} open={practiceOpen} onClose={() => setPracticeOpen(false)} />
      </Box>
      <Box component="aside" className="rr-queue"><Box component="section"><Typography component="h3" variant="inherit">Reading session <Typography component="small" variant="inherit">{Math.floor(seconds / 60)}m active</Typography></Typography><Typography component="p" variant="inherit">{completed.length} of {items.length} reels read this session. Keyboard: J / K to move, S to save.</Typography></Box><Box component="section"><Typography component="h3" variant="inherit">Up next in queue <Typography component="small" variant="inherit">{Math.max(0, items.length - current - 1)} left</Typography></Typography>{items.slice(current + 1, current + 4).map((item, offset) => <MuiButton type="button" key={item.id} onClick={() => move(offset + 1)} sx={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            textAlign: "left",
            gap: 0.75,
            mt: 1.25
          }}><Typography component="small" variant="inherit">{current + offset + 2} / {items.length} · {item.source}{item.minutes ? ' · ' + readingLabel(item) : ''}</Typography><Typography component="strong" variant="inherit">{item.title}</Typography></MuiButton>)}{current === items.length - 1 && <Typography component="p" variant="inherit">You’ve reached the end of this queue.</Typography>}</Box></Box>
    </Box>}
  </Box>;
}
