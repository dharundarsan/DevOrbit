import ContextualAI from './contextual-ai.jsx';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Check, CircleCheck, ExternalLink, Lightbulb, X, Zap } from 'lucide-react';
import { articleOptions, readMinutes, storyDate } from '../shared/feed.js';
import { articleBlocks, readerPracticeNote, readerTakeaways } from '../shared/article-reader.js';
import { safeURL } from '../shared/model.js';
import { useApp, useRemote } from './ui.jsx';
import './article-reader.css';

function Inline({ runs }) {
  return runs?.map((run, index) => {
    if (run.text !== undefined) return run.text;
    const children = <Inline runs={run.children}/>;
    if (run.type === 'code') return <code key={index}>{children}</code>;
    if (run.type === 'strong') return <strong key={index}>{children}</strong>;
    if (run.type === 'em') return <em key={index}>{children}</em>;
    return run.url ? <a key={index} href={run.url} target="_blank" rel="noopener noreferrer">{children}</a> : <span key={index}>{children}</span>;
  });
}

export function Prose({ blocks }) {
  const lead = blocks.findIndex(block => block.type === 'paragraph');
  return blocks.map((block, index) => {
    if (block.type === 'code') return <figure key={index} className="ar-code">
      <figcaption>{block.language || 'Code example'}</figcaption><pre><code>{block.text}</code></pre>
    </figure>;
    const content = <Inline runs={block.runs}/>;
    if (block.type === 'heading') return block.level > 2 ? <h3 key={index}>{content}</h3> : <h2 key={index}>{content}</h2>;
    if (block.type === 'quote') return <blockquote key={index}>{content}</blockquote>;
    if (block.type === 'list') return <ul key={index}><li>{content}</li></ul>;
    return <p key={index} className={index === lead ? 'ar-lead' : undefined}>{content}</p>;
  });
}

export function ReaderPractice({ article, sheet }) {
  const { act, pending, notify } = useApp();
  const heading = useId();
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const [error, setError] = useState('');
  return <dialog ref={sheet} className="ar-practice" aria-labelledby={heading} onClick={event => {
    if (event.target === event.currentTarget && !pending) sheet.current.close();
  }}><form onSubmit={async event => {
    event.preventDefault();
    setError('');
    try {
      await act(readerPracticeNote(article, application, tradeoff));
      sheet.current.close();
      setApplication(''); setTradeoff('');
      notify('Your practice answers were saved to Knowledge Vault.');
    } catch (failure) { setError(failure.message); }
  }}>
    <header><h2 id={heading}>Practice this · 2 min</h2><button type="button" aria-label="Close practice" onClick={() => sheet.current.close()}><X size={20}/></button></header>
    <p>{article.title}</p>
    <label>How would you apply this idea in a project?<textarea required maxLength={4500} value={application} onChange={event => setApplication(event.target.value)}/></label>
    <label>What trade-off or edge case would you test?<textarea required maxLength={4500} value={tradeoff} onChange={event => setTradeoff(event.target.value)}/></label>
    {error && <p role="alert">{error}</p>}
    <button className="ar-primary" disabled={pending || !application.trim() || !tradeoff.trim()}>Save to Vault</button>
  </form></dialog>;
}

export default function ArticleReader({ id, initialArticle, queue = [] }) {
  const { state, user, pending, simple } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const valid = /^[a-f0-9]{28}$/.test(id);
  const remote = useRemote(valid ? '/articles/' + id + '/preview' : null);
  const article = remote.data?.article || initialArticle;
  const record = state.articles[id] ?? {};
  const blocks = useMemo(() => articleBlocks(remote.data?.html, article?.url), [remote.data?.html, article?.url]);
  const takeaways = article ? readerTakeaways(article, blocks) : [];
  const [aiOpen,setAiOpen]=useState(false);
  useEffect(()=>setAiOpen(false),[id]);
  const sheet = useRef(null);
  const prose = useRef(null);
  const title = useRef(null);
  const back = () => location.state?.fromFeed ? navigate(-1) : navigate('/app/feed', { replace: true });
  const update = (value, enabled, message) => simple({ type: 'article', id, value, enabled }, { ...articleOptions(article), message });
  const markRead = useEffectEvent(() => { if (!record.read) update('read', true); });
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [id]);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [article?.id]);
  useEffect(() => {
    if (!article || record.read || !blocks.length || !prose.current) return;
    let remaining = 30000;
    let started = null;
    let timer;
    let visible = false;
    let completed = false;
    const sync = () => {
      if (completed) return;
      if (started !== null) { remaining -= performance.now() - started; started = null; clearTimeout(timer); }
      if (!visible || document.hidden) return;
      started = performance.now();
      timer = setTimeout(() => { completed = true; markRead(); }, Math.max(0, remaining));
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(prose.current);
    document.addEventListener('visibilitychange', sync);
    return () => { clearTimeout(timer); observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [article?.id, record.read, blocks.length]);
  const original = article ? user ? '/api/v1/articles/' + id + '/open' : safeURL(article.url) : '';
  const save = article && <button type="button" className="ar-save" disabled={pending} aria-pressed={Boolean(record.saved)} aria-label={record.saved ? 'Remove bookmark' : 'Save to Vault'}
    onClick={() => update('saved', !record.saved, record.saved ? 'Bookmark removed.' : 'Article saved.')}>
    <Bookmark size={15}/><span>{record.saved ? 'Saved to Vault' : 'Save to Vault'}</span></button>;
  const source = original && <a className="ar-original" href={original} target="_blank" rel="noopener noreferrer" aria-label="Open original article"><span>Open original</span><ExternalLink size={14}/></a>;
  const actions = article && <>
    <button type="button" className="ar-mark" disabled={pending} aria-pressed={Boolean(record.read)} onClick={() => update('read', !record.read, record.read ? 'Marked unread.' : 'Marked as read.')}>
      <CircleCheck size={16}/><span>{record.read ? 'Read' : <><span className="ar-desktop">Mark as read</span><span className="ar-mobile">Mark read</span></>}</span>
    </button>
    <button type="button" className="ar-primary" onClick={() => sheet.current.showModal()}><Zap size={16}/><span>Practice this<span className="ar-desktop"> (2 min)</span></span></button>
  </>;
  const position = queue.findIndex(item => item.id === id);
  const next = queue.slice(position + 1).filter(item => item.id !== id && !state.articles[item.id]?.hidden).slice(0, 2);
  return <div className={'article-reader'+(aiOpen?' ai-panel-open':'')}>
    <header className="ar-topbar">
      <div className="ar-back-area"><button type="button" onClick={back} aria-label="Back to Tech Feed"><ArrowLeft size={16}/><span>Back to Tech Feed</span></button><span className="ar-context">Tech Feed / Article Reader</span></div>
      <code className="ar-mobile">{article && <>{!article.minutes && '~'}{readMinutes(article)} min read</>}</code>
      <div className="ar-top-actions"><code className="ar-desktop ar-selection-hint">Highlight any text to ask AI</code>{save}{source}</div>
    </header>
    {!article ? <div className="ar-missing" role="status"><h1 ref={title} tabIndex={-1}>{remote.loading ? 'Loading article…' : 'Article unavailable'}</h1>
      <p>{remote.error || (!remote.loading && 'Return to the feed to choose another story.')}</p>{remote.error && <button onClick={remote.refresh}>Try again</button>}
      <button onClick={back}>Back to Tech Feed</button></div> : <>
      <div className="ar-grid">
        <article className="ar-paper" aria-label="Article reader">
          <header className="ar-article-header">
            <div className="ar-meta"><div><span className={'ar-source' + (article.source === 'Hacker News' ? ' hn' : '')}>{article.source}</span><span className="ar-desktop">{[article.author, storyDate(article)].filter(Boolean).join(' • ')}</span></div>
              <code className="ar-desktop">{!article.minutes && '~'}{readMinutes(article)} min read</code><span className="ar-mobile">{storyDate(article)}</span></div>
            <h1 ref={title} tabIndex={-1}>{article.title}</h1>
            <div className="ar-tags ar-desktop">{article.topics?.map(topic => <span key={topic}>{topic}</span>)}</div>
            <p className="ar-mobile ar-author">{[article.author && 'By ' + article.author, article.topics?.join(', ')].filter(Boolean).join(' • ')}</p>
          </header>
          <section className="ar-callout ar-mobile ar-selection-hint"><p>Select text or tap a paragraph to ask DevOrbit AI</p></section>
          <div className="ar-prose" ref={prose}>
            {remote.data?.fromDiscussion && <aside className="ar-preview-notice">This excerpt is from the Hacker News discussion. Open the original for the linked article.</aside>}
            {remote.loading && !blocks.length ? <p role="status">Loading article…</p> : blocks.length ? <Prose blocks={blocks}/> : <p className="ar-lead">{article.description || 'Read this story on the original publisher’s site.'}</p>}
            {remote.data?.truncated && <aside className="ar-preview-notice">You’re reading an excerpt. Continue on the original site for the full article.</aside>}
            {(remote.error || !remote.loading && !blocks.length) && <aside className="ar-preview-notice">The article body isn’t available here. Open the original to continue reading.{remote.error && <button onClick={remote.refresh}>Retry preview</button>}</aside>}
          </div>
          <footer className="ar-completion">{actions}</footer>
        </article>
        <aside className="ar-companion" aria-label="Reading companion">
          {takeaways.length > 0 && <section><h2><Lightbulb size={16}/>Key takeaways</h2><ul>{takeaways.map((text, index) => <li key={index}><Check size={14}/><span>{text}</span></li>)}</ul></section>}
          <section className="ar-drill"><header><h2>Turn into practice</h2><code>2 min</code></header><p>Apply the main idea to a project and identify a trade-off or edge case in a 2-question drill.</p>
            <button type="button" onClick={() => sheet.current.showModal()}><Zap size={16}/>Start quick drill</button></section>
          <section><h2>Next in Tech Feed</h2>{next.map(item => <Link key={item.id} replace to={'/app/feed/' + item.id} state={{ article: item, queue, fromFeed: location.state?.fromFeed }}>
            <code className={item.source === 'Hacker News' ? 'hn' : undefined}>{item.source} • {!item.minutes && '~'}{readMinutes(item)} min</code><span>{item.title}</span></Link>)}
            {!next.length && <p>You’re up to date with this reading queue. Return to Tech Feed for more stories.</p>}</section>
        </aside>
      </div>
      <div className="ar-dock">{actions}</div>
      <ContextualAI key={article.id} article={article} prose={prose} content={remote.data?.html} onPanelChange={setAiOpen} takeaways={takeaways} next={next} queue={queue}/>
      <ReaderPractice article={article} sheet={sheet}/>
    </>}
  </div>;
}
