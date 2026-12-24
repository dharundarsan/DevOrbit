import { Link, useLocation, useMatch } from 'react-router-dom';
import ArticleReader from './article-reader.jsx';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Bookmark, Check, ChevronDown, CodeXml, Ellipsis, EyeOff, Film, Heart, Link2, Newspaper, Search, Share2, X } from 'lucide-react';
import { Brain, ListFilter, RefreshCw, TrendingUp, Zap } from 'lucide-react';
import { feedModes, feedDescriptions, feedSummary, rankFeed, storyDate, readMinutes, studyCard, articleOptions, selectFeedArticles, practiceNote } from '../shared/feed.js';
import './tech-feed.css';
import { safeURL } from '../shared/model.js';
import { Badge, Button, Empty, External, Page, Panel, Remote, Tabs, cls, dateText, useApp, useRemote } from './ui.jsx';

const articleSourceURL = (article, user) => user ? '/api/v1/articles/' + article.id + '/open' : safeURL(article.url);
const sourceMarks = { 'Hacker News': 'HN', 'DEV Community': 'DEV', 'Heap Heap Hurray': 'HHH' };
const heapEventsURL = 'https://events.heapheaphurray.com/';

function ReelSheet({ sheet, title, children }) {
  const heading = useId();
  return <dialog ref={sheet} className="reel-sheet" aria-labelledby={heading} onClick={event => {
    if (event.target === event.currentTarget) sheet.current.close();
  }}>
    <div className="reel-sheet-panel">
      <header><h2 id={heading}>{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={() => sheet.current.close()}><X size={20} /></button></header>
      <div className="reel-sheet-body">{children}</div>
    </div>
  </dialog>;
}

function ArticleActions({ article, readTarget, readAfter, reel, mode, queue, onOpen }) {
  const { state, user, act, simple, pending, notify, queueReelReaction, flushReelReactions } = useApp();
  const item = state.articles[article.id] ?? {};
  const practice = useRef(null);
  const [answer, setAnswer] = useState('');
  const update = (value, enabled, message) => simple({ type: 'article', id: article.id, value, enabled }, { ...articleOptions(article), message });
  const react = (value, message) => reel ? queueReelReaction({ id: article.id, value, enabled: !item[value] }) : update(value, !item[value], message);
  const markRead = useEffectEvent(() => { if (!item.read) update('read', true); });
  const stopReading = useRef(null);
  const actionSheet = useRef(null);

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
    }, { threshold: 0.5 });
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
    try { await navigator.clipboard.writeText(article.url); notify('Source link copied.'); }
    catch { notify('Could not copy. Open the source to get the link.'); }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: article.title, url: article.url }); }
    catch (error) { if (error.name !== 'AbortError') await copy(); }
  };
  const label = text => (reel || text === 'Save' || text === 'Saved') && <span>{text}</span>;
  const source = <External url={articleSourceURL(article, user)} kind="primary" className={reel ? 'reel-source' : undefined}>{reel ? 'Source' : 'Open source'}</External>;
  const read = <Button type="button" disabled={pending} aria-pressed={Boolean(item.read)} kind={item.read ? 'selected' : ''} onClick={() => {
    stopReading.current?.();
    update('read', !item.read, item.read ? 'Marked unread.' : 'Marked as read.');
  }}><Check size={16} /> <span>{item.read ? 'Read' : 'Mark read'}</span></Button>;
  const save = <Button type="button" disabled={!reel && pending} aria-pressed={Boolean(item.saved)} aria-label={item.saved ? 'Remove bookmark' : 'Save article'} kind={item.saved ? 'selected' : ''} onClick={() => react('saved', item.saved ? 'Bookmark removed.' : 'Article saved.')}><Bookmark size={16} />{label(item.saved ? 'Saved' : 'Save')}</Button>;
  const like = <Button type="button" disabled={!reel && pending} aria-pressed={Boolean(item.liked)} aria-label={item.liked ? 'Remove like' : 'Like article'} kind={item.liked ? 'selected' : ''} onClick={() => react('liked')}><Heart size={16} />{label(item.liked ? 'Liked' : 'Like')}</Button>;
  const copyLink = <Button type="button" aria-label="Copy source link" onClick={copy}><Link2 size={16} />{label('Copy link')}</Button>;
  const hide = <Button type="button" disabled={pending} aria-label={item.hidden ? 'Show article' : 'Hide article'} onClick={() => {
    if (reel) flushReelReactions();
    update('hidden', !item.hidden, item.hidden ? 'Article restored to discovery.' : 'Article hidden from discovery.');
  }}><EyeOff size={16} />{label(item.hidden ? 'Show' : 'Hide')}</Button>;
  if (!reel) {
    const revision = mode === 'read';
    const card = studyCard(article);
    const exists = state.cards.some(saved => saved.front === card.item.front);
    return <div className="tf-footer">
      <ArticleTopics article={article} />
      <div className="article-actions">
        {!revision && save}
        <button disabled={pending} onClick={() => {
          if (!revision) return practice.current.showModal();
          if (exists) return notify('Already in Daily Revision.');
          simple(card, { message: 'Flashcard added to Daily Revision.' });
        }}>
          {revision ? <Brain size={15} /> : <Zap size={15} />}
          {revision && exists ? 'Added' : revision ? <><span className="tf-wide">+ Smart Revision</span><span className="tf-phone">+ Revision</span></> : <>Practice<span className="tf-wide"> this</span></>}
        </button>
        <Link className="tf-open" to={'/app/feed/' + article.id} state={{ article, queue, fromFeed: true }} onClick={onOpen}>
          {revision ? 'Re-open' : 'Read'} <ArrowUpRight size={13}/>
        </Link>
      </div>
      <ReelSheet sheet={practice} title="Practice this idea">
        <form className="tf-study" onSubmit={async event => {
          event.preventDefault();
          try {
            await act(practiceNote(article, answer), { message: 'Your approach was saved to Knowledge Vault.' });
            practice.current.close();
            setAnswer('');
          } catch (error) { notify(error.message); }
        }}>
          <p>{article.title}</p>
          <p>Take two minutes to describe how you could apply this idea in a project. Include one trade-off.</p>
          <label>Your approach<textarea aria-label="Your approach" required maxLength={10000} value={answer} onChange={event => setAnswer(event.target.value)} /></label>
          <Button kind="primary" disabled={pending || !answer.trim()}>Save to Vault</Button>
        </form>
      </ReelSheet>
    </div>;
  }
  return <div className="reel-actions">
    {like}{save}<Button type="button" aria-label="Share article" onClick={share}><Share2 size={16} /><span>Share</span></Button>{read}
    <div className="reel-desktop-actions">{source}{copyLink}{hide}</div>
    <Button type="button" className="reel-mobile-only" aria-label="More story actions" aria-haspopup="dialog" onClick={() => actionSheet.current.showModal()}><Ellipsis size={20} /><span>More</span></Button>
    <ReelSheet sheet={actionSheet} title="Story actions"><div className="row" onClick={event => {
      if (event.target.closest('button, a')) actionSheet.current.close();
    }}>{source}{copyLink}{hide}</div></ReelSheet>
  </div>;
}

function previewParagraphs(html, remaining) {
  // The template is never mounted. Only its plain text is displayed.
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('script, style, pre, iframe, svg').forEach(node => node.remove());
  const paragraphs = [...template.content.querySelectorAll('p, li')].map(node => node.textContent.trim()).filter(Boolean);
  return (paragraphs.length ? paragraphs : [template.content.textContent.trim()]).slice(0, 5).flatMap(paragraph => {
    if (!paragraph || remaining <= 0) return [];
    const text = paragraph.length > remaining ? paragraph.slice(0, remaining).replace(/\s+\S*$/, '') + '…' : paragraph;
    remaining -= paragraph.length;
    return [text];
  });
}

function StoryPreview({ article, reel, remote: { data, loading } }) {
  const paragraphs = data?.html ? previewParagraphs(data.html, reel ? 900 : 1400) : [];
  const hasExcerpt = paragraphs.length > 0;
  return <div className="story-preview">
    {hasExcerpt && data.fromDiscussion && <small className="eyebrow">From the Hacker News discussion</small>}
    {hasExcerpt ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>{article.description || (loading ? 'Loading preview…' : 'Open the original source to read the full story.')}</p>}
  </div>;
}

function ArticleTopics({ article }) {
  return article.topics?.length > 0 && <div className="row">{article.topics.map(topic => <Badge key={topic}>{topic}</Badge>)}</div>;
}

function articleDate(article) {
  return (article.timestampKind === 'discussion' ? 'Discussed ' : 'Published ') + dateText(article.timestamp);
}

function FeedArticle({ article, mode, rank, match, queue, onOpen }) {
  return <article className="panel article-card">
    <div className="article-main">
      <div className="tf-line tf-meta"><div className="tf-meta-left">
        {mode === 'trending' && <span className="tf-badge rank">#{rank}</span>}
        <span className={cls('tf-badge', article.source === 'Hacker News' && 'hn', mode === 'read' && 'done', mode === 'for-you' && match && 'matched')}>
          {mode === 'read' ? 'Read' : mode === 'for-you' && match ? 'Matched: ' + match : article.source}
        </span>
        <span className="tf-wide">{[(mode === 'read' || mode === 'for-you' && match) && article.source, article.author, mode === 'trending' ? (article.popularity ?? 0) + (article.source === 'Hacker News' ? ' points' : ' reactions') : mode !== 'for-you' && storyDate(article)].filter(Boolean).join(' • ')}</span>
        {mode === 'trending' && <span className="tf-phone">{article.popularity ?? 0} {article.source === 'Hacker News' ? 'points' : 'reactions'}</span>}
      </div><code>{!article.minutes && '~'}{readMinutes(article)} min<span className="tf-wide"> read</span></code></div>
      <h2><Link id={'feed-article-' + article.id} className="article-toggle" to={'/app/feed/' + article.id} state={{ article, queue, fromFeed: true }} onClick={onOpen}>{article.title}</Link></h2>
      {article.description && <p className="article-teaser">{article.description}</p>}
      <p className="tf-phone tf-byline">{mode === 'read' ? [article.source, storyDate(article)].filter(Boolean).join(' • ') : mode === 'saved' ? [article.author, storyDate(article), article.topics?.[0]].filter(Boolean).join(' • ') : article.description || article.author || article.source}</p>
      <ArticleActions article={article} mode={mode} queue={queue} onOpen={onOpen}/>
    </div>
  </article>;
}

function Reel({ article, index, count, previous, next }) {
  const { user } = useApp();
  const card = useRef(null);
  const swipe = useRef(null);
  const scrolled = useRef(0);
  const previewSheet = useRef(null);
  const previewRemote = useRemote('/articles/' + article.id + '/preview');
  const sourceMeta = [article.author, articleDate(article), article.minutes && article.minutes + ' min read'].filter(Boolean).join(' · ');
  const canScroll = (body, distance, offset = body?.scrollTop) => body && (distance < 0 ? offset > 0 : offset + body.clientHeight < body.scrollHeight - 1);
  return <>
    <article ref={card} tabIndex={0} aria-label="Article viewer" className="reel-card" data-cover={index % 3} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      if (['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        ['ArrowDown', 'PageDown'].includes(event.key) ? next() : previous();
      }
    }} onTouchStart={event => {
      swipe.current = null;
      if (event.touches.length !== 1 || event.target.closest('button, a')) return;
      const body = event.target.closest('.reel-body');
      const { clientX: x, clientY: y } = event.touches[0];
      swipe.current = { x, y, body, offset: body?.scrollTop };
    }} onTouchCancel={() => { swipe.current = null; }} onTouchMove={event => {
      if (event.touches.length > 1) swipe.current = null;
    }} onTouchEnd={event => {
      if (!swipe.current) return;
      const { x, y, body, offset } = swipe.current;
      const { clientX, clientY } = event.changedTouches[0];
      const distance = y - clientY;
      swipe.current = null;
      if (Math.abs(distance) > Math.max(45, Math.abs(x - clientX)) && !canScroll(body, distance, offset)) distance > 0 ? next() : previous();
    }} onWheel={event => {
      if (canScroll(event.target.closest('.reel-body'), event.deltaY)) return;
      if (Math.abs(event.deltaY) > 33 && Date.now() - scrolled.current > 350) {
        scrolled.current = Date.now();
        event.deltaY > 0 ? next() : previous();
      }
    }}>
      <div className="reel-art reel-mobile-only" aria-hidden="true"><span><CodeXml size={56} strokeWidth={1.35} /></span></div>
      <div className="reel-top"><span className="eyebrow">{article.source}</span><span aria-live="polite" aria-label={'Story ' + (index + 1) + ' of ' + count}>{index + 1} / {count}</span></div>
      <div className="reel-body" key={article.id} tabIndex={0} aria-label="Story preview">
        <div className="reel-byline reel-mobile-only"><span className="reel-publisher" aria-hidden="true"><Newspaper size={17} /></span><div><strong>{article.source}</strong><small>{[article.author, article.minutes && article.minutes + ' min read'].filter(Boolean).join(' · ')}</small></div></div>
        <h2>{article.title}</h2>
        <small className="reel-meta">{sourceMeta}</small>
        <div className="reel-desktop-preview"><StoryPreview article={article} reel remote={previewRemote} /></div>
        {article.description && <p className="reel-teaser reel-mobile-only">{article.description}</p>}
        <Button type="button" className="reel-read-preview reel-mobile-only" aria-haspopup="dialog" onClick={() => previewSheet.current.showModal()}>Read preview <ArrowUpRight size={16} /></Button>
      </div>
      <div className="reel-topics"><ArticleTopics article={article} /></div>
      <div className="reel-position reel-mobile-only" aria-hidden="true"><span style={{ width: (index + 1) / count * 100 + '%' }} /></div>
    </article>
    <aside className="reel-rail" aria-label="Story actions">
      <div className="reel-controls"><Button aria-label="Previous story" disabled={index === 0} onClick={previous}><ArrowUp size={18} /></Button><Button aria-label="Next story" disabled={index >= count - 1} onClick={next}><ArrowDown size={18} /></Button></div>
      <ArticleActions article={article} readTarget={card} readAfter={8000} reel />
    </aside>
    <ReelSheet sheet={previewSheet} title={article.title}>
      <p className="reel-sheet-meta">{article.source}{sourceMeta && ' · ' + sourceMeta}</p>
      <ArticleTopics article={article} />
      <StoryPreview article={article} reel remote={previewRemote} />
      <External url={articleSourceURL(article, user)} kind="primary" className="reel-sheet-feed">Open source</External>
    </ReelSheet>
  </>;
}



function HeapEvents({ events }) {
  return <details className="panel">
    <summary><strong>Upcoming events from Heap Heap Hurray</strong></summary>
    {events.status === 'cached' && <p className="muted">Showing events from the last successful refresh.</p>}
    {events.items.map(event => {
      const start = dateText(event.start);
      const end = dateText(event.end);
      return <a className="list-row" href={safeURL(event.url)} target="_blank" rel="noopener noreferrer" key={event.url + event.start}>
        <span><strong>{event.title}</strong><small>{[end && end !== start ? start + ' – ' + end : start, event.location].filter(Boolean).join(' · ')}</small></span>
        <ArrowUpRight size={15} aria-hidden="true" />
      </a>;
    })}
    {!events.items.length && <p className="muted">{events.status === 'unavailable' ? 'The event preview is unavailable.' : 'No public events are listed right now.'}</p>}
    <div className="row">
      <External url={heapEventsURL} kind="text">Full Events Hub</External>
      <External url={heapEventsURL + 'call-for-speakers'} kind="text">Call for speakers</External>
    </div>
  </details>;
}

function FeedTools({ mode, summary, sources, refresh, latest, setTopic, topic, tune, sprint }) {

  const goal = 3;
  const remaining = Math.max(0, goal - summary.today);
  const sync = latest && new Date(latest);
  const context = {
    latest: <><div className="tf-line"><label>Daily reading</label><code>{summary.today} / {goal} reads</code></div>
      <progress max={goal} value={summary.today} aria-label="Daily reading" />
      <p>{remaining ? `Read ${remaining} more article${remaining === 1 ? '' : 's'} or turn a saved read into a 2-minute Practice prompt.` : 'Daily reading goal complete.'}</p></>,
    'for-you': <><div className="tf-line"><label>Feed personalization</label><code>{summary.interests.length ? 'Active' : 'Explore'}</code></div>
      <p>{summary.plan ? 'Ranking using your pinned ' + summary.plan + ' and saved engineering topics.' : 'Choose topics to personalize your feed.'}</p>
      <button onClick={tune}>Adjust topic weights</button></>,
    trending: <><h3><TrendingUp size={16} color="#fbbf24" /> Rising topics today</h3>
      {summary.topics.slice(0, 3).map(([name, count]) => <button className="tf-line" key={name} onClick={() => setTopic(name)}>{name}<code>{count} {count === 1 ? 'article' : 'articles'}</code></button>)}</>,
    saved: <><label>Saved queue</label><div><b>{summary.minutes} min</b> across {summary.saved} saved reads</div>
      <button className="sprint" disabled={!summary.minutes} onClick={sprint}>Start 10-min reading sprint</button></>,
    read: <><label>Reading history</label><div><b>{summary.month}</b> articles read this month</div>
      <p>{summary.revisions} Smart Revision cards created from Tech Feed.</p></>,
  };
  return <aside className="tf-rail">
    <section>{context[mode]}</section>
    {mode === 'latest' && <section><h3>Topics in your plans</h3><div className="tf-pills">
      {['All topics', ...new Set([...summary.interests, ...summary.topics.map(([name]) => name)])].slice(0, 6).map(name =>
        <button key={name} aria-pressed={(topic || 'All topics') === name} onClick={() => setTopic(name === 'All topics' ? '' : name)}>{name}</button>)}
    </div></section>}
    {['latest', 'for-you'].includes(mode) && <section>
      <div className="tf-line"><h3>Sources</h3><button onClick={refresh}><RefreshCw size={13} /> Refresh</button></div>
      {sources.map(item => <div key={item.name} className="tf-line tf-source" data-status={item.status}>{item.name}<code title={item.updatedAt}>{item.status}</code></div>)}
      {sync && <small>Last synced {storyDate({ timestamp: latest })}</small>}
    </section>}
  </aside>;
}

function Sprint({ end, stop }) {
  const [seconds, setSeconds] = useState(600);
  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [end]);
  return <div className="tf-summary">{seconds ? 'Reading sprint · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Sprint complete'}<button onClick={stop}>End sprint</button></div>;
}

export function Feed({ reels = false }) {
  const { state, user, notify, flushReelReactions, reelSavedRevision } = useApp();
  const [mode, setMode] = useState(reels ? 'trending' : 'latest');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [cursor, setCursor] = useState('');
  const [selected, setSelected] = useState(0);
  const readerId = useMatch('/app/feed/:articleId')?.params.articleId;
  const location = useLocation();
  const feedScroll = useRef(0);
  const previousReader = useRef(null);
  useLayoutEffect(() => {
    if (!readerId && previousReader.current) {
      window.scrollTo(0, feedScroll.current);
      document.getElementById('feed-article-' + previousReader.current)?.focus({ preventScroll: true });
    }
    previousReader.current = readerId;
  }, [readerId]);
  const [activeQuery, setActiveQuery] = useState('');
  const browseSheet = useRef(null);
  const [searching, setSearching] = useState(false);
  const [end, setEnd] = useState(null);
  const startSprint = () => setEnd(Date.now() + 600000);
  const tune = useRef(null);
  const storageKey = 'feed-topics:' + (user?.id || 'guest');
  const [preferences, setPreferences] = useState({ key: '', topics: [] });
  const preferred = preferences.key === storageKey ? preferences.topics : [];
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setPreferences({ key: storageKey, topics: Array.isArray(saved) ? saved.filter(value => typeof value === 'string') : [] });
    } catch { setPreferences({ key: storageKey, topics: [] }); }
  }, [storageKey]);
  const personal = mode === 'saved' || mode === 'read';
  const rawMode = !user && personal ? 'latest' : mode;
  const remote = useRemote('/articles?' + new URLSearchParams({ mode: rawMode, source, q: activeQuery, cursor, order: mode === 'read' ? 'activity' : '' }), { poll: !reels && !personal && !cursor ? 15 * 60000 : 0, revision: user && mode === 'saved' ? reelSavedRevision : undefined });
  const items = selectFeedArticles(state, remote.data?.items || [], { mode, source, query: activeQuery, guest: !user });
  const index = Math.min(selected, items.length - 1);
  const reset = (page = '') => {
    if (reels) flushReelReactions();
    setCursor(page);
    setSelected(0);
  };
  const moveReel = nextIndex => {
    if (index === nextIndex) return;
    flushReelReactions();
    setSelected(nextIndex);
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
  const views = <Tabs items={feedModes} value={mode} onChange={value => { setMode(value); reset(); }} label="Article views" />;
  const filters = <form className="filter-row" onSubmit={event => { event.preventDefault(); setActiveQuery(query.trim()); reset(); }}>
      <label className="search-field"><Search size={17} /><input aria-label="Search articles" placeholder={reels ? 'Search stories…' : 'Search headlines or topics…'} value={query} onChange={event => setQuery(event.target.value)} /></label>
      <Button>Search</Button>
      <select aria-label="Sources" value={source} onChange={event => { setSource(event.target.value); reset(); }}>
        <option value="">All sources</option>
        {Object.keys(sourceMarks).map(name => <option key={name}>{name}</option>)}
      </select>
    </form>;
  const data = remote.data || (!user && personal ? { items: [], sources: [], cursor: null } : null);
  const feedRemote = data && !remote.data ? { ...remote, data } : remote;
  const latest = data?.sources?.filter(item => !source || source === item.name).map(item => item.updatedAt || '').sort().at(-1);
  const status = data && <div className="row source-row">
    {data.sources.map(item => <Badge tone={item.status === 'live' ? 'green' : item.status === 'cached' ? 'amber' : ''} key={item.name} title={item.updatedAt}>{item.name} · {item.status}{item.latestAt && ' · newest ' + new Date(item.latestAt).toLocaleDateString()}</Badge>)}
    {latest && <small className="muted">Last successful sync {new Date(latest).toLocaleString()}</small>}
    <Button kind="text" onClick={() => { if (reels) flushReelReactions(); remote.refresh(); }}>Refresh</Button>
  </div>;
  const pages = data && <div className="row feed-pages">
    {cursor && <Button onClick={() => reset()}>Back to first page</Button>}
    {data.cursor && <Button onClick={() => reset(data.cursor)}>More articles <ArrowRight size={15} /></Button>}
    {items.length > 0 && !data.cursor && <small className="muted">You’ve reached the end of this feed.</small>}
  </div>;
  const empty = <Panel className="feed-empty"><Empty icon={Newspaper} title={personal ? 'Nothing here yet' : 'No articles found'} detail={personal ? 'Use the bookmark or read action to add an article here.' : 'Change your filters or refresh the available sources.'} /></Panel>;
  if (reels) return <div className="reel-layout">
    <aside className="reel-sidebar" aria-label="Reel filters">
      <Page title={<><span className="reel-heading-icon reel-mobile-only" aria-hidden="true"><Film size={19} /></span>Tech Reels</>} action={<>
        <Button className="reel-feed-link" to="/app/feed">Open feed <ArrowRight size={15} /></Button>
        <Button type="button" className="reel-browse reel-mobile-only" aria-label="Browse reels" aria-haspopup="dialog" onClick={() => browseSheet.current.showModal()}>{feedModes.find(([key]) => key === mode)[1]} <ChevronDown size={16} /></Button>
      </>}>
        <div className="reel-list-views">{views}</div>
        <div className="reel-desktop-tools">{filters}{status}{pages}</div>
        <details className="reel-mobile-tools"><summary><Search size={16} /> Search and sources <ChevronDown size={16} /></summary>{filters}{status}{pages}</details>
      </Page>
    </aside>
    <ReelSheet sheet={browseSheet} title="Browse reels">
      {views}{filters}{status}{pages}<Button className="reel-sheet-feed" to="/app/feed">Open Tech Feed <ArrowRight size={15} /></Button>
    </ReelSheet>
    <Remote remote={remote}>{() => items.length ? <Reel article={items[index]} index={index} count={items.length}
      previous={() => moveReel(Math.max(0, index - 1))} next={() => moveReel(Math.min(items.length - 1, index + 1))} /> : empty}</Remote>
  </div>;
  const summary = feedSummary(state, items);
  const ordered = rankFeed(items, mode === 'for-you' ? summary.interests : [], mode === 'for-you' ? preferred : []);
  if (readerId && !reels) return <ArticleReader key={readerId} id={readerId}
    initialArticle={location.state?.article?.id === readerId ? location.state.article : items.find(article => article.id === readerId) || state.articles[readerId]?.story}
    queue={location.state?.queue || ordered.map(item => item.article)}/>;
  const setTopic = value => { setQuery(value); setActiveQuery(value); reset(); };
  const lastSync = latest && new Date(latest);
  const count = mode === 'saved' ? summary.saved : summary.read;
  return <div className={cls('tech-stream', 'tf-' + mode, searching && 'finding')}>
    <header className="tf-heading"><div><h1>Tech Feed</h1><p>{feedDescriptions[mode]}</p></div>
      <Link to="/app/reels"><Film size={16}/>Open Tech Reels <ArrowRight size={14}/></Link>
    </header>
    <div className="tf-bar">
      <Tabs items={feedModes.map(([id, title]) => [id, id === mode && personal ? title + ' (' + count + ')' : title])}
        value={mode} label="Article views" onChange={id => { setMode(id); setSource(''); setTopic(''); }} />
      <form onSubmit={event => { event.preventDefault(); setTopic(query.trim()); }}>
        <label><ListFilter size={14}/><input type="search" aria-label="Search articles" placeholder={mode === 'saved' ? 'Search saved reads' : mode === 'read' ? 'Search read history' : 'Filter headlines or topics'}
          value={query} onChange={e => { setQuery(e.target.value); if (!e.target.value) setTopic(''); }} /></label>
        {!personal && <select aria-label="Sources" value={source} onChange={event => { setSource(event.target.value); reset(); }}>
          <option value="">All sources</option>
          {Object.keys(sourceMarks).map(name => <option key={name}>{name}</option>)}
        </select>}
        <button className="tf-phone">Search</button>
      </form>
    </div>
    <Remote remote={feedRemote}>{() => <>
      {mode === 'latest' && <div className="tf-summary tf-phone">Daily reading: {summary.today} of 3 done
        <button onClick={remote.refresh}>{lastSync ? 'Synced ' + Math.max(0, Math.floor((Date.now() - lastSync.getTime()) / 60000)) + 'm ago' : 'Refresh'}</button></div>}
      {mode === 'for-you' && <div className="tf-summary tf-phone">Ranked by your active plans<button onClick={() => tune.current.showModal()}>Tune</button></div>}
      {mode === 'saved' && <div className="tf-summary tf-phone">{summary.saved} saved reads • ~{summary.minutes} min total<button disabled={!items.length} onClick={startSprint}>Sprint</button></div>}
      {end && <Sprint key={end} end={end} stop={() => setEnd(null)} />}
      <div className="tf-grid"><section className="tf-list" aria-label="Engineering articles">
        {!personal && data.events && <details><summary>Community events</summary><HeapEvents events={data.events} /></details>}
        {ordered.length ? ordered.map(({ article, match }, i) => <FeedArticle key={article.id} article={article} mode={mode} match={match} rank={i + 1}
          queue={ordered.map(item => item.article)} onOpen={() => { feedScroll.current = window.scrollY; }} />) : empty}
        {pages}
      </section>
      <FeedTools mode={mode} summary={summary} sources={data.sources ?? []} latest={latest} refresh={remote.refresh}
        setTopic={setTopic} topic={activeQuery} tune={() => tune.current.showModal()} sprint={startSprint} />
      </div>
    </>}</Remote>
    <ReelSheet sheet={tune} title="Adjust topic weights">
      <p>Choose topics to prioritize in For you.</p>
      <div className="tf-pills">{[...new Set([...preferred, ...summary.interests, ...summary.topics.map(([name]) => name)])].map(name =>
        <button key={name} aria-pressed={preferred.includes(name)} onClick={() => {
          const values = preferred.includes(name) ? preferred.filter(item => item !== name) : [...preferred, name];
          setPreferences({ key: storageKey, topics: values });
          try { localStorage.setItem(storageKey, JSON.stringify(values)); }
          catch { notify('Topic preferences could not be saved in this browser.'); }
        }}>{name}</button>)}</div>
      <Button onClick={() => tune.current.close()}>Done</Button>
    </ReelSheet>
  </div>;
}

export function Reels() { return <Feed reels />; }
