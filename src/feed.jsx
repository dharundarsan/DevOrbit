import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Bookmark, Check, ChevronDown, CodeXml, Ellipsis, EyeOff, Film, Heart, Link2, Newspaper, Search, Share2, X } from 'lucide-react';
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

function ArticleActions({ article, readTarget, readAfter, reel }) {
  const { state, user, simple, pending, notify, queueReelReaction, flushReelReactions } = useApp();
  const item = state.articles[article.id] ?? {};
  const update = (value, enabled, message) => simple({ type: 'article', id: article.id, value, enabled }, { articleTitle: article.title, articleURL: article.url, message });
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
  const label = text => reel && <span>{text}</span>;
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
  return reel ? <div className="reel-actions">
    {like}{save}<Button type="button" aria-label="Share article" onClick={share}><Share2 size={16} /><span>Share</span></Button>{read}
    <div className="reel-desktop-actions">{source}{copyLink}{hide}</div>
    <Button type="button" className="reel-mobile-only" aria-label="More story actions" aria-haspopup="dialog" onClick={() => actionSheet.current.showModal()}><Ellipsis size={20} /><span>More</span></Button>
    <ReelSheet sheet={actionSheet} title="Story actions"><div className="row" onClick={event => {
      if (event.target.closest('button, a')) actionSheet.current.close();
    }}>{source}{copyLink}{hide}</div></ReelSheet>
  </div> : <div className="row article-actions">{source}{read}{save}{like}{copyLink}{hide}</div>;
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
  return article.topics.length > 0 && <div className="row">{article.topics.map(topic => <Badge key={topic}>{topic}</Badge>)}</div>;
}

function articleDate(article) {
  return (article.timestampKind === 'discussion' ? 'Discussed ' : 'Published ') + dateText(article.timestamp);
}

function FeedArticle({ article, expanded, onToggle }) {
  const [hover, setHover] = useState(null);
  const previewId = useId();
  const preview = useRef(null);
  const open = expanded || Boolean(hover);
  const previewRemote = useRemote(open ? '/articles/' + article.id + '/preview' : null);
  useEffect(() => {
    if (!hover) return;
    const dismiss = event => { if (event.key === 'Escape') setHover(null); };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [hover]);
  return <article className={cls('panel', 'article-card', expanded && 'expanded', !expanded && hover && 'hover-preview', hover === 'above' && 'hover-above')}
    onPointerEnter={event => {
      if (event.pointerType !== 'mouse' || expanded) return;
      const { top, bottom } = event.currentTarget.getBoundingClientRect();
      setHover(window.innerHeight - bottom < 130 && top >= 130 ? 'above' : 'below');
    }} onPointerLeave={() => setHover(null)}>
    <div className="source-icon" aria-hidden="true">{sourceMarks[article.source] || <Newspaper size={17} />}</div>
    <div className="article-main">
      <div className="article-meta">{[article.sources.join(' · '), articleDate(article), article.author, article.minutes && article.minutes + ' min read'].filter(Boolean).join(' · ')}</div>
      <h2><button className="article-toggle" type="button" aria-expanded={expanded} aria-controls={previewId} onClick={() => { setHover(null); onToggle(); }}>
        <span>{article.title}</span><ChevronDown size={18} />
      </button></h2>
      {!expanded && article.description && <p className="article-teaser">{article.description}</p>}
      <ArticleTopics article={article} />
      <ArticleActions article={article} readTarget={preview} readAfter={expanded ? 30000 : 0} />
    </div>
    <div className="article-preview" ref={preview} id={previewId} hidden={!open} aria-hidden={!expanded}>
      {open && <StoryPreview article={article} remote={previewRemote} />}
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

const modes = [['for-you', 'For you'], ['latest', 'Latest'], ['trending', 'Trending'], ['saved', 'Saved'], ['read', 'Read']];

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

export function Feed({ reels = false }) {
  const { state, user, flushReelReactions, reelSavedRevision } = useApp();
  const [mode, setMode] = useState(reels ? 'trending' : 'latest');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [cursor, setCursor] = useState('');
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(null);
  const [activeQuery, setActiveQuery] = useState('');
  const browseSheet = useRef(null);
  const personal = mode === 'saved' || mode === 'read';
  const rawMode = !user && personal ? 'latest' : mode;
  const remote = useRemote('/articles?' + new URLSearchParams({ mode: rawMode, source, q: activeQuery, cursor }), { poll: !reels && !personal && !cursor ? 15 * 60000 : 0, revision: user && mode === 'saved' ? reelSavedRevision : undefined });
  const items = (remote.data?.items || []).filter(article => personal ? state.articles[article.id]?.[mode] : !state.articles[article.id]?.hidden);
  const index = Math.min(selected, items.length - 1);
  const reset = (page = '') => {
    if (reels) flushReelReactions();
    setCursor(page);
    setSelected(0);
    setExpanded(null);
  };
  const moveReel = nextIndex => {
    if (index === nextIndex) return;
    flushReelReactions();
    setSelected(nextIndex);
  };
  const views = <Tabs items={modes} value={mode} onChange={value => { setMode(value); reset(); }} label="Article views" />;
  const filters = <form className="filter-row" onSubmit={event => { event.preventDefault(); setActiveQuery(query.trim()); reset(); }}>
      <label className="search-field"><Search size={17} /><input aria-label="Search articles" placeholder={reels ? 'Search stories…' : 'Search headlines or topics…'} value={query} onChange={event => setQuery(event.target.value)} /></label>
      <Button>Search</Button>
      <select aria-label="Sources" value={source} onChange={event => { setSource(event.target.value); reset(); }}>
        <option value="">All sources</option>
        {Object.keys(sourceMarks).map(name => <option key={name}>{name}</option>)}
      </select>
    </form>;
  const data = remote.data;
  const latest = data?.sources.filter(item => !source || source === item.name).map(item => item.updatedAt || '').sort().at(-1);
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
        <Button type="button" className="reel-browse reel-mobile-only" aria-label="Browse reels" aria-haspopup="dialog" onClick={() => browseSheet.current.showModal()}>{modes.find(([key]) => key === mode)[1]} <ChevronDown size={16} /></Button>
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
  return <Page eyebrow="Workspace" title="Tech Feed" description="Read what’s happening across engineering and software development."
    action={<Button to="/app/reels">Open Tech Reels <ArrowRight size={15} /></Button>}>
    {views}{filters}
    <Remote remote={remote}>{() => <div className="stack">
      {status}
      {!personal && data.events && <HeapEvents events={data.events} />}
      {items.length ? items.map(article => <FeedArticle key={article.id} article={article} expanded={expanded === article.id} onToggle={() => setExpanded(expanded === article.id ? null : article.id)} />) : empty}
      {pages}
    </div>}</Remote>
  </Page>;
}

export function Reels() { return <Feed reels />; }
