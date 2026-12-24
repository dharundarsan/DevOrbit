import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { articleBlocks, readerTakeaways } from '../shared/article-reader.js';
import { articleOptions, readMinutes, storyDate, practiceNote } from '../shared/feed.js';
import { Prose, ReaderPractice } from './article-reader.jsx';
import { useApp, useRemote } from './ui.jsx';
import './reading-reels.css';

export default function ReadingReels({ items, remote, mode, setMode, source, setSource, query, setQuery, more }) {
  const { state, user, act, simple, pending, notify } = useApp();
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState(16);
  const [focus, setFocus] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [completed, setCompleted] = useState([]);
  const practice = useRef(null);
  const current = Math.min(index, Math.max(0, items.length - 1));
  const article = items[current];
  const preview = useRemote(article ? '/articles/' + article.id + '/preview' : null);
  const blocks = articleBlocks(preview.data?.html, article?.url);
  const takeaway = article && readerTakeaways(article, blocks)[0];
  const record = state.articles[article?.id] || {};
  useEffect(() => { const timer = setInterval(() => { if (!document.hidden) setSeconds(value => value + 1); }, 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { setIndex(0); }, [mode, source, query]);
  const move = offset => { setIndex(value => Math.max(0, Math.min(items.length - 1, value + offset))); window.scrollTo(0, 0); };
  const save = () => simple({ type: 'article', id: article.id, value: 'saved', enabled: !record.saved }, articleOptions(article));
  const finish = async () => {
    try {
      if (!record.read) await act({ type: 'article', id: article.id, value: 'read', enabled: true }, articleOptions(article));
      setCompleted(value => [...new Set([...value, article.id])]);
      if (current < items.length - 1) move(1); else if (more) { more(); setIndex(0); } else notify('Reading queue complete.');
    } catch (error) { notify(error.message); }
  };
  useEffect(() => {
    const keyboard = event => {
      if (event.target.closest('input,textarea,select,dialog,button,a')) return;
      if (event.key.toLowerCase() === 'j') { event.preventDefault(); move(1); }
      if (event.key.toLowerCase() === 'k') { event.preventDefault(); move(-1); }
      if (event.key.toLowerCase() === 's' && article) { event.preventDefault(); save(); }
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });
  return <div className={'reading-reels' + (focus ? ' rr-focus' : '')} style={{ '--reading-size': size + 'px' }}>
    <header className="rr-header"><Link to="/app/feed">← <span>Back to feed</span></Link><span>Tech Feed / Tech Reels</span>
      <div><input aria-label="Search reels" placeholder="Search reels" value={query} onChange={e => setQuery(e.target.value)}/><select aria-label="Reel sources" value={source} onChange={e => setSource(e.target.value)}><option value="">All sources</option>{['DEV Community','Hacker News','Heap Heap Hurray'].map(name => <option key={name}>{name}</option>)}</select></div>
      <button className="rr-phone" onClick={() => setSize(value => value === 16 ? 19 : 16)} aria-label="Change text size">Aa</button>
    </header>
    <div className="rr-title"><h1>Tech Reels</h1><p>Deep, distraction-free engineering reads—built for long, focused sessions.</p></div>
    <div className="rr-toolbar"><div><button aria-label="Decrease text size" disabled={size <= 14} onClick={() => setSize(size - 1)}>A−</button><span>{size}px</span><button aria-label="Increase text size" disabled={size >= 24} onClick={() => setSize(size + 1)}>A+</button><button aria-pressed={focus} onClick={() => setFocus(!focus)}>⛶ Focus</button></div>
      <div>{[['for-you','For you'],['latest','Latest'],['trending','Trending'],['saved','Saved']].map(([id,label]) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}</div></div>
    {remote.error && <p role="alert">{remote.error} <button onClick={remote.refresh}>Retry</button></p>}
    {!article ? <p>{remote.loading ? 'Loading stories…' : 'No stories in this view. Change your filters or save an article.'}</p> : <div className="rr-grid">
      <article className="rr-paper" aria-label="Reel reader" key={article.id}>
        <div className="rr-session"><span>Session: {Math.floor(seconds / 60)} min · {current + 1} of {items.length}</span><span>{!article.minutes && '~'}{readMinutes(article)} min read</span></div>
        <header><div className="rr-meta"><span>{article.source}</span><small>{[article.author, storyDate(article)].filter(Boolean).join(' • ')}</small></div><h2>{article.title}</h2></header>
        {blocks[0]?.type === 'paragraph' && <div className="ar-prose rr-prose"><Prose blocks={blocks.slice(0, 1)}/></div>}
        {takeaway && <aside className="rr-takeaway"><div><strong>HIGHLIGHTED TAKEAWAY</strong><button disabled={pending} onClick={() => simple(practiceNote(article, takeaway), { message: 'Quote saved to Vault.' })}>Save quote</button></div><p>{takeaway}</p></aside>}
        <div className="ar-prose rr-prose">{preview.data?.fromDiscussion && <p className="rr-notice">From the Hacker News discussion.</p>}{blocks.length ? <Prose blocks={blocks[0]?.type === 'paragraph' ? blocks.slice(1) : blocks}/> : <p>{preview.loading ? 'Loading article…' : article.description || 'Open the original for the full article.'}</p>}
          {(preview.error || preview.data?.truncated || !preview.loading && !blocks.length) && <p className="rr-notice">Showing the available excerpt. Continue on the original site for the full story.</p>}</div>
        <footer><button disabled={pending} onClick={save}>{record.saved ? 'Saved to Vault' : 'Save to Vault'}</button><button onClick={() => practice.current.showModal()}>ϟ Practice (2 min)</button><a href={user ? '/api/v1/articles/' + article.id + '/open' : article.url} target="_blank" rel="noopener noreferrer">Original ↗</a><button className="rr-next" disabled={pending} onClick={finish}>Mark read &amp; Next →</button></footer>
        <ReaderPractice article={article} sheet={practice}/>
      </article>
      <aside className="rr-queue"><section><h3>Reading session <small>{Math.floor(seconds / 60)}m active</small></h3><p>{completed.length} of {items.length} reels read this session. Keyboard: J / K to move, S to save.</p></section><section><h3>Up next in queue <small>{Math.max(0, items.length - current - 1)} left</small></h3>{items.slice(current + 1, current + 4).map((item, offset) => <button key={item.id} onClick={() => move(offset + 1)}><small>{current + offset + 2} / {items.length} · {item.source} · {readMinutes(item)} min</small><strong>{item.title}</strong></button>)}{current === items.length - 1 && <p>You’ve reached the end of this queue.</p>}</section></aside>
    </div>}
  </div>;
}
