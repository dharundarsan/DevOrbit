import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, downloadJSON, ErrorBox, useApp, useRemote, useSubmit } from './ui.jsx';
import { appVersion, checkoutPreviewNotice, creditPacks, planFeatures, settingsDescriptions, settingsMission, settingsMobileFeatures, settingsMobileMission, settingsMobileVision, settingsSections, settingsVision, workspaceFeatures } from '../shared/settings.js';
import './settings-design.css';

export function SettingIcon({ children, className = '' }) {
  return <span className={'st-symbol ' + className} aria-hidden="true">{children}</span>;
}
function Card({ children, className = '', ...props }) { return <section className={'st-card ' + className} {...props}>{children}</section>; }
function Action({ children, primary, danger, className = '', ...props }) { return <button type="button" className={'st-button ' + (primary ? 'st-primary ' : '') + (danger ? 'st-danger ' : '') + className} {...props}>{children}</button>; }
function Input({ label, ...props }) { return <label className="st-field"><span>{label}</span><input {...props} /></label>; }

function SettingsDialog({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => { dialog.close(); }; }, []);
  return <dialog className="st-dialog" ref={ref} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}><header><h2>{title}</h2><Action aria-label="Close dialog" onClick={onClose}><SettingIcon>close</SettingIcon></Action></header>{children}</dialog>;
}

function Connector({ provider }) {
  const { state, act, pending, user, notify } = useApp();
  const connection = state.connectors[provider];
  const github = provider === 'github';
  const name = github ? 'GitHub' : 'LeetCode';
  const savedValue = (github ? connection?.handle : connection?.url) || '';
  const [value, setValue] = useState(savedValue);
  const changed = value.trim() !== savedValue;
  const submit = useSubmit(async () => {
    const result = await act({ type: 'connector', provider, value: value.trim() });
    setValue((github ? result.state.connectors[provider]?.handle : result.state.connectors[provider]?.url) || '');
    notify(name + ' profile saved.');
  });
  const sync = useSubmit(async () => {
    const { sync: result } = await act({ type: 'leetcode-sync' });
    notify(`LeetCode synced · ${result?.solved ?? 'Your'} solved problems.`);
  });
  const disconnect = useSubmit(async () => { await act({ type: 'connector', provider, value: '' }); setValue(''); notify(name + ' profile disconnected.'); });
  return <Card className="st-connector">
    <div className="st-connector-header"><span className="st-icon-tile"><SettingIcon>{github ? 'deployed_code' : 'code'}</SettingIcon></span><div><h2>{name}</h2><p>{github ? 'Save repos and organize study collections' : 'Sync solved DSA problems & daily streak'}</p></div><span className={'st-badge ' + (connection ? 'st-success' : '')}>{connection ? 'Connected' : 'Not connected'}</span></div>
    <form id={'st-connect-' + provider} onSubmit={submit.submit}><Input label={github ? 'GitHub handle' : 'Profile URL'} value={value} onChange={event => setValue(event.target.value)} placeholder={github ? '@your-handle' : 'https://leetcode.com/u/username/'} maxLength={1000} required autoComplete="off" /></form>
    <p className="st-mono st-connector-meta">{github ? `${state.repoCollections?.length ?? 0} saved collections · ${state.repos.length} saved repos` : connection?.lastSync?.at ? `Last synced ${new Date(connection.lastSync.at).toLocaleString()}${connection.progressTotals ? ' · ' + connection.progressTotals.solved + ' solved' : ''}` : connection ? 'Profile linked · Ready to sync in Practice' : 'Connect your profile to get started'}</p>
    <ErrorBox error={submit.error || sync.error || disconnect.error} />
    <footer className="st-connector-actions"><div>{!connection || changed ? <Action type="submit" form={'st-connect-' + provider} disabled={pending || submit.pending || !value.trim()}>{submit.pending ? 'Saving…' : connection ? 'Save profile' : 'Connect profile'}</Action> : github ? <Link className="st-button" to="/app/github">Saved repos</Link> : user ? <Action onClick={sync.submit} disabled={pending || sync.pending}>{sync.pending ? 'Syncing…' : 'Sync now'}</Action> : <Link className="st-button" to="/login">Sign in to sync</Link>}
      <a className="st-button" href={connection?.url || (github ? 'https://github.com/' : 'https://leetcode.com/')} target="_blank" rel="noopener noreferrer">{github ? 'Open GitHub' : 'View profile'}</a></div>{connection && <Action danger disabled={pending || disconnect.pending} onClick={disconnect.submit}>Disconnect</Action>}</footer>
  </Card>;
}

function Preferences() {
  const { state, act, pending } = useApp();
  const form = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await act({ type: 'preferences', values: { ...values, dailyMinutes: Number(values.dailyMinutes) } }, { message: 'Learning preferences saved.' });
  });
  const preferences = state.preferences;
  const timezones = [...new Set([preferences.timezone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? ['Asia/Kolkata', 'America/New_York', 'Europe/London'])])];
  return <div className="st-stack"><Card className="st-availability"><span className="st-icon-tile"><SettingIcon>schedule</SettingIcon></span><div><h2><span className="st-desktop">Weekly learning availability</span><span className="st-mobile">Learning availability</span></h2><p><span className="st-desktop">Set your weekly hours and blackout days used to pace Today and Plans.</span><span className="st-mobile">Weekly hours & blackout days</span></p></div><Link className="st-button" to="/app/plans?availability=1"><span className="st-desktop">Edit availability</span><span className="st-mobile">Edit</span></Link></Card>
    <Card><form className="st-preferences" onSubmit={form.submit}><div className="st-form-grid">
      <Input label="Default session minutes" name="dailyMinutes" type="number" min={5} max={1440} required defaultValue={preferences.dailyMinutes} />
      <label className="st-field"><span>Timezone</span><select name="timezone" defaultValue={preferences.timezone}>{timezones.map(zone => <option key={zone} value={zone}>{zone === 'UTC' ? 'UTC (Coordinated Universal Time)' : zone.replaceAll('_', ' ')}</option>)}</select></label>
      <label className="st-field"><span>Experience level</span><select name="experience" defaultValue={preferences.experience}><option value="">Select experience</option>{['Beginner', 'Intermediate', 'Advanced'].map(level => <option key={level}>{level}</option>)}</select></label>
      <Input label="Primary learning goals" name="goals" maxLength={250} defaultValue={preferences.goals} placeholder="System design, Distributed systems" />
      <Input label="Languages and tools" className="st-wide" name="stack" maxLength={250} defaultValue={preferences.stack} placeholder="React, C#, TypeScript, PostgreSQL" />
    </div><ErrorBox error={form.error} /><footer className="st-form-actions"><Action type="submit" primary disabled={pending || form.pending}>{form.pending ? 'Saving…' : 'Save preferences'}</Action></footer></form></Card></div>;
}

function Account({ GuestProgressTransfer }) {
  const { state, user, config, notify, guestTransfer, refreshSession } = useApp();
  const profile = user?.profile || user?.suggestion || {};
  const name = profile.displayName || (user ? user.email?.split('@')[0] || 'Learner' : 'Guest learner');
  const [displayName, setDisplayName] = useState(name);
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const save = useSubmit(async () => {
    await api('/profile', { method: 'PUT', data: { ...profile, displayName } });
    await refreshSession(); notify('Profile saved.');
  });
  const remove = useSubmit(async () => { await api('/account', { method: 'DELETE', data: { confirmation } }); window.location.assign('/app/today'); });
  return <div className="st-stack"><Card><form onSubmit={save.submit} className="st-account-form"><div className="st-profile-heading"><span className="st-avatar">{name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span><div><h2>{name}</h2><p>{user?.email || 'Your personal workspace on this browser'}</p></div>{user?.profile ? <Action primary type="submit" disabled={save.pending || displayName.trim().length < 2}>{save.pending ? 'Saving…' : 'Save profile'}</Action> : <Link className="st-button st-primary" to={user ? '/app/profile' : '/login'}>{user ? 'Set up profile' : 'Sign in'}</Link>}</div>
      <div className="st-form-grid"><Input label="Display name" value={displayName} onChange={event => setDisplayName(event.target.value)} minLength={2} maxLength={80} required readOnly={!user?.profile} autoComplete="name" /><Input label="Email address" type={user ? 'email' : 'text'} value={user?.email || 'Sign in to add your email'} readOnly autoComplete="email" /></div><ErrorBox error={save.error} /></form></Card>
    <Card className="st-account-row"><div><h2>Export learning data</h2><p>Download your learning plans, Knowledge Vault notes, highlights, and Smart Revision decks as JSON.</p></div><Action onClick={() => { downloadJSON('devorbit-workspace.json', state); notify('Workspace export downloaded.'); }}><SettingIcon>download</SettingIcon>Export data</Action></Card>
    {user && guestTransfer && <GuestProgressTransfer transfer={guestTransfer} />}
    <Card className="st-account-row st-delete-card"><div><h2>Delete account</h2><p>Permanently delete your DevOrbit account, learning plans, and all saved notes. This action cannot be undone.</p></div><Action className="st-delete" disabled={!user || !config.accountDeletion} onClick={() => setDeleting(true)}>Delete account</Action>{!user && <small className="st-account-hint">Sign in to manage your account.</small>}{user && !config.accountDeletion && <small className="st-account-hint">Account deletion is unavailable in this workspace.</small>}</Card>
    {deleting && <SettingsDialog title="Delete account" onClose={() => { if (!remove.pending) setDeleting(false); }}><p>This permanently removes your identity, workspace, publications, and community records.</p><form onSubmit={remove.submit}><Input label="Type DELETE to confirm" value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" /><ErrorBox error={remove.error} /><div className="st-row"><Action disabled={remove.pending} onClick={() => setDeleting(false)}>Cancel</Action><Action className="st-delete" type="submit" disabled={confirmation !== 'DELETE' || remove.pending}>{remove.pending ? 'Deleting…' : 'Permanently delete account'}</Action></div></form></SettingsDialog>}
  </div>;
}

function BillingCycle({ cycle, onChange }) { return <div className="st-cycle" aria-label="Billing cycle">{['Monthly', 'Annual'].map(value => <Action key={value} className={cycle === value ? 'selected' : ''} aria-pressed={cycle === value} onClick={() => onChange(value)}>{value}{value === 'Annual' && <span className="st-savings">Save 33%</span>}</Action>)}</div>; }

function Plans({ cycle, setCycle, onCheckout }) {
  const { user, notify } = useApp();
  const remote = useRemote(user ? '/article-ai/access' : null);
  const pro = remote.data?.pro ?? false;
  const credits = remote.data?.credits || { total: 0, used: 0, remaining: 0 };
  return <div className="st-stack"><Card className="st-credits"><div className="st-credit-copy"><div className="st-credit-label"><span className="st-badge">{pro ? 'Pro account' : 'Free account'}</span><span className="st-mono">{pro ? 'Contextual AI enabled' : 'Contextual AI requires Pro'}</span></div><div className="st-credit-title"><h2><span className="st-desktop">{credits.remaining} AI credits remaining</span><span className="st-mobile">{credits.remaining} AI credits left</span></h2><span className="st-mono"><span className="st-desktop">Total: {credits.total} · Used: {credits.used}{credits.resetAt && ' · Resets ' + new Date(credits.resetAt).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</span><span className="st-mobile">{credits.used} / {credits.total} used</span></span></div><progress aria-label="AI credits remaining" max={credits.total || 1} value={credits.remaining} /><p><span className="st-desktop">1 credit per successful Contextual AI response in Tech Feed Article Reader, code explanations, and Smart Revision deck generation.</span><span className="st-mobile">Contextual AI in Article Reader requires Pro. 1 credit = 1 AI response.</span></p></div><div className="st-row"><Action disabled={remote.loading} onClick={() => { if (user) remote.refresh(); else notify('Sign in to view your account credits.'); }}><SettingIcon>refresh</SettingIcon>{remote.loading ? 'Refreshing…' : 'Refresh credits'}</Action>{!pro && <Action primary onClick={onCheckout}><SettingIcon>auto_awesome</SettingIcon>Subscribe to Pro</Action>}</div><ErrorBox error={remote.error} /></Card>
    <section className="st-plans-section"><header className="st-section-heading"><div><h2>Choose your plan</h2><p>Unlock Contextual AI across articles, code snippets, and revision decks.</p></div><BillingCycle cycle={cycle} onChange={setCycle} /></header><div className="st-grid st-plan-grid">
      <Card className="st-free-plan"><div className="st-between"><h3>Free<span className="st-mobile"> · $0/mo</span></h3><span className="st-badge">{pro ? 'Free plan' : <><span className="st-desktop">Current plan</span><span className="st-mobile">Active</span></>}</span></div><p><span className="st-desktop">Core learning plans, roadmaps, and manual tracking.</span><span className="st-mobile">Unlimited Learning Plans, Roadmaps, Library, Tech Feed, and LeetCode & GitHub profile links. 0 AI credits.</span></p><div className="st-price">$0 <span>/ month</span></div><ul>{planFeatures.free.map(feature => <li key={feature}><SettingIcon>check_circle</SettingIcon>{feature}</li>)}<li className="st-muted"><SettingIcon>lock</SettingIcon>0 Contextual AI credits (Ask AI locked)</li></ul><Action disabled={!pro} onClick={() => notify('Contact your workspace administrator to change your existing plan.')}>{pro ? 'Manage plan' : 'Active plan'}</Action></Card>
      <Card className="st-pro-plan"><div className="st-between"><h3>DevOrbit Pro</h3><span className="st-badge st-recommended">Recommended</span></div><p className="st-desktop">Full Contextual AI assistant and automated revision workflows.</p><div className="st-price">${cycle === 'Annual' ? 8 : 12} <span>/ month{cycle === 'Annual' ? ' · billed $96/yr' : ' · billed monthly'}</span></div><ul>{planFeatures.pro.map((feature, index) => <li key={feature}><SettingIcon>{index === 0 ? 'auto_awesome' : 'check_circle'}</SettingIcon>{feature}</li>)}</ul><Action primary onClick={pro ? () => notify('Your Pro access is active. Contact your workspace administrator for billing changes.') : onCheckout}><SettingIcon>workspace_premium</SettingIcon>{pro ? 'Manage Pro plan' : 'Start 7-day free trial'}</Action><p className="st-plan-note">Cancel anytime · Instant access to 300 AI credits</p></Card>
    </div></section>
    <Card className="st-topups"><div className="st-between"><div><h2><span className="st-desktop">Need extra AI credits?</span><span className="st-mobile">Extra AI credits</span></h2><p>Available on Pro plans. Top-up credits never expire while your subscription is active.</p></div><span className="st-mono"><span className="st-desktop">1 credit = 1 AI response</span><span className="st-mobile">Pro only</span></span></div><div className="st-pack-grid">{creditPacks.map(([count, price]) => <div className="st-pack" key={count}><div><strong>+{count} credits</strong><span className="st-mono">${price} one-time</span></div><Action onClick={() => onCheckout(count)}>Add pack</Action></div>)}</div></Card>
  </div>;
}

function Checkout({ cycle, setCycle, onBack, pack }) {
  const { user } = useApp();
  const [method, setMethod] = useState('Card');
  const [notice, setNotice] = useState('');
  return <div className="st-checkout"><Action onClick={onBack}><SettingIcon>arrow_back</SettingIcon>Back to Plan & AI Credits</Action><header className="st-heading"><h1>{pack ? `Add ${pack} AI credits` : 'Upgrade to DevOrbit Pro'}</h1><p>{pack ? 'Top up your Contextual AI balance.' : 'Start your 7-day free trial and unlock 300 monthly AI credits immediately.'}</p></header><p className="st-preview-note">Checkout preview · Payments are not configured.</p><div className="st-checkout-grid"><div className="st-stack"><Card><h2>1. Billing cycle</h2><div className="st-billing-options">{['Annual', 'Monthly'].map(value => <Action key={value} aria-pressed={cycle === value} className={cycle === value ? 'selected' : ''} onClick={() => setCycle(value)}><span>{value}{value === 'Annual' && <span className="st-badge st-success">Save 33%</span>}</span><small className="st-mono">{value === 'Annual' ? '$8/mo · billed $96/yr' : '$12/mo · billed monthly'}</small></Action>)}</div></Card><Card className="st-payment"><div className="st-between"><h2>2. Payment method</h2><div className="st-row">{['Card', 'UPI'].map(value => <Action className={'st-badge ' + (method === value ? 'st-recommended' : '')} key={value} aria-pressed={method === value} onClick={() => setMethod(value)}>{value}</Action>)}</div></div><Input label="Billing email" readOnly value={user?.email || ''} placeholder="you@example.com" />{method === 'Card' ? <><Input label="Cardholder name" readOnly placeholder="Name on card" /><Input label="Card number" disabled placeholder="4242 •••• •••• 4242" /><div className="st-form-grid"><Input label="Expiry" disabled placeholder="MM / YY" /><Input label="CVC" disabled placeholder="123" /></div></> : <Input label="UPI ID" disabled placeholder="yourname@bank" />}<small>Payment fields are disabled in this preview.</small></Card></div><Card className="st-order"><div className="st-between"><div><h2>{pack ? `+${pack} AI credits` : `DevOrbit Pro (${cycle})`}</h2><p>{pack ? 'One-time credit pack' : '7-day free trial included'}</p></div><span className="st-mono">${pack ? creditPacks.find(([count]) => count === pack)?.[1] : cycle === 'Annual' ? '96.00 / yr' : '12.00 / mo'}</span></div><div className="st-order-lines"><div><span>{pack ? 'Extra AI credits' : 'Monthly AI credits'}</span><span className="st-mono">{pack || '300 / month'}</span></div>{!pack && <div><span>7-day trial discount</span><span className="st-savings">-${cycle === 'Annual' ? '96.00' : '12.00'}</span></div>}</div><div className="st-between"><strong>Due today</strong><span className="st-price">${pack ? creditPacks.find(([count]) => count === pack)?.[1] + '.00' : '0.00'}</span></div><p>{pack ? 'Credit packs are available with an active Pro subscription.' : `After your trial, the selected plan is $${cycle === 'Annual' ? '96.00/year' : '12.00/month'}. Cancel anytime in Settings.`}</p><Action primary onClick={() => setNotice(checkoutPreviewNotice)}><SettingIcon>auto_awesome</SettingIcon>{pack ? 'Add credit pack' : 'Start 7-day free trial'}</Action>{notice && <p className="st-preview-note" role="status">{notice}</p>}</Card></div></div>;
}

function About() {
  const [dialog, setDialog] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  return <div className="st-stack"><Card className="st-about-hero"><img src="/devorbit.svg" width={48} height={48} alt="" /><div><div className="st-row"><h2><span className="st-desktop">Your entire developer universe.</span><span className="st-mobile">Your entire<br />developer universe.</span></h2><span className="st-badge st-recommended">v{appVersion}</span></div><p><span className="st-desktop">Stop scattering your growth across browser tabs, half-finished playlists, and forgotten notes. DevOrbit brings your study plans, roadmaps, coding streaks, technical reading, and contextual AI into one calm workspace.</span><span className="st-mobile">Stop scattering your growth across tabs and playlists. DevOrbit unites your study plans, roadmaps, coding streaks, technical reading, and contextual AI into one calm workspace.</span></p></div><div className="st-row"><Action onClick={() => setDialog('Release notes')}><SettingIcon>new_releases</SettingIcon>Release notes</Action><Action primary onClick={() => setDialog('Send feedback')}><SettingIcon>rate_review</SettingIcon>Send feedback</Action></div></Card>
    <div className="st-grid">{[['rocket_launch', 'Our mission', settingsMission, settingsMobileMission], ['explore', 'Our vision', settingsVision, settingsMobileVision]].map(([icon, title, copy, mobileCopy]) => <Card key={title} className="st-mission"><div className="st-row"><span className="st-icon-tile"><SettingIcon>{icon}</SettingIcon></span><h2>{title}</h2></div><p><span className="st-desktop">{copy}</span><span className="st-mobile">{mobileCopy}</span></p></Card>)}</div>
    <section className="st-workspace-features"><h2>What powers your workspace</h2><div className="st-grid">{workspaceFeatures.map(([icon, title, copy, to], index) => <Link to={to} key={title} className="st-card st-feature"><span className="st-icon-tile"><SettingIcon>{icon}</SettingIcon></span><div><h3><span className="st-desktop">{title}</span><span className="st-mobile">{settingsMobileFeatures[index]}</span></h3><p>{copy}</p></div></Link>)}</div></section>
    <footer className="st-about-footer"><span className="st-mono">DevOrbit v{appVersion} · Built for focused engineers</span><div>{['Changelog', 'Privacy Policy', 'Terms of Service'].map(title => <button key={title} onClick={() => setDialog(title)}>{title}</button>)}</div></footer>
    {dialog && <SettingsDialog title={dialog} onClose={() => setDialog('')}>{dialog === 'Send feedback' ? <><p>Write your feedback and copy it to share with your workspace administrator.</p><label className="st-field"><span>Your feedback</span><textarea value={feedback} onChange={event => { setFeedback(event.target.value); setCopied(false); }} maxLength={3000} rows={5} /></label><Action primary disabled={!feedback.trim()} onClick={async () => { try { await navigator.clipboard.writeText(feedback); setCopied(true); setCopyError(''); } catch { setCopyError('Clipboard unavailable. Select and copy your feedback manually.'); } }}>{copied ? 'Copied' : 'Copy feedback'}</Action><ErrorBox error={copyError} /></> : ['Changelog', 'Release notes'].includes(dialog) ? <><p>DevOrbit v{appVersion}</p><ul><li>Dedicated settings for your plan, account, preferences, and connectors.</li><li>Contextual article explanations with account credit tracking.</li><li>Learning plans, roadmaps, a personal library, and spaced revision.</li></ul></> : <p>{dialog === 'Privacy Policy' ? 'Guest progress is saved in this browser. Signed-in progress is stored with your account. You can export your learning data from Account settings. Contact your workspace administrator for the full privacy policy.' : 'Contact your workspace administrator for the terms that apply to your DevOrbit workspace. Subscription checkout is currently a preview and does not create a paid agreement.'}</p>}</SettingsDialog>}
  </div>;
}

export default function SettingsDesign({ GuestProgressTransfer }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = settingsSections.some(([name]) => name === requested) ? requested : 'Plan & AI Credits';
  const checkout = params.get('view') === 'checkout';
  const pack = creditPacks.some(([count]) => count === Number(params.get('pack'))) ? Number(params.get('pack')) : null;
  const [cycle, setCycle] = useState('Annual');
  const tabRefs = useRef({});
  useEffect(() => { tabRefs.current[tab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [tab]);
  const selectTab = value => { setParams({ tab: value }); };
  const openCheckout = count => { setParams({ tab: 'Plan & AI Credits', view: 'checkout', ...(typeof count === 'number' ? { pack: String(count) } : {}) }); window.scrollTo(0, 0); };
  return <div className="settings-design">{checkout ? <Checkout cycle={cycle} setCycle={setCycle} onBack={() => selectTab('Plan & AI Credits')} pack={pack} /> : <><header className="st-heading"><h1>Settings</h1><p>{settingsDescriptions[tab]}</p></header><nav className="st-tabs" role="tablist" aria-label="Settings sections">{settingsSections.map(([name, icon], index) => <button type="button" role="tab" ref={element => { tabRefs.current[name] = element; }} key={name} id={'st-tab-' + index} aria-controls="st-tab-content" aria-selected={tab === name} tabIndex={tab === name ? 0 : -1} onClick={() => selectTab(name)} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? settingsSections.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + settingsSections.length) % settingsSections.length; selectTab(settingsSections[next][0]); tabRefs.current[settingsSections[next][0]]?.focus(); } }}><SettingIcon>{icon}</SettingIcon>{name}</button>)}</nav><div id="st-tab-content" role="tabpanel" aria-labelledby={'st-tab-' + settingsSections.findIndex(([name]) => name === tab)} key={tab}>{tab === 'Connectors' ? <div className="st-grid"><Connector provider="leetcode" /><Connector provider="github" /></div> : tab === 'Preferences' ? <Preferences /> : tab === 'Account' ? <Account GuestProgressTransfer={GuestProgressTransfer} /> : tab === 'About' ? <About /> : <Plans cycle={cycle} setCycle={setCycle} onCheckout={openCheckout} />}</div></>}</div>;
}
