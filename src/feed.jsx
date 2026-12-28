import { Card, DialogTitle, DialogContent, Accordion, AccordionSummary, AccordionDetails, Dialog, Alert, Box, FormLabel, IconButton, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, Skeleton, ToggleButton, ToggleButtonGroup, Typography, TextField } from '@mui/material';
import ReadingReels from './reading-reels.jsx';
import { Link as RouterLink, useLocation, useMatch } from 'react-router-dom';
import ArticleReader from './article-reader.jsx';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { feedModes, feedDescriptions, feedSummary, rankFeed, storyDate, readMinutes, studyCard, articleOptions, selectFeedArticles, practiceNote } from '../shared/feed.js';
import './tech-feed.css';
import { safeURL } from '../shared/model.js';
import { cls, dateText, useApp, useRemote } from './ui.jsx';
const articleSourceURL = (article, user) => user ? '/api/v1/articles/' + article.id + '/open' : safeURL(article.url);
const sourceMarks = {
  'Hacker News': 'HN',
  'DEV Community': 'DEV',
  'Heap Heap Hurray': 'HHH'
};
const heapEventsURL = 'https://events.heapheaphurray.com/';
function ArticleActions({
  article,
  readTarget,
  readAfter,
  reel,
  mode,
  queue,
  onOpen
}) {
  const {
    state,
    user,
    act,
    simple,
    pending,
    notify,
    queueReelReaction,
    flushReelReactions
  } = useApp();
  const item = state.articles[article.id] ?? {};
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [answer, setAnswer] = useState('');
  const update = (value, enabled, message) => simple({
    type: 'article',
    id: article.id,
    value,
    enabled
  }, {
    ...articleOptions(article),
    message
  });
  const react = (value, message) => reel ? queueReelReaction({
    id: article.id,
    value,
    enabled: !item[value]
  }) : update(value, !item[value], message);
  const markRead = useEffectEvent(() => {
    if (!item.read) update('read', true);
  });
  const stopReading = useRef(null);
  const [actionSheetOpen, setActionSheetOpen] = useState(false);
  useEffect(() => {
    if (!readAfter) return;
    let remaining = readAfter;
    let started = null;
    let timer;
    let visible = false;
    let stopped = false;
    const sync = () => {
      if (stopped) return;
      if (started !== null) {
        remaining -= performance.now() - started;
        clearTimeout(timer);
        started = null;
      }
      if (!visible || document.hidden) return;
      started = performance.now();
      timer = setTimeout(() => {
        if (document.hidden) return;
        stop();
        markRead();
      }, Math.max(0, remaining));
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      sync();
    }, {
      threshold: 0.5
    });
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      stopReading.current = null;
    };
    observer.observe(readTarget.current);
    document.addEventListener('visibilitychange', sync);
    stopReading.current = stop;
    return stop;
  }, [article.id, readTarget, readAfter, user]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(article.url);
      notify('Source link copied.');
    } catch {
      notify('Could not copy. Open the source to get the link.');
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({
        title: article.title,
        url: article.url
      });
    } catch (error) {
      if (error.name !== 'AbortError') await copy();
    }
  };
  const source = articleSourceURL(article, user) && <MuiButton variant="outlined" href={articleSourceURL(article, user)} className={" " + "primary" + " " + (reel ? 'reel-source' : undefined)} target="_blank" rel="noopener noreferrer">{reel ? 'Source' : 'Open source'}<MuiIcon aria-hidden="true" sx={{
      fontSize: 13
    }}>{'open_in_new'}</MuiIcon></MuiButton>;
  const read = <ToggleButton value="toggle" className={" " + (item.read ? 'selected' : '')} type="button" disabled={pending} selected={Boolean(item.read)} onClick={() => {
    stopReading.current?.();
    update('read', !item.read, item.read ? 'Marked unread.' : 'Marked as read.');
  }}><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'check'}</MuiIcon> <Box component="span">{item.read ? 'Read' : 'Mark read'}</Box></ToggleButton>;
  const save = <ToggleButton value="toggle" className={" " + (item.saved ? 'selected' : '')} type="button" disabled={!reel && pending} selected={Boolean(item.saved)} aria-label={item.saved ? 'Remove bookmark' : 'Save article'} onClick={() => react('saved', item.saved ? 'Bookmark removed.' : 'Article saved.')}><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'bookmark_border'}</MuiIcon>{(reel || (item.saved ? 'Saved' : 'Save') === 'Save' || (item.saved ? 'Saved' : 'Save') === 'Saved') && <Box component="span">{item.saved ? 'Saved' : 'Save'}</Box>}</ToggleButton>;
  const like = <ToggleButton value="toggle" className={" " + (item.liked ? 'selected' : '')} type="button" disabled={!reel && pending} selected={Boolean(item.liked)} aria-label={item.liked ? 'Remove like' : 'Like article'} onClick={() => react('liked')}><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'favorite_border'}</MuiIcon>{(reel || (item.liked ? 'Liked' : 'Like') === 'Save' || (item.liked ? 'Liked' : 'Like') === 'Saved') && <Box component="span">{item.liked ? 'Liked' : 'Like'}</Box>}</ToggleButton>;
  const copyLink = <MuiButton variant="outlined" type="button" aria-label="Copy source link" onClick={copy}><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'link'}</MuiIcon>{(reel || 'Copy link' === 'Save' || 'Copy link' === 'Saved') && <Box component="span">{'Copy link'}</Box>}</MuiButton>;
  const hide = <MuiButton variant="outlined" type="button" disabled={pending} aria-label={item.hidden ? 'Show article' : 'Hide article'} onClick={() => {
    if (reel) flushReelReactions();
    update('hidden', !item.hidden, item.hidden ? 'Article restored to discovery.' : 'Article hidden from discovery.');
  }}><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'visibility_off'}</MuiIcon>{(reel || (item.hidden ? 'Show' : 'Hide') === 'Save' || (item.hidden ? 'Show' : 'Hide') === 'Saved') && <Box component="span">{item.hidden ? 'Show' : 'Hide'}</Box>}</MuiButton>;
  if (!reel) {
    const revision = mode === 'read';
    const card = studyCard(article);
    const exists = state.cards.some(saved => saved.front === card.item.front);
    return <Box className="tf-footer">
      {Boolean(article.topics?.length) && <Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}>{article.topics.map(topic => <MuiChip size="small" label={topic} key={topic} />)}</Box>}
      <Box className="article-actions">
        {!revision && save}
        <MuiButton type="button" disabled={pending} onClick={() => {
          if (!revision) return setPracticeOpen(true);
          if (exists) return notify('Already in Daily Revision.');
          simple(card, {
            message: 'Flashcard added to Daily Revision.'
          });
        }}>
          {revision ? <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'psychology'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'bolt'}</MuiIcon>}
          {revision && exists ? 'Added' : revision ? <><Box component="span" className="tf-wide" sx={{
              "@media(max-width:800px)": {
                display: "none"
              }
            }}>+ Smart Revision</Box><Box component="span" className="tf-phone">+ Revision</Box></> : <>Practice<Box component="span" className="tf-wide" sx={{
              "@media(max-width:800px)": {
                display: "none"
              }
            }}> this</Box></>}
        </MuiButton>
        <MuiButton component={RouterLink} variant="contained" className="tf-open" to={'/app/feed/' + article.id} state={{
          article,
          queue,
          fromFeed: true
        }} onClick={onOpen}>
          {revision ? 'Re-open' : 'Read'} <MuiIcon aria-hidden="true" sx={{
            fontSize: 13
          }}>{'north_east'}</MuiIcon>
        </MuiButton>
      </Box>
      <Dialog aria-labelledby="reel-practice-title" open={practiceOpen} disablePortal onClose={() => setPracticeOpen(false)} slotProps={{
        container: {
          sx: {
            alignItems: 'flex-end'
          }
        },
        paper: {
          "aria-label": "Practice this idea",
          className: 'reel-sheet',
          sx: {
            m: 0,
            width: 'min(100%, 520px)',
            maxWidth: 'none',
            background: 'transparent'
          }
        }
      }}>
      <Paper elevation={0} className="reel-sheet-panel">
        <DialogTitle component="header" id="reel-practice-heading"><Typography component="h2" variant="inherit" id="reel-practice-title">{"Practice this idea"}</Typography><IconButton aria-label="Close" onClick={() => setPracticeOpen(false)}><MuiIcon aria-hidden="true" sx={{
                fontSize: 20
              }}>{'close'}</MuiIcon></IconButton></DialogTitle>
        <DialogContent className="reel-sheet-body">
        <Box component="form" className="tf-study" onSubmit={async event => {
              event.preventDefault();
              try {
                await act(practiceNote(article, answer), {
                  message: 'Your approach was saved to Knowledge Vault.'
                });
                setPracticeOpen(false);
                setAnswer('');
              } catch (error) {
                notify(error.message);
              }
            }}>
          <Typography component="p" variant="inherit">{article.title}</Typography>
          <Typography component="p" variant="inherit">Take two minutes to describe how you could apply this idea in a project. Include one trade-off.</Typography>
          <TextField multiline required value={answer} onChange={event => setAnswer(event.target.value)} slotProps={{
                htmlInput: {
                  "aria-label": "Your approach",
                  "maxLength": 10000
                }
              }} label={"Your approach"} fullWidth size="small" sx={{
                minWidth: 0
              }} />
          <MuiButton variant="contained" type="submit" disabled={pending || !answer.trim()}>Save to Vault</MuiButton>
        </Box>
      </DialogContent>
      </Paper>
    </Dialog>
    </Box>;
  }
  return <Box className="reel-actions">
    {like}{save}<MuiButton variant="outlined" type="button" aria-label="Share article" onClick={share}><MuiIcon aria-hidden="true" sx={{
        fontSize: 16
      }}>{'share'}</MuiIcon><Box component="span">Share</Box></MuiButton>{read}
    <Box className="reel-desktop-actions">{source}{copyLink}{hide}</Box>
    <MuiButton variant="outlined" className="reel-mobile-only" type="button" aria-label="More story actions" aria-haspopup="dialog" onClick={() => setActionSheetOpen(true)}><MuiIcon aria-hidden="true" sx={{
        fontSize: 20
      }}>{'more_horiz'}</MuiIcon><Box component="span">More</Box></MuiButton>
    <Dialog aria-labelledby="reel-actions-title" open={actionSheetOpen} disablePortal onClose={() => setActionSheetOpen(false)} slotProps={{
      container: {
        sx: {
          alignItems: 'flex-end'
        }
      },
      paper: {
        "aria-label": "Story actions",
        className: 'reel-sheet',
        sx: {
          m: 0,
          width: 'min(100%, 520px)',
          maxWidth: 'none',
          background: 'transparent'
        }
      }
    }}>
      <Paper elevation={0} className="reel-sheet-panel">
        <DialogTitle component="header" id="reel-actions-heading"><Typography component="h2" variant="inherit" id="reel-actions-title">{"Story actions"}</Typography><IconButton aria-label="Close" onClick={() => setActionSheetOpen(false)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 20
            }}>{'close'}</MuiIcon></IconButton></DialogTitle>
        <DialogContent className="reel-sheet-body"><Box onClick={event => {
            if (event.target.closest('button, a')) setActionSheetOpen(false);
          }} sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}>{source}{copyLink}{hide}</Box></DialogContent>
      </Paper>
    </Dialog>
  </Box>;
}
function Sprint({
  end,
  stop
}) {
  const [seconds, setSeconds] = useState(600);
  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [end]);
  return <Box className="tf-summary">{seconds ? 'Reading sprint · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Sprint complete'}<MuiButton type="button" onClick={stop}>End sprint</MuiButton></Box>;
}
export function Feed() {
  const reels = Boolean(useMatch('/app/reels/*'));
  const {
    state,
    user,
    notify,
    flushReelReactions,
    reelSavedRevision
  } = useApp();
  const [mode, setMode] = useState(reels ? 'trending' : 'latest');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [cursor, setCursor] = useState('');
  const readerId = useMatch('/app/feed/:articleId')?.params.articleId;
  const location = useLocation();
  const feedScroll = useRef(0);
  const previousReader = useRef(null);
  useLayoutEffect(() => {
    if (!readerId && previousReader.current) {
      window.scrollTo(0, feedScroll.current);
      document.getElementById('feed-article-' + previousReader.current)?.focus({
        preventScroll: true
      });
    }
    previousReader.current = readerId;
  }, [readerId]);
  const [activeQuery, setActiveQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [end, setEnd] = useState(null);
  const startSprint = () => setEnd(Date.now() + 600000);
  const [tuneOpen, setTuneOpen] = useState(false);
  const storageKey = 'feed-topics:' + (user?.id || 'guest');
  const [preferences, setPreferences] = useState({
    key: '',
    topics: []
  });
  const preferred = preferences.key === storageKey ? preferences.topics : [];
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setPreferences({
        key: storageKey,
        topics: Array.isArray(saved) ? saved.filter(value => typeof value === 'string') : []
      });
    } catch {
      setPreferences({
        key: storageKey,
        topics: []
      });
    }
  }, [storageKey]);
  const personal = mode === 'saved' || mode === 'read';
  const rawMode = !user && personal ? 'latest' : mode;
  const remote = useRemote('/articles?' + new URLSearchParams({
    mode: rawMode,
    source,
    q: activeQuery,
    cursor,
    order: mode === 'read' ? 'activity' : ''
  }), {
    poll: !reels && !personal && !cursor ? 15 * 60000 : 0,
    revision: user && mode === 'saved' ? reelSavedRevision : undefined
  });
  const items = selectFeedArticles(state, remote.data?.items || [], {
    mode,
    source,
    query: activeQuery,
    guest: !user
  });
  const reset = (page = '') => {
    if (reels) flushReelReactions();
    setCursor(page);
  };
  useEffect(() => {
    if (reels) return;
    const toggle = () => setSearching(previous => !previous);
    window.addEventListener('toggle-feed-search', toggle);
    return () => window.removeEventListener('toggle-feed-search', toggle);
  }, [reels]);
  useEffect(() => {
    if (reels || query.trim() === activeQuery) return;
    const timer = setTimeout(() => {
      setActiveQuery(query.trim());
      setCursor('');
    }, 300);
    return () => clearTimeout(timer);
  }, [query, activeQuery, reels]);
  const data = remote.data || (!user && personal ? {
    items: [],
    sources: [],
    cursor: null
  } : null);
  const feedRemote = data && !remote.data ? {
    ...remote,
    data
  } : remote;
  const latest = data?.sources?.filter(item => !source || source === item.name).map(item => item.updatedAt || '').sort().at(-1);
  const pages = data && <Box className="feed-pages" sx={{
    display: "flex",
    alignItems: "center",
    gap: 1,
    flexWrap: "wrap"
  }}>
    {cursor && <MuiButton variant="outlined" type="button" onClick={() => reset()}>Back to first page</MuiButton>}
    {data.cursor && <MuiButton variant="outlined" type="button" onClick={() => reset(data.cursor)}>More articles <MuiIcon aria-hidden="true" sx={{
        fontSize: 15
      }}>{'arrow_forward'}</MuiIcon></MuiButton>}
    {items.length > 0 && !data.cursor && <Typography component="small" variant="inherit" sx={{
      color: "text.secondary"
    }}>You’ve reached the end of this feed.</Typography>}
  </Box>;
  const empty = <Paper component="section" elevation={0} className="feed-empty" sx={{
    minWidth: 0,
    border: 1,
    borderColor: "divider",
    borderRadius: 2,
    bgcolor: "background.paper",
    p: 2.5
  }}><Box sx={{
      textAlign: "center",
      p: 3,
      color: "text.secondary"
    }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
          fontSize: 22
        }}>{"newspaper"}</MuiIcon></Box><Typography component="strong" variant="inherit">{personal ? 'Nothing here yet' : 'No articles found'}</Typography>{(personal ? 'Use the bookmark or read action to add an article here.' : 'Change your filters or refresh the available sources.') && <Typography component="p" variant="inherit">{personal ? 'Use the bookmark or read action to add an article here.' : 'Change your filters or refresh the available sources.'}</Typography>}</Box></Paper>;
  if (reels) return <ReadingReels items={items} remote={remote} mode={mode} setMode={value => {
    setMode(value);
    reset();
  }} source={source} setSource={value => {
    setSource(value);
    reset();
  }} query={query} setQuery={value => {
    setQuery(value);
    setActiveQuery(value);
    reset();
  }} more={data?.cursor ? () => reset(data.cursor) : null} />;
  const summary = feedSummary(state, items);
  const ordered = rankFeed(items, mode === 'for-you' ? summary.interests : [], mode === 'for-you' ? preferred : []);
  const queue = ordered.map(item => item.article);
  if (readerId && !reels) return <ArticleReader key={readerId} id={readerId} initialArticle={location.state?.article?.id === readerId ? location.state.article : items.find(article => article.id === readerId) || state.articles[readerId]?.story} queue={location.state?.queue || queue} />;
  const setTopic = value => {
    setQuery(value);
    setActiveQuery(value);
    reset();
  };
  const lastSync = latest && new Date(latest);
  const count = mode === 'saved' ? summary.saved : summary.read;
  const feedGoal = 3;
  const feedRemaining = Math.max(0, feedGoal - summary.today);
  const feedSync = latest && new Date(latest);
  const feedContext = {
    latest: <><Box className="tf-line"><FormLabel component="label">Daily reading</FormLabel><Typography component="code" variant="inherit">{summary.today} / {feedGoal} reads</Typography></Box>
      <LinearProgress variant="determinate" value={summary.today * 100 / feedGoal} aria-label="Daily reading" />
      <Typography component="p" variant="inherit">{feedRemaining ? `Read ${feedRemaining} more article${feedRemaining === 1 ? '' : 's'} or turn a saved read into a 2-minute Practice prompt.` : 'Daily reading goal complete.'}</Typography></>,
    'for-you': <><Box className="tf-line"><FormLabel component="label">Feed personalization</FormLabel><Typography component="code" variant="inherit">{summary.interests.length ? 'Active' : 'Explore'}</Typography></Box>
      <Typography component="p" variant="inherit">{summary.plan ? 'Ranking using your pinned ' + summary.plan + ' and saved engineering topics.' : 'Choose topics to personalize your feed.'}</Typography>
      <MuiButton type="button" onClick={() => setTuneOpen(true)}>Adjust topic weights</MuiButton></>,
    trending: <><Typography component="h3" variant="inherit"><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }} color="#fbbf24">{'trending_up'}</MuiIcon> Rising topics today</Typography>
      {summary.topics.slice(0, 3).map(([name, count]) => <MuiButton type="button" className="tf-line" key={name} onClick={() => setTopic(name)}>{name}<Typography component="code" variant="inherit">{count} {count === 1 ? 'article' : 'articles'}</Typography></MuiButton>)}</>,
    saved: <><FormLabel component="label">Saved queue</FormLabel><Box><Typography component="b" variant="inherit">{summary.minutes} min</Typography> across {summary.saved} saved reads</Box>
      <MuiButton type="button" className="sprint" disabled={!summary.minutes} onClick={startSprint}>Start 10-min reading sprint</MuiButton></>,
    read: <><FormLabel component="label">Reading history</FormLabel><Box><Typography component="b" variant="inherit">{summary.month}</Typography> articles read this month</Box>
      <Typography component="p" variant="inherit">{summary.revisions} Smart Revision cards created from Tech Feed.</Typography></>
  };
  return <Box className={cls('tech-stream', 'tf-' + mode, searching && 'finding')}>
    <Box component="header" className="tf-heading"><Box><Typography component="h1" variant="inherit">Tech Feed</Typography><Typography component="p" variant="inherit">{feedDescriptions[mode]}</Typography></Box>
      <MuiButton variant="outlined" component={RouterLink} to="/app/reels" sx={{ flexShrink: 0 }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'movie'}</MuiIcon>Open Tech Reels <MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'arrow_forward'}</MuiIcon></MuiButton>
    </Box>
    <Box className="tf-bar">
      <ToggleButtonGroup exclusive aria-label="Article views" value={mode} onChange={(_, next) => {
        if (next !== null) (id => {
          setMode(id);
          setSource('');
          setTopic('');
        })(next);
      }} sx={{
        display: "flex",
        maxWidth: "100%",
        overflowX: "auto",
        mb: 2
      }}>{feedModes.map(([id, title]) => [id, id === mode && personal ? title + ' (' + count + ')' : title]).map(item => {
          const [key, label] = Array.isArray(item) ? item : [item, item];
          return <ToggleButton key={key} value={key} sx={{ whiteSpace: "nowrap", flexShrink: 0, px: { xs: 0.5, sm: 1.5 }, fontSize: { xs: 12, sm: 14 } }} className={key === mode ? " selected" : ""}>{label}</ToggleButton>;
        })}</ToggleButtonGroup>
      <Box component="form" onSubmit={event => {
        event.preventDefault();
        setTopic(query.trim());
      }}>
        <TextField type="search" placeholder={mode === 'saved' ? 'Search saved reads' : mode === 'read' ? 'Search read history' : 'Filter headlines or topics'} value={query} onChange={e => {
          setQuery(e.target.value);
          if (!e.target.value) setTopic('');
        }} slotProps={{
          htmlInput: {
            "aria-label": "Search articles"
          }
        }} label="Search articles" fullWidth size="small" sx={{
          minWidth: 0
        }} />
        {!personal && <TextField value={source} onChange={event => {
          setSource(event.target.value);
          reset();
        }} slotProps={{
          htmlInput: {
            "aria-label": "Sources"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Sources" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}>
          <option value="">All sources</option>
          {Object.keys(sourceMarks).map(name => <option key={name}>{name}</option>)}
        </TextField>}
        <MuiButton type="submit" className="tf-phone">Search</MuiButton>
      </Box>
    </Box>
    <> {feedRemote.loading && !feedRemote.data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{feedRemote.error && <Alert severity="error" className="error" action={feedRemote.refresh ? <MuiButton color="inherit" onClick={feedRemote.refresh}>Retry</MuiButton> : null}>{feedRemote.error}</Alert>}{feedRemote.data != null && <>
      {mode === 'latest' && <Box className="tf-summary tf-phone">Daily reading: {summary.today} of 3 done
        <MuiButton type="button" onClick={remote.refresh}>{lastSync ? 'Synced ' + Math.max(0, Math.floor((Date.now() - lastSync.getTime()) / 60000)) + 'm ago' : 'Refresh'}</MuiButton></Box>}
      {mode === 'for-you' && <Box className="tf-summary tf-phone">Ranked by your active plans<MuiButton type="button" onClick={() => setTuneOpen(true)}>Tune</MuiButton></Box>}
      {mode === 'saved' && <Box className="tf-summary tf-phone">{summary.saved} saved reads • ~{summary.minutes} min total<MuiButton type="button" disabled={!items.length} onClick={startSprint}>Sprint</MuiButton></Box>}
      {end && <Sprint key={end} end={end} stop={() => setEnd(null)} />}
      <Box className="tf-grid"><Box component="section" className="tf-list" aria-label="Engineering articles">
        {!personal && data.events && <Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Community events</AccordionSummary><AccordionDetails sx={{
                  p: 0
                }}><Accordion sx={{
                    minWidth: 0,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                    bgcolor: "background.paper",
                    p: 2.5
                  }}><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}><Typography component="strong" variant="inherit">Upcoming events from Heap Heap Hurray</Typography></AccordionSummary><AccordionDetails sx={{
                      p: 0
                    }}>
    {data.events.status === 'cached' && <Typography component="p" variant="inherit" sx={{
                        color: "text.secondary"
                      }}>Showing events from the last successful refresh.</Typography>}
    {data.events.items.map(event => {
                        const start = dateText(event.start);
                        const end = dateText(event.end);
                        return <MuiLink underline="none" className="list-row" href={safeURL(event.url)} target="_blank" rel="noopener noreferrer" key={event.url + event.start}>
        <Box component="span"><Typography component="strong" variant="inherit">{event.title}</Typography><Typography component="small" variant="inherit">{[end && end !== start ? start + ' – ' + end : start, event.location].filter(Boolean).join(' · ')}</Typography></Box>
        <MuiIcon baseClassName="material-symbols-outlined" sx={{
                            fontSize: 15
                          }} aria-hidden="true">{'north_east'}</MuiIcon>
      </MuiLink>;
                      })}
    {!data.events.items.length && <Typography component="p" variant="inherit" sx={{
                        color: "text.secondary"
                      }}>{data.events.status === 'unavailable' ? 'The event preview is unavailable.' : 'No public events are listed right now.'}</Typography>}
    <Box sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        flexWrap: "wrap"
                      }}>
      {heapEventsURL && <MuiButton variant="outlined" href="https://events.heapheaphurray.com/" target="_blank" rel="noopener noreferrer">Full Events Hub<MuiIcon aria-hidden="true" sx={{
                            fontSize: 13
                          }}>{'open_in_new'}</MuiIcon></MuiButton>}
      {heapEventsURL + 'call-for-speakers' && <MuiButton variant="outlined" href="https://events.heapheaphurray.com/call-for-speakers" target="_blank" rel="noopener noreferrer">Call for speakers<MuiIcon aria-hidden="true" sx={{
                            fontSize: 13
                          }}>{'open_in_new'}</MuiIcon></MuiButton>}
    </Box>
  </AccordionDetails></Accordion></AccordionDetails></Accordion>}
        {ordered.length ? ordered.map(({
                article,
                match
              }, i) => <Card key={article.id} component="article" elevation={0} className="article-card" sx={{
                minWidth: 0,
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                bgcolor: "background.paper",
                p: 2.5
              }}>
    <Box className="article-main">
      <Box className="tf-line tf-meta"><Box className="tf-meta-left">
        {mode === 'trending' && <MuiChip size="small" label={'#' + (i + 1)} color={mode === "read" ? "success" : mode === "for-you" && match ? "primary" : article.source === "Hacker News" ? "warning" : "default"} />}
        <MuiChip size="small" label={mode === 'read' ? 'Read' : mode === 'for-you' && match ? 'Matched: ' + match : article.source} color={mode === "read" ? "success" : mode === "for-you" && match ? "primary" : article.source === "Hacker News" ? "warning" : "default"} />
        <Box component="span" className="tf-wide" sx={{
                        "@media(max-width:800px)": {
                          display: "none"
                        }
                      }}>{[(mode === 'read' || mode === 'for-you' && match) && article.source, article.author, mode === 'trending' ? (article.popularity ?? 0) + (article.source === 'Hacker News' ? ' points' : ' reactions') : mode !== 'for-you' && storyDate(article)].filter(Boolean).join(' • ')}</Box>
        {mode === 'trending' && <Box component="span" className="tf-phone">{article.popularity ?? 0} {article.source === 'Hacker News' ? 'points' : 'reactions'}</Box>}
      </Box><Typography component="code" variant="inherit">{!article.minutes && '~'}{readMinutes(article)} min<Box component="span" className="tf-wide" sx={{
                        "@media(max-width:800px)": {
                          display: "none"
                        }
                      }}> read</Box></Typography></Box>
      <Typography component="h2" variant="inherit"><MuiLink component={RouterLink} underline="none" id={'feed-article-' + article.id} className="article-toggle" to={'/app/feed/' + article.id} state={{
                      article,
                      queue,
                      fromFeed: true
                    }} onClick={() => {
                      feedScroll.current = window.scrollY;
                    }}>{article.title}</MuiLink></Typography>
      {article.description && <Typography component="p" variant="inherit" className="article-teaser">{article.description}</Typography>}
      <Typography component="p" variant="inherit" className="tf-phone tf-byline">{mode === 'read' ? [article.source, storyDate(article)].filter(Boolean).join(' • ') : mode === 'saved' ? [article.author, storyDate(article), article.topics?.[0]].filter(Boolean).join(' • ') : article.description || article.author || article.source}</Typography>
      <ArticleActions article={article} mode={mode} queue={queue} onOpen={() => {
                    feedScroll.current = window.scrollY;
                  }} />
    </Box>
  </Card>) : empty}
        {pages}
      </Box>
      <Box component="aside" className="tf-rail">
    <Box component="section">{feedContext[mode]}</Box>
    {mode === 'latest' && <Box component="section"><Typography component="h3" variant="inherit">Topics in your plans</Typography><Box className="tf-pills">
      {['All topics', ...new Set([...summary.interests, ...summary.topics.map(([name]) => name)])].slice(0, 6).map(name => <ToggleButton value="toggle" selected={(activeQuery || 'All topics') === name} type="button" key={name} onClick={() => setTopic(name === 'All topics' ? '' : name)}>{name}</ToggleButton>)}
    </Box></Box>}
    {['latest', 'for-you'].includes(mode) && <Box component="section">
      <Box className="tf-line"><Typography component="h3" variant="inherit">Sources</Typography><MuiButton type="button" onClick={remote.refresh}><MuiIcon aria-hidden="true" sx={{
                      fontSize: 13
                    }}>{'refresh'}</MuiIcon> Refresh</MuiButton></Box>
      {(data.sources ?? []).map(item => <Box key={item.name} className="tf-line tf-source" data-status={item.status}>{item.name}<Typography component="code" variant="inherit" title={item.updatedAt}>{item.status}</Typography></Box>)}
      {feedSync && <Typography component="small" variant="inherit">Last synced {storyDate({
                    timestamp: latest
                  })}</Typography>}
    </Box>}
  </Box>
      </Box>
    </>}</>}</>
    <Dialog aria-labelledby="feed-tune-title" open={tuneOpen} disablePortal onClose={() => setTuneOpen(false)} slotProps={{
      container: {
        sx: {
          alignItems: 'flex-end'
        }
      },
      paper: {
        "aria-label": "Adjust topic weights",
        className: 'reel-sheet',
        sx: {
          m: 0,
          width: 'min(100%, 520px)',
          maxWidth: 'none',
          background: 'transparent'
        }
      }
    }}>
      <Paper elevation={0} className="reel-sheet-panel">
        <DialogTitle component="header" id="feed-tune-heading"><Typography component="h2" variant="inherit" id="feed-tune-title">{"Adjust topic weights"}</Typography><IconButton aria-label="Close" onClick={() => setTuneOpen(false)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 20
            }}>{'close'}</MuiIcon></IconButton></DialogTitle>
        <DialogContent className="reel-sheet-body">
      <Typography component="p" variant="inherit">Choose topics to prioritize in For you.</Typography>
      <Box className="tf-pills">{[...new Set([...preferred, ...summary.interests, ...summary.topics.map(([name]) => name)])].map(name => <ToggleButton value="toggle" selected={preferred.includes(name)} type="button" key={name} onClick={() => {
              const values = preferred.includes(name) ? preferred.filter(item => item !== name) : [...preferred, name];
              setPreferences({
                key: storageKey,
                topics: values
              });
              try {
                localStorage.setItem(storageKey, JSON.stringify(values));
              } catch {
                notify('Topic preferences could not be saved in this browser.');
              }
            }}>{name}</ToggleButton>)}</Box>
      <MuiButton variant="outlined" type="button" onClick={() => setTuneOpen(false)}>Done</MuiButton>
    </DialogContent>
      </Paper>
    </Dialog>
  </Box>;
}
