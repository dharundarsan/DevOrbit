import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Moon, RefreshCw, Sun } from 'lucide-react';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export const cls = (...names) => names.filter(Boolean).join(' ');
export const brandTagline = 'Your entire developer universe.';

export function Brand({ compact, showTagline = !compact, label = 'DevOrbit', tagline = brandTagline, mark }) {
  return <Link to="/app/today" className={cls('brand', compact && 'mobile-brand')} aria-label="DevOrbit home">
    {mark ?? <img className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} />}
    <span><b>{label}</b>{showTagline && <small>{tagline}</small>}</span>
  </Link>;
}

export function ThemeToggle() {
  const { theme, changeTheme } = useApp();
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = next === 'light' ? Sun : Moon;
  const label = 'Switch to ' + next + ' mode';
  return <button type="button" className="icon-button" aria-label={label} title={label} onClick={() => changeTheme(next)}><Icon size={18} aria-hidden="true" /></button>;
}

export async function api(path, { method = 'GET', data, signal, keepalive = false } = {}) {
  const response = await fetch('/api/v1' + path, {
    method, credentials: 'same-origin', signal, keepalive,
    ...(method !== 'GET' ? { headers: { 'Content-Type': 'application/json', 'X-DevGrowth-Request': '1' }, body: JSON.stringify(data ?? {}) } : {}),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) throw new Error(body?.message || 'The API is unavailable. Try again.');
  return body;
}

export function useRemote(path, { poll = 0, revision } = {}) {
  const [state, setState] = useState({ data: null, error: '', loading: Boolean(path) });
  const [version, changeVersion] = useState(0);
  useEffect(() => {
    if (!path) { setState({ data: null, error: '', loading: false }); return; }
    const controller = new AbortController();
    setState(previous => ({ data: previous.path === path ? previous.data : null, error: '', loading: true, path }));
    const update = () => api(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setState({ data, error: '', loading: false, path });
    }).catch(error => {
      if (!controller.signal.aborted) setState(previous => ({ ...previous, error: error.message, loading: false, path }));
    });
    update();
    const timer = poll ? setInterval(update, poll) : undefined;
    return () => { controller.abort(); clearInterval(timer); };
  }, [path, version, poll, revision]);
  return { ...(state.path === path || !path ? state : { data: null, error: '', loading: true }), refresh: () => changeVersion(value => value + 1) };
}

export function useSubmit(callback) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const submit = async event => {
    event?.preventDefault?.();
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError('');
    try { return await callback(event); }
    catch (failure) { setError(failure.message); }
    finally { running.current = false; setPending(false); }
  };
  return { pending, error, submit, setError };
}

export function Button({ children, to, kind, className, ...props }) {
  const style = cls('button', kind, className);
  return to ? <Link to={to} className={style} {...props}>{children}</Link> : <button className={style} {...props}>{children}</button>;
}
export function External({ url, children, kind, className }) {
  if (!url) return null;
  return <a className={cls('button', kind, className)} href={url} target="_blank" rel="noopener noreferrer">{children}<ExternalLink size={13} /></a>;
}
export function Page({ eyebrow, title, meta, description, action, children }) {
  return <><header className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{meta}{description && <p>{description}</p>}</div>{action}</header>{children}</>;
}
export function Panel({ children, className }) { return <section className={cls('panel', className)}>{children}</section>; }
export function SectionTitle({ children, action }) { return <div className="section-title"><h2>{children}</h2>{action}</div>; }
export function Badge({ children, tone, title }) { return <span className={cls('badge', tone)} title={title}>{children}</span>; }
export function Progress({ value }) { return <div className="progress" role="progressbar" aria-label="Completion" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><span style={{ width: value + '%' }} /></div>; }
export function Tabs({ items, value, onChange, label = 'Filter', className }) {
  return <div className={cls('tabs', className)} aria-label={label}>{items.map(item => {
    const [key, title] = Array.isArray(item) ? item : [item, item];
    return <button type="button" key={key} className={cls('tab', key === value && 'selected')} aria-pressed={key === value} onClick={() => onChange(key)}>{title}</button>;
  })}</div>;
}
export function Empty({ icon: Icon, title, detail, action }) {
  return <div className="empty">{Icon && <div className="empty-icon"><Icon size={22} /></div>}<strong>{title}</strong>{detail && <p>{detail}</p>}{action}</div>;
}
export function ErrorBox({ error, retry }) {
  return error ? <div className="error" role="alert">{error}{retry && <Button type="button" onClick={retry}><RefreshCw size={14} /> Retry</Button>}</div> : null;
}
export function Remote({ remote, children }) {
  if (remote.loading && !remote.data) return <div className="skeleton" role="status" aria-label="Loading"><i /><i /><i /></div>;
  return <><ErrorBox error={remote.error} retry={remote.refresh} />{remote.data != null && children(remote.data)}</>;
}
export function Metric({ title, value, note, icon: Icon, tone = 'violet' }) {
  return <Panel className="metric"><div className="metric-top"><span>{title}</span><span className={'metric-icon ' + tone}><Icon size={16} /></span></div><strong>{value}</strong><small>{note}</small></Panel>;
}
export function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }
export function SignInPrompt({ detail }) {
  return <Panel><Empty title="Sign in to continue" detail={detail} action={<Button to="/login" kind="primary">Sign in <ArrowRight size={15} /></Button>} /></Panel>;
}
export function downloadJSON(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function readJSON(file) {
  if (!file || file.size > 2_000_000) throw new Error('Choose a JSON file under 2 MB.');
  try { return JSON.parse(await file.text()); }
  catch { throw new Error('This file does not contain valid JSON.'); }
}
export const dateText = value => value ? new Date(value.length === 10 ? value + 'T00:00:00' : value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
