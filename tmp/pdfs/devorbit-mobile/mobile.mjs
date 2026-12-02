import { readFile, writeFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as glyphs from 'lucide-react';

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const symbols = new Map();
function icon(name, size = 21) {
  name = { Github:'GitBranch', Chrome:'Globe', Repeat2:'Repeat' }[name] ?? name;
  const key = name + size;
  if (!symbols.has(key)) {
    if (!glyphs[name]) throw new Error('Missing icon ' + name);
    symbols.set(key, renderToStaticMarkup(createElement(glyphs[name], { size, strokeWidth: 1.85, 'aria-hidden': true, focusable: false })));
  }
  return symbols.get(key);
}
const link = to => to ? ` data-to="${esc(to)}"` : '';
const toast = msg => ` data-toast="${esc(msg)}"`;
const brand = () => `<span class="brand"><span class="brandmark">${icon('Orbit', 23)}</span>DevOrbit</span>`;
const ib = (sym, label, to, detail = '') => `<button class="icon-button" aria-label="${esc(label)}"${link(to)}>${icon(sym, 21)}${detail}</button>`;
const pill = (text, type = '') => `<span class="pill ${type}">${esc(text)}</span>`;
const avatar = (text, tone = '') => `<span class="avatar ${tone}" aria-hidden="true">${esc(text)}</span>`;
const button = (text, to, type = 'primary', sym = '', more = '') => `<button class="${type}"${link(to)}${more}>${sym ? icon(sym, 18) : ''}${esc(text)}</button>`;
const textButton = (text, to) => button(text, to, 'text-button');
const buttons = (...items) => `<div class="buttons">${items.join('')}</div>`;
const duo = (...items) => `<div class="btn-row">${items.join('')}</div>`;
const h = (title, desc = '', upper = '', compact = false) => `<div class="heading">${upper ? `<span class="overline">${esc(upper)}</span>` : ''}<h1${compact ? ' class="compact"' : ''}>${esc(title)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div>`;
const section = (title, content, action = '') => `<section class="section"><div class="section-header"><h2>${esc(title)}</h2>${action}</div>${content}</section>`;
const card = (content, type = '') => `<div class="card ${type}">${content}</div>`;
const cardTitle = (text, tag = '') => `<div class="card-title"><h2>${esc(text)}</h2>${tag}</div>`;
const list = (rows, flush = false) => `<div class="rowlist${flush ? ' flush' : ''}">${rows.join('')}</div>`;
const row = (sym, title, sub = '', to = '', tail = '', tone = '', more = '') => {
  const lead = sym.startsWith('avatar:') ? avatar(sym.slice(7), tone) : sym ? `<span class="tile ${tone}">${icon(sym, 20)}</span>` : '';
  const markup = `${lead}<span class="main"><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${tail ? `<span class="tail">${esc(tail)}</span>` : ''}${to ? icon('ChevronRight', 17) : ''}`;
  if (to || more) return `<button class="row"${link(to)}${more}>${markup}</button>`;
  return `<div class="row">${markup}</div>`;
};
const seg = (items, selected = 0) => `<div class="seg" role="group" aria-label="Views">${items.map(([text, to], i) => `<button class="${i === selected ? 'on' : ''}" aria-pressed="${i === selected}"${link(to)}${to ? '' : ' data-select'}>${esc(text)}</button>`).join('')}</div>`;
const chips = (items, selected = 0) => `<div class="chips" role="group" aria-label="Filters">${items.map(([text,to],i) => `<button class="chip ${i === selected ? 'on' : ''}" aria-pressed="${i === selected}"${link(to)}${to ? '' : ' data-select'}>${esc(text)}</button>`).join('')}</div>`;
const progress = (value, label = 'Progress') => `<div class="progress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><i style="width:${value}%"></i></div>`;
const metric = (num, label) => `<div class="metric"><strong>${esc(num)}</strong><small>${esc(label)}</small></div>`;
const metrics = data => `<div class="metrics">${data.map(([num,text]) => metric(num,text)).join('')}</div>`;
const status = (sym, text, type = '') => `<div class="inline-status ${type}">${icon(sym, 18)}<span>${esc(text)}</span></div>`;
const paragraph = text => `<p class="desc">${esc(text)}</p>`;
const field = (label, val = '', type = 'text', place = '', css = '') => `<label class="field"><span>${esc(label)}</span>${type === 'textarea' ? `<textarea class="${css}" placeholder="${esc(place)}">${esc(val)}</textarea>` : `<input type="${esc(type)}" class="${esc(css)}" value="${esc(val)}" placeholder="${esc(place)}">`}</label>`;
const select = (label, options, current = 0) => `<label class="field"><span>${esc(label)}</span><select>${options.map((x,i) => `<option${i === current ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
const search = (label, value = '') => `<label class="search-field">${icon('Search', 19)}<input type="search" aria-label="${esc(label)}" placeholder="${esc(label)}" value="${esc(value)}" data-filter></label>`;
const notes = text => `<p class="footnote">${esc(text)}</p>`;
const option = (sym, label, selected = false, to = '') => `<button class="option${selected ? ' on' : ''}" aria-pressed="${selected}"${link(to)}${to ? '' : ' data-select'}>${icon(sym,20)}<span>${esc(label)}</span><span class="choice-mark" aria-hidden="true">${icon('Circle',18)}${icon('CircleCheck',18)}</span></button>`;
const orbit = (more = '') => `<span class="orbit-art ${more}" aria-hidden="true">${[0,1,2,3,4].map(i=>`<i style="--i:${i}"></i>`).join('')}</span>`;
const art = (sym, type = '') => `<div class="art-banner ${type}" aria-hidden="true">${orbit('alt')}${icon(sym,63)}</div>`;
const hero = (upper, title, desc, cta = '', to = '', sym = 'CodeXml', mini = false, detail = '') =>
  `<div class="hero${mini ? ' mini' : ''}">${orbit()}<span class="art-glyph" aria-hidden="true">${icon(sym,27)}</span><span class="overline">${esc(upper)}</span><h2>${esc(title)}</h2><p>${esc(desc)}</p>${detail}${cta ? button(cta,to,'primary lime','ArrowRight') : ''}</div>`;
const sys = () => `<header class="sys" aria-label="Status bar"><span>9:41</span><span>${icon('SignalHigh',15)}${icon('Wifi',15)}<i class="battery" aria-hidden="true"></i></span></header>`;
const bar = (title, back, actions = '') => `<header class="app-bar"><div class="bar-left">${back ? ib('ChevronLeft','Back',back) : ''}</div><strong>${esc(title)}</strong><div class="bar-right">${actions}</div></header>`;
const top = (actions = '') => `<header class="app-bar brandbar">${brand()}<div class="bar-right">${actions}</div></header>`;
const tabs = [['today','Today','House'],['learn','Learn','BookOpen'],['practice','Practice','Terminal'],['review','Review','Layers3'],['profile','Profile','UserRound']];
const nav = selected => `<nav class="tabbar" aria-label="Main navigation">${tabs.map(([id,label,sym]) => `<button class="tab${id === selected ? ' active' : ''}" data-to="${id}" data-root${id === selected ? ' aria-current="page"' : ''}><em>${icon(sym,19)}</em>${label}</button>`).join('')}</nav>`;
const bottom = content => `<div class="action-dock">${content}</div>`;
const home = '<div class="home-indicator" aria-hidden="true"></div>';
const screens = {};
const groups = {};
const add = (group,id,label,detail,body,options = {}) => {
  screens[id] = { group,label,detail,body,...options };
  (groups[group] ??= []).push(id);
};
const groupsInfo = {
  'Start & access': 'Let people start with a goal and explore before needing an account.',
  'Daily learning': 'Find the next task, pick it up in context, and see progress on Today.',
  'Plan & explore': 'Use Learn to choose a plan, read, and keep resources.',
  'Coding practice': 'Give problem details, quick logging, and full source versions their own space.',
  'Recall & notes': 'Make a short review session easy to start, finish, and repeat.',
  'Community & battles': 'Handle social updates asynchronously and give timed play a focused flow.',
  'Profile & account': 'Keep personal settings and integrations together, with an explicit guest copy step.',
};

const common = () => ib('Search','Search','search') + ib('Bell','Notifications','inbox','<span class="badge-dot" aria-hidden="true"></span>');
const lesson = 'Sliding window patterns';
const plan = 'DSA Pattern Sprint';
const title = 'The retry trap';
const storySub = 'Why retries can make an overloaded service slower, and how to keep them in check.';
const opened = card(`<span class="overline">CURRENT PLAN</span>${cardTitle(plan,pill('Day 4 / 21'))}<p>Sliding windows and two pointers</p>${progress(19,'Plan completion')}`,'sage');
const activities = (done = false) => list([
  row('BookOpen','Read the pattern','Read · 8 min','task','', 'lav'),
  row('Terminal','Try Longest Substring','Practice · 18 min','problem','', 'sage'),
  row(done ? 'CircleCheck' : 'NotebookPen','Write down the invariant',done ? 'Complete' : 'Reflect · 4 min','note-compose','', 'peach'),
]);
const start = 'Start & access';
add(start,'welcome','Welcome','A guest can get straight to Today or choose a learning goal.',
  `${brand()}<div class="welcome-art">${orbit('alt')}${icon('Orbit',95)}</div>${h('Build your edge, one day at a time.','Make a plan, practice a skill, and keep what you learn.')}${buttons(button('Choose a goal','goal','primary lime','ArrowRight'),button('Continue as guest','today','secondary'),button('I already have an account','signin','flat'))}`,{ theme:'welcome',plain:true });
add(start,'goal','Learning goal','A single short choice sets the starting lane. The next step stays in reach.',
  `${h('What are you working on?','Choose a starting goal. You can change it later.')}${option('BriefcaseBusiness','Prepare for interviews',true)}${option('CodeXml','Build better software')}${option('Sparkles','Explore a new topic')}${section('Daily time', chips([['15 min'],['30 min'],['60 min']],1))}`,
  { bar:'Your goal',back:'welcome',dock:button('Start learning','today','primary','ArrowRight') });
add(start,'signin','Sign in','Use a provider or email. The guest workspace has its own clear path.',
  `${h('Welcome back','Sign in to sync your workspace across devices.')}${buttons(button('Continue with Google','verify','secondary','Globe2'),button('Continue with GitHub','verify','secondary','Github'))}<div class="divider-text">or use email</div>${field('Email address','','email','you@example.com')}${field('Password','','password','Enter password')}${textButton('Forgot password?','recovery')}${status('Info','Guest progress on this device can be reviewed after sign-in.')}${buttons(button('Sign in','guest-copy','primary'),button('Create an account','register','flat'))}`,{bar:'Account',back:'welcome'});
add(start,'register','Create account','Account creation uses a short form and a visible verification step.',
  `${h('Create your account','Save learning progress and join the DevOrbit community.')}${field('Name','Priya Rao')}${field('Handle','priya-rao')}${field('Email address','','email','you@example.com')}${field('Password','','password','At least 10 characters')}<label class="check-row"><input type="checkbox"><span>I agree to save my account and workspace data in DevOrbit.</span></label>`,
  {bar:'Create account',back:'signin',dock:button('Create account','verify')});
add(start,'verify','Verify email','Show the address and the expected next action, with resend recovery.',
  `<div class="empty-center"><span class="big-icon">${icon('MailCheck',35)}</span><h1>Check your inbox</h1><p>Open the verification link sent to<br><strong>priya.rao@example.com</strong>.</p></div>${buttons(button('Resend email','', 'secondary','Mail',toast('Verification email resent in this preview.')),button('Change email address','register','flat'))}`,{bar:'Verify email',back:'register'});
add(start,'recovery','Recover password','Recovery stays in one task, with a clear email field and back navigation.',
  `<span class="badge-icon">${icon('KeyRound',27)}</span>${h('Reset your password','Enter the email address for your DevOrbit account.')}${field('Email address','','email','you@example.com')}${notes('If an account exists, you’ll receive a link to set a new password.')}`,{bar:'Password recovery',back:'signin',dock:button('Send reset link','reset-password')});
add(start,'reset-password','Set a new password','The recovery link opens a focused form for the new credential.',
  `${h('Choose a new password','Use at least 10 characters.')}${field('New password','','password','Enter a new password')}${field('Confirm password','','password','Enter it again')}`,{bar:'Set new password',back:'recovery',dock:button('Set password','signin')});

const daily = 'Daily learning';
add(daily,'today','Today','The next task is dominant. The review queue and timeline remain one tap away.',
  `${h('Good morning, Priya','You have 30 minutes planned today.','WED, 2 DEC')}${hero('DSA PATTERN SPRINT · DAY 4',lesson,'1 of 3 tasks complete','Continue session','day-plan','CodeXml',false,progress(33,'Today’s completion'))}${section('Up next',list([row('Layers3','Review flashcards','4 due · about 3 min','review','', 'lav'),row('Newspaper','Read The retry trap','4 min · saved story','reader','', 'peach')]),textButton('View plan','day-plan'))}${section('This week',row('ChartNoAxesColumnIncreasing','Learning activity','3-day streak · 92 min logged','analytics'))}`,{tab:'today',customBar:top(common())});
add(daily,'day-plan','Daily plan','A date strip, visible completion, and full-width task rows replace a desktop schedule grid.',
  `${h('Today’s plan','Three short steps for sliding windows.','DSA PATTERN SPRINT',true)}<div class="calendar" aria-label="Plan days">${['M','T','W','T','F','S','S'].map((d,i)=>`<button class="${i===2?'on':''}" aria-pressed="${i===2}" data-select><small>${d}</small>${i || 30}</button>`).join('')}</div>${card(`${cardTitle('Day 4',pill('1 of 3 done'))}<p>30 min planned</p>${progress(33)}`,'sage')}${section('Tasks',activities(true))}${section('Plan schedule',row('CalendarDays','See the full 21 days','Flexible learning schedule','plan-detail'))}`,{tab:'today',bar:'Daily plan',back:'today',actions:ib('Ellipsis','Plan options','plan-actions')});
add(daily,'task','Task in focus','A bottom sheet gives the learning task one main action and a secondary detail link.',
  `${pill('Read · 8 min','lav')}${h('Read the pattern','Learn when to move the left pointer and what must stay true as the window grows.','DAY 4',true)}${card(`${cardTitle('Goal')}<p>Explain when a window stops meeting its condition before you move its left edge.</p>`,'soft')}${row('BookOpen','Open the resource','Sliding windows in practice','pattern-reader')}`,{sheet:'day-plan',bar:'Plan task',back:'day-plan',dock:button('Mark complete','day-complete','primary','Check')});
add(daily,'pattern-reader','Plan reading','A plan resource opens in a readable view with a direct path back to the task.',
  `${art('CodeXml')}<div class="spacer"></div>${h('Sliding windows in practice','Grow a window while its condition still holds.','PLAN RESOURCE · 8 MIN',true)}<div class="article-body"><p>Keep the left and right edges of a range. If adding the next character breaks the rule, move the left edge until the rule holds again.</p><h2>Ask one question</h2><p>What must be true of every range when you update the best answer? Write that condition in one sentence before coding.</p></div>`,{bar:'Plan reading',back:'task',dock:button('Mark task complete','day-complete','primary','Check')});
add(daily,'day-complete','Task completed','The completed task stays in context with a clear next step and visible undo.',
  `${h('Today’s plan','Two of three tasks complete.','DSA PATTERN SPRINT',true)}${status('CircleCheck','Task completed. You can undo it below.')}${textButton('Undo completion','day-plan')}${card(`${cardTitle('Day 4',pill('2 of 3 done'))}<p>30 min planned</p>${progress(67)}`,'sage')}${section('Tasks',list([row('CircleCheck','Read the pattern','Complete','','8 min'),row('Terminal','Try Longest Substring','Practice · 18 min','problem'),row('CircleCheck','Write down the invariant','Complete','note-compose','','peach')]))}`,{tab:'today',bar:'Daily plan',back:'today',dock:button('Next task','problem','primary','ArrowRight')});
add(daily,'search','Universal search','Search can jump to an article, problem, or note without exposing a long app directory.',
  `${h('Search','Find a topic across your workspace.')}${search('Search DevOrbit','sliding')}${chips([['All'],['Plans'],['Practice'],['Notes']])}${section('Matches',list([row('BookOpen','Sliding window patterns','Plan · Day 4','day-plan'),row('Terminal','Longest Substring Without Repeating Characters','Practice problem','problem','','lav'),row('NotebookPen','Sliding window invariant','Private note','note-compose','','peach')]))}`,{bar:'Search',back:'today'});
add(daily,'inbox','Notifications','Actionable friend and battle updates have direct destinations.',
  `${h('Notifications')}${section('New',list([row('UserPlus','Maya sent a friend request','12 minutes ago','requests','','lav'),row('Swords','Daniel invited you to a quiz','Tech quiz · 35 minutes ago','battle-lobby')]),textButton('Mark all read','inbox-read'))}${section('Earlier',list([row('CircleCheck','Your quiz result is ready','Yesterday','battle-result')]))}`,{bar:'Inbox',back:'today'});
add(daily,'inbox-read','Notification read state','Read and unread states are named in text as well as indicated visually.',
  `${h('Notifications')}${status('Check','You’re caught up.')}${section('Recent',list([row('UserPlus','Maya sent a friend request','Read · 12 minutes ago','requests'),row('Swords','Daniel invited you to a quiz','Read · 35 minutes ago','battle-lobby')]))}`,{bar:'Inbox',back:'today'});

const learn = 'Plan & explore';
add(learn,'learn','Learn hub','Resume a plan first. Reading and reference material have a home beside learning plans.',
  `${h('Learn','Pick a path or explore something new.')}${opened}${buttons(button('Open my plan','day-plan','secondary','ArrowRight'))}${section('Explore',`<div class="tileboard"><button data-to="plan-catalog">${icon('Route',26)}Learning plans</button><button data-to="feed" class="lav">${icon('Newspaper',26)}Tech Feed</button><button data-to="roadmap">${icon('Map',26)}Roadmaps</button><button data-to="library" class="peach">${icon('Library',26)}Learning Library</button></div>`)}${section('Tools',list([row('Github','Repository collections','Find and pin GitHub references','github'),row('Sparkles','AI Mentor','Get a hint or an explanation','mentor','','lav'),row('Users','Developer community','Find peers and shared plans','community')]))}`,{tab:'learn',customBar:top(common())});
add(learn,'plan-catalog','Plan catalog','Catalog cards show duration and daily effort before opening the schedule.',
  `${h('Learning plans','Pick a structured path for your next goal.')}${seg([['Discover','plan-catalog'],['Community','community-plans'],['My drafts','plan-builder']])}${chips([['All'],['Coding'],['Backend'],['Design']])}${hero('21 DAYS · 30 MIN / DAY',plan,'Build confidence with common interview patterns.','Preview plan','plan-detail','Route',true)}${section('More paths',list([row('Server','Backend Engineering Lab','28 days · 60 min per day','plan-detail','','lav'),row('Network','System Design Lab','28 days · 60 min per day','plan-detail')]))}`,{tab:'learn',bar:'Plans',back:'learn',actions:ib('Plus','Create a plan','plan-builder')});
add(learn,'plan-detail','Plan preview','A compact schedule preview describes the effort before the user commits.',
  `${h(plan,'Practice one useful pattern at a time.','CURATED PLAN')}${metrics([['21','Days'],['30 min','Daily effort'],['Flexible','Schedule']])}${section('First steps',list([row('CalendarDays','Day 1 · Arrays and hashing','3 tasks · 30 min'),row('CalendarDays','Day 2 · Two pointers','3 tasks · 30 min'),row('CalendarDays','Day 3 · Window basics','3 tasks · 30 min')]))}${card(`${cardTitle('What you’ll learn')}<p>Recognize common patterns, explain trade-offs, and log one takeaway a day.</p>`,'sage')}`,{bar:'Plan preview',back:'plan-catalog',actions:ib('Ellipsis','Plan options','plan-actions'),dock:button('Start this plan','day-plan','primary','ArrowRight')});
add(learn,'plan-actions','Plan actions','Pin, clone, import, and export stay in context instead of crowding the schedule.',
  `${list([row('Pin','Pin to Today','Keep this plan easy to resume','today'),row('Copy','Clone as draft','Make a private copy','plan-builder'),row('FileUp','Import a plan','Preview a DevOrbit JSON schedule','plan-import'),row('Download','Export schedule','Share the plan structure only','','','',toast('Schedule ready to export in the live app.')),row('Share2','Publish completed plan','Add a public reflection','plan-publish')])}`,
  {sheet:'day-plan',bar:'Plan actions',back:'day-plan'});
add(learn,'plan-builder','Plan builder','A vertical, day-by-day form keeps authoring manageable on a phone.',
  `${h('Build a plan','Set the goal, then add tasks one day at a time.', '',true)}${field('Plan title','Reliable APIs in a week')}${select('Schedule mode',['Flexible','Drip'])}${field('Learning goal','Practice safe retries and useful diagnostics.')}${section('Day 1',list([row('BookOpen','Write a request contract','Study · 25 min','task'),row('Hammer','Build a small endpoint','Build · 35 min','project-edit')]), textButton('Add task','task'))}${buttons(button('Import JSON','plan-import','flat','FileUp'))}`,{bar:'Draft editor',back:'plan-catalog',dock:button('Save draft','plan-catalog')});
add(learn,'plan-import','Import a plan','The file picker leads to a preview before any draft is saved.',
  `${h('Import a plan','Preview a DevOrbit JSON schedule before saving it to your drafts.')}${status('FileJson','reliable-api-lab.json selected')}${section('Schedule preview',card(`${cardTitle('Reliable APIs in a week',pill('3 days'))}<p>Backend · Intermediate · Flexible</p><p>First day · Design stable endpoints</p>`,'sage'))}${textButton('Choose a different file','plan-import')}`,{bar:'Import plan',back:'plan-actions',dock:button('Review in editor','plan-builder','primary','ArrowRight')});
add(learn,'community-plans','Community plans','Creator reflections and plan effort are visible before opening a shared schedule.',
  `${h('Community plans','Browse schedules shared by other developers.')}${seg([['Discover','plan-catalog'],['Community','community-plans'],['My drafts','plan-builder']],1)}${card(`${cardTitle('Practical API reliability',pill('3 days'))}<p>Daniel Cho · Backend · Intermediate</p><p>“Testing retries with the same request ID made the failure mode concrete.”</p>${buttons(button('Open plan','plan-detail','secondary','ArrowRight'))}`,'sage')}${section('More shared schedules',list([row('BookOpen','Frontend testing routine','Maya Sen · 20 min a day','plan-detail')]))}`,{tab:'learn',bar:'Plans',back:'plan-catalog'});
add(learn,'plan-publish','Publish a plan','A separate confirmation makes the scope of a public reflection clear.',
  `${h('Share what worked','Publish your completed plan with a short reflection.','PLAN COMPLETE',true)}${card(`${cardTitle('Queue reliability workshop',pill('Complete'))}<p>One-day plan · Backend</p>`,'sage')}${section('Your reflection',field('Public reflection','A short queue lab made the difference between acknowledgement and processing clear.','textarea'))}${status('ShieldCheck','Your notes and practice history stay in your workspace.')}`,{bar:'Publish plan',back:'plan-actions',dock:button('Publish plan','community-plans','primary','Share2')});
add(learn,'feed','Tech Feed','A compact editorial story leads the feed. Topic filters and Saved stay close.',
  `${h('Tech Feed','Engineering stories for your reading list.')}${chips([['For you'],['Latest'],['Trending']])}${card(`${art('Repeat2','lav')}<div class="story-copy"><span class="overline">DEV COMMUNITY · 4 MIN</span><button data-to="reader"><h2>${title}</h2><p>${storySub}</p></button></div>`,'story-card')}${section('More to read',list([row('Database','What a query plan tells you','Hacker News · 6 min','reader','','sage'),row('CalendarDays','Upcoming engineering events','Heap Heap Hurray','events','','peach')]),textButton('Open Reels','reels'))}`,{tab:'learn',bar:'Tech Feed',back:'learn',actions:ib('Bookmark','Reading shelf','reading-shelf')});
add(learn,'reader','Article reader','A calm reading surface puts the article first. Save and mark read stay within reach.',
  `${art('Repeat2','lav')}<div class="spacer"></div>${h(title,storySub,'DEV COMMUNITY · 4 MIN',true)}<div class="article-body"><p>When an upstream call times out, a retry can restore progress. When many callers retry together, the same response can overload the service again.</p><h2>Make the retry budget explicit</h2><p>Cap attempts, add jitter to backoff, and preserve the same request ID when a repeated write could trigger a second operation.</p></div>`,{bar:'Reader',back:'feed',actions:ib('Bookmark','Save article','reading-shelf'),dock:duo(button('Mark read','reading-shelf','primary','Check'),button('Original source','', 'secondary','ExternalLink',toast('The original source opens in the live app.')))});
add(learn,'reels','Tech Reel','An immersive, single-story reader includes a visible Next control and explicit actions.',
  `${art('Repeat2')}<div class="meta-line" style="color:#e5edd4"><span>DEV COMMUNITY</span><span>Story 1 of 5</span></div>${h(title,storySub,'TECH REELS',true)}<p>Retries help after a temporary failure. A retry budget prevents the follow-up traffic from making a strained service worse.</p>${buttons(button('Read full story','reader','primary lime','ArrowUpRight'))}`,
  {bar:'Tech Reels',back:'feed',theme:'reel-view',actions:ib('Bookmark','Save story','reading-shelf'),dock:duo(button('Share','', 'secondary','Share2',toast('Share sheet preview.')),button('Next story','reels-next','primary lime','ChevronDown'))});
add(learn,'reels-next','Next Reel','Paging updates the story position and keeps source and save controls stable.',
  `${art('Database')}<div class="meta-line" style="color:#e5edd4"><span>HACKER NEWS</span><span>Story 2 of 5</span></div>${h('Read the query plan','Start with real evidence before adding indexes.','TECH REELS',true)}`,
  {bar:'Tech Reels',back:'reels',theme:'reel-view',actions:ib('Bookmark','Save story','reading-shelf'),dock:button('Back to Tech Feed','feed','primary lime')});
add(learn,'reading-shelf','Saved and read','Bookmarks and completed reading live in one library with two views.',
  `${h('Reading shelf','Return to a story without searching for it again.')}${seg([['Saved','reading-shelf'],['Read','read-history']])}${list([row('Bookmark',title,'DEV Community · 4 min','reader'),row('Database','Examine a slow SQL query','Hacker News · 6 min','reader','','lav')])}`,{tab:'learn',bar:'Reading shelf',back:'feed'});
add(learn,'read-history','Reading history','A chronological list shows the stories marked as read.',
  `${h('Reading shelf','Stories you’ve marked as read.')}${seg([['Saved','reading-shelf'],['Read','read-history']],1)}${list([row('CircleCheck',title,'Read today · DEV Community','reader'),row('CircleCheck','Tail latency and what it hides','Read yesterday · Hacker News','reader')])}`,{tab:'learn',bar:'Reading shelf',back:'feed'});
add(learn,'events','Community events','Event dates and locations are visible in a scannable native-style list.',
  `${h('Upcoming events','Community events from Heap Heap Hurray.')}${card(`<span class="overline">12 DEC · ONLINE</span>${cardTitle('Reliable by design')}<p>A hands-on engineering meetup for developers.</p>`,'sage')}${card(`<span class="overline">18 DEC · BENGALURU</span>${cardTitle('Developer lightning talks')}<p>Short talks from the community.</p>`,'lav')}${buttons(button('Full events hub','','secondary','ExternalLink',toast('External events hub preview.')))}`,{tab:'learn',bar:'Events',back:'feed'});
add(learn,'roadmap','Roadmaps','An expandable topic path replaces a dense desktop graph while keeping prerequisites visible.',
  `${h('Roadmaps','See the next prerequisite and the topics it unlocks.')}${seg([['NeetCode'],['DSA'],['Engineering']])}${select('Collection',['NeetCode 150','Blind 75','NeetCode 250','NeetCode All','Core Skills'])}${section('Arrays & hashing',card(`${cardTitle('Foundation',pill('5 / 9 complete'))}${progress(56)}${row('CircleCheck','Arrays and hashing','Recommended first','practice')}${row('ArrowDown','Two pointers','Prerequisite · Arrays and hashing','practice')}${row('ArrowDown','Sliding window','Prerequisite · Two pointers','day-plan')}`,'sage'))}`,{tab:'learn',bar:'Roadmaps',back:'learn'});
add(learn,'library','Learning Library','Search resources and show reading progress without desktop-sized cards for every item.',
  `${h('Learning Library','Keep useful references in one place.')}${search('Find a resource')}${chips([['All'],['In progress'],['Completed']])}${list([row('BookOpen','HTTP Semantics','Reference · In progress','reader'),row('Database','PostgreSQL Documentation','Documentation · Saved','reader','','lav'),row('Globe','System Design Primer','Guide · Complete','github','','peach')])}${buttons(button('Add a resource','resource-add','secondary','Plus'))}`,{tab:'learn',bar:'Learning Library',back:'learn'});
add(learn,'resource-add','Add a resource','A focused sheet captures just the link and what the learner needs to remember.',
  `${field('Title','PostgreSQL query planning guide')}${field('Type','Documentation')}${field('Link','https://www.postgresql.org/docs/','url')}${field('Notes','','textarea','What should you revisit?')}`,{sheet:'library',bar:'Add resource',back:'library',dock:button('Save resource','library')});
add(learn,'github','GitHub collections','Repository search, collections, and pins fit a compact list.',
  `${h('Repositories','Find references and collect projects worth studying.')}${search('Find a GitHub repository')}${chips([['All saved'],['System design'],['Algorithms']])}${section('Pinned',list([row('Pin','System Design Primer','donnemartin/system-design-primer','repo-save')]))}${section('Saved',list([row('Github','TheAlgorithms / JavaScript','Algorithms','repo-save','','lav'),row('Github','Node.js','Runtime reference','repo-save')]))}`,{tab:'learn',bar:'GitHub',back:'learn',actions:ib('Plus','Save repository','repo-save')});
add(learn,'repo-save','Save a repository','A sheet groups collection membership and pinning under a single save action.',
  `${h('System Design Primer','donnemartin/system-design-primer','GITHUB',true)}${option('Folder','System design',true)}${option('Folder','Algorithms')}${field('New collection','','text','Enter a name')}<label class="check-row"><input type="checkbox" checked>Pin to top of saved repositories</label>`,{sheet:'github',bar:'Save repository',back:'github',dock:button('Save repository','github')});

const coding = 'Coding practice';
const problemName = 'Longest Substring Without Repeating Characters';
const tracker = (mode = 'recent') => `${h('Practice','Track problems and build a record of how you solved them.')}
  ${metrics([['38','Solved'],['12','In progress'],['7','Saved']])}<div class="spacer"></div>${seg([['Recent','practice'],['NeetCode','practice-neetcode'],['Saved','practice-saved']],['recent','neet','saved'].indexOf(mode))}
  ${mode === 'neet' ? select('Collection',['NeetCode 150','Blind 75','NeetCode 250','NeetCode All','Core Skills']) : search('Find a problem')}
  ${section(mode === 'saved' ? 'Saved problems' : mode === 'neet' ? 'Sliding window' : 'Continue practicing',list([
    row('Terminal',problemName,'Sliding window · Medium','problem',mode === 'saved' ? 'Saved' : 'Practicing','lav'),
    row('CodeXml','Two Sum','Arrays & hashing · Easy','problem',mode === 'saved' ? 'Saved' : 'Solved'),
    ...(mode === 'saved' ? [] : [row('Braces','Valid Parentheses','Stack · Easy','problem','Solved','peach')]),
  ]))}${buttons(button('Practice connections','practice-sync','flat','Link2'))}`;
add(coding,'practice','Practice tracker','Status moves into short labeled rows. Saved and NeetCode stay within Practice.',tracker(),{tab:'practice',customBar:top(common())});
add(coding,'practice-neetcode','NeetCode tracker','Collections change the scope without losing a single shared problem history.',tracker('neet'),{tab:'practice',bar:'Practice',back:'practice',actions:ib('SlidersHorizontal','Practice filters','practice-filters')});
add(coding,'practice-saved','Saved problems','Saved problems have their own quick list for revisits.',tracker('saved'),{tab:'practice',bar:'Practice',back:'practice',actions:ib('SlidersHorizontal','Practice filters','practice-filters')});
add(coding,'practice-filters','Practice filters','Secondary filters sit in a dismissible sheet with an Apply action.',
  `${select('Difficulty',['All levels','Easy','Medium','Hard'],2)}${select('Topic',['All topics','Sliding window','Arrays','Hash map'],1)}${select('Progress',['Any progress','Practicing','Solved','Not started'])}`,{sheet:'practice',bar:'Filters',back:'practice',dock:button('Apply filters','practice')});
add(coding,'problem','Problem detail','Provider actions are secondary to logging the learner’s own attempt. History and solutions open separately.',
  `${h(problemName,'Keep track of what you tried and what you learned.','SLIDING WINDOW',true)}<div class="chips">${pill('Medium','peach')}${pill('Practicing','lav')}</div>${section('Progress',list([row('History','Attempt history','2 recent attempts','practice-history'),row('CodeXml','Solution versions','2 personal · 1 accepted','solutions','','lav'),row('Sparkles','Ask for a hint','AI Mentor','mentor','','peach')]))}${section('Practice providers',list([row('ExternalLink','LeetCode','Open the exercise'),row('ExternalLink','NeetCode','Open roadmap and explanation')]))}`,
  {bar:'Problem',back:'practice',actions:ib('Bookmark','Save problem','practice-saved'),dock:button('Log attempt','attempt','primary','Plus')});
add(coding,'attempt','Log an attempt','A bottom sheet puts outcome, time, and one reflection in the thumb zone.',
  `${select('Outcome',['Practicing','Solved','Not started'])}${select('Time spent',['5 minutes','10 minutes','18 minutes','30 minutes'],2)}${select('Confidence',['Independent','With hints','Reviewed solution'],1)}${field('What did you learn?','','textarea','I kept a set of characters in the window.')}`,{sheet:'problem',bar:'Log attempt',back:'problem',dock:button('Save attempt','practice-history','primary','Check')});
add(coding,'practice-history','Attempt history','Personal notes and provider submissions have distinct labels and dates.',
  `${h('Attempt history',problemName,'PRACTICE',true)}${section('Your practice',list([row('NotebookPen','Practicing','Self-reported · 18 min · With hints','','Today','lav'),row('NotebookPen','Practicing','Self-reported · 12 min','','Yesterday','lav')]))}${section('LeetCode submissions',list([row('CircleCheck','Accepted','JavaScript · 48 ms','','Today'),row('CircleX','Wrong Answer','JavaScript · 53 ms','','Yesterday','peach'),row('Timer','Time Limit Exceeded','JavaScript','','30 Nov','peach')] ),textButton('View source','solutions'))}`,{bar:'History',back:'problem'});
const syntax = `<pre class="code-block" aria-label="Solution code"><b>function</b> lengthOfLongest(s) {\n  <b>let</b> left = 0, best = 0;\n  <b>const</b> seen = <b>new</b> Set();\n  <b>for</b> (<b>let</b> right = 0; right &lt; s.length; right++) {\n    <b>while</b> (seen.has(s[right])) seen.delete(s[left++]);\n    seen.add(s[right]);\n    best = Math.max(best, right - left + 1);\n  }\n  <b>return</b> best;\n}</pre>`;
add(coding,'solutions','Solution versions','A code-first reading view opens one version at a time and shows its origin and complexity.',
  `${h('Solutions','Review saved code and your reasoning.','PRACTICE',true)}${select('Version',['Accepted on LeetCode · JavaScript','Version 2 · JavaScript','Version 1 · JavaScript'])}${syntax}${card(`${cardTitle('Reasoning',pill('O(n) time'))}<p>Move the left edge only until the new character can fit without a duplicate.</p>`,'sage')}${row('ExternalLink','Open accepted submission','LeetCode')}`,{bar:'Versions',back:'problem',dock:button('New personal version','solution-edit','secondary','Plus')});
add(coding,'solution-edit','Edit a solution','Native-length fields capture complexity and edge cases beneath a dedicated code input.',
  `${h('New solution version','Save another version of your own approach.','PRACTICE',true)}${select('Language',['JavaScript','TypeScript','Python','Java','C++'])}${field('Code','function lengthOfLongest(s) {\n  // Track the current window.\n  const seen = new Set();\n  return 0;\n}','textarea','','code-input')}${field('Complexity','O(n) time, O(k) space')}${field('Reasoning','','textarea','Describe the invariant or edge case.')}`,{bar:'Edit solution',back:'solutions',dock:button('Save version','solutions')});
add(coding,'practice-sync','Sync status and import','Show connected services, counts, and a clear handoff for desktop extension setup.',
  `${h('Practice sync','Bring provider results into your journal.','CONNECTIONS',true)}${status('CircleCheck','LeetCode sync completed. 56 submissions processed, 21 accepted code records available.')}${section('Connections',list([row('CodeXml','LeetCode','priya-demo · Synced today','connections','Linked'),row('Route','NeetCode','priya-demo · Imported yesterday','connections','Linked','lav')]))}${section('Import options',list([row('FileUp','Import a capture','Choose a sanitized HAR file','capture-import'),row('Laptop','Full history extension','Continue setup in a desktop browser','extension-info')]))}`,{bar:'Practice sync',back:'practice',dock:button('Sync practice','practice-sync','primary','RefreshCw',toast('Practice sync completed in this preview.'))});
add(coding,'capture-import','Import a provider capture','A file-driven import shows the provider, file, and scope before uploading.',
  `${h('Import a capture','Choose a sanitized HAR file for the connected profile.', '',true)}${select('Provider',['LeetCode','NeetCode'])}${status('FileJson','leetcode-progress.har selected')}${notes('Review the capture for personal information before uploading. Import availability depends on the linked provider.')}`,{sheet:'practice-sync',bar:'Import capture',back:'practice-sync',dock:button('Import and sync','practice-sync','primary')});
add(coding,'extension-info','Desktop extension handoff','The phone explains where to complete extension setup and retains the sync status.',
  `<span class="badge-icon">${icon('Laptop',27)}</span>${h('Set up full history','Install the DevOrbit sync extension in a supported desktop browser.','LEETCODE',true)}${section('On desktop',list([row('Download','Download the extension','From Coding Practice'),row('Chrome','Load the unpacked extension','Chrome or Edge'),row('RefreshCw','Run practice sync','Results appear in your account')]))}${buttons(button('Copy setup reminder','','secondary','Copy',toast('Setup reminder copied in this preview.')))}`,{bar:'Full history',back:'practice-sync'});
add(coding,'mentor','AI Mentor','A teaching mode, explicit consent, and a short progressive hint keep assistance focused.',
  `${h('AI Mentor','Get a hint or clarify a technical concept.')}${select('Teaching mode',['Technical tutor','Article explanation','DSA hints','Code reviewer','Revision assistant'],2)}${field('Your question','When should I move the left edge of the window?','textarea')}<label class="check-row"><input type="checkbox" checked><span>I agree to send this question to the AI provider.</span></label>${button('Get a hint','mentor-answer','primary','Sparkles')}${card(`${cardTitle('Suggested next step')}<p>Trace an input where the same character appears twice.</p>`,'lav')}`,{bar:'AI Mentor',back:'problem'});
add(coding,'mentor-answer','Guided hint','An example and an actionable next prompt preserve the learning exercise.',
  `${h('A sliding window hint','Start with the invariant before choosing the loop.','AI MENTOR',true)}${card(`${cardTitle('Keep every character unique')}<p>When the next character is already in the window, move the left edge until that duplicate is gone.</p>`,'lav')}${section('Try a trace',`<pre class="code-block"><i>input:</i> a b c a\n<i>window before the repeat:</i> a b c\n<i>after moving left:</i> b c a</pre>`)}${status('Lightbulb','Try writing the condition for the loop before looking at a full solution.')}`,{bar:'Hint',back:'mentor',dock:button('Return to problem','problem','primary','ArrowRight')});

const recall = 'Recall & notes';
add(recall,'review','Review queue','The due count is clear and one short session is the main action.',
  `${h('Review','Recall a little today so it sticks tomorrow.')}${hero('DUE TODAY','4 flashcards','About 3 minutes · Backend and algorithms','Start review','flashcard','Layers3',true)}${section('Your materials',list([row('Layers2','All flashcards','28 cards across 5 topics','flashcard-list'),row('History','Review history','Past ratings and due dates','review-history','','lav'),row('NotebookPen','Knowledge Vault','Private notes and examples','vault','','peach')]))}`,{tab:'review',customBar:top(common())});
add(recall,'flashcard','Recall prompt','The screen keeps just the question and one reachable Reveal action.',
  `<div class="meta-line"><span>Card 1 of 4</span><span>Backend</span></div>${progress(25,'Review progress')}<div class="flashcard"><span class="overline">QUESTION</span><h2>Why use the same request ID for a retried write?</h2></div>${paragraph('Try answering before you reveal the card.')}`,{bar:'Daily review',back:'review',dock:button('Reveal answer','flashcard-answer','primary','Eye')});
add(recall,'flashcard-answer','Reveal and rate','The question stays visible, ratings are labeled, and every option is reachable.',
  `<div class="meta-line"><span>Card 1 of 4</span><span>Backend</span></div>${progress(25,'Review progress')}<p class="footnote">Why use the same request ID for a retried write?</p><div class="flashcard answer-card"><span class="overline">ANSWER</span><h2>One logical operation.</h2><p>A stable request ID ties every retry to the original write, so the server can return the same result.</p></div>${section('How well did you recall?',`<div class="ratings">${['Again','Hard','Good','Easy'].map(text=>button(text,'review-done','')).join('')}</div>`)}${row('NotebookPen','Open linked note','Why idempotency matters','note-compose')}`,{bar:'Daily review',back:'flashcard'});
add(recall,'review-done','Review summary','The completion state gives a next due date and a clear return to the queue.',
  `<div class="empty-center"><span class="big-icon">${icon('CircleCheck',37)}</span><h1>Review saved</h1><p>Good recall. This flashcard is due again on <strong>5 Dec</strong>.</p>${metric('3','Cards still due today')}</div>`,{bar:'Daily review',back:'review',dock:button('Return to review','review','primary','ArrowRight')});
add(recall,'flashcard-list','Flashcard library','Search and edit flashcards without entering a review session.',
  `${h('Flashcards','Manage your prompts, answers, and topics.')}${search('Find a flashcard')}${list([row('Layers3','Why reuse a request ID?','Backend · Due today','flashcard-compose'),row('Layers3','When should a window shrink?','Algorithms · Due 5 Dec','flashcard-compose','','lav'),row('Layers3','What does EXPLAIN show?','Databases · Due 6 Dec','flashcard-compose')])}${buttons(button('New flashcard','flashcard-compose','secondary','Plus'))}`,{tab:'review',bar:'Flashcards',back:'review'});
add(recall,'flashcard-compose','Edit a flashcard','The editor separates the question and answer, with a single save action.',
  `${h('Edit flashcard','Write the question the way you want to remember it.')}${field('Question','Why reuse a request ID?','textarea')}${field('Answer','It lets the server recognize one operation across several retries.','textarea')}${field('Topic','Backend')}`,{bar:'Edit flashcard',back:'flashcard-list',dock:button('Save flashcard','flashcard-list')});
add(recall,'review-history','Review history','Past ratings and future due dates are visible beneath each prompt.',
  `${h('Review history','See when you reviewed a card and when it comes back.')}${section('Today',list([row('CircleCheck','Why reuse a request ID?','Rated Good · Due 5 Dec','flashcard-list','09:41')]))}${section('Yesterday',list([row('History','What does EXPLAIN show?','Rated Hard · Due 6 Dec','flashcard-list','','lav')]))}`,{tab:'review',bar:'History',back:'review'});
add(recall,'vault','Knowledge Vault','Private notes use a mobile list with short excerpts and a prominent capture action.',
  `${h('Knowledge Vault','Keep the explanations worth revisiting.')}${search('Find a private note')}${section('Recent',list([row('NotebookPen','Why idempotency matters','Backend · Updated today','note-compose'),row('NotebookPen','Sliding window invariant','Algorithms · Updated today','note-compose','','lav'),row('NotebookPen','Reading an EXPLAIN plan','Databases · Updated yesterday','note-compose')]),textButton('Export','account-data'))}`,{tab:'review',bar:'Notes',back:'review',dock:button('New note','note-compose','primary','Plus')});
add(recall,'note-compose','Write and reuse a note','The composer captures a short explanation, with a flashcard action in context.',
  `${h('Edit note','Keep the idea in your own words.','PRIVATE NOTE',true)}${field('Title','Why idempotency matters')}${field('Topic','Backend')}${field('Explanation','A stable request ID turns repeated requests into a single logical operation.','textarea')}${row('CodeXml','Code example or source','Optional detail','note-details')}${row('Layers3','Make flashcard','Use the title and explanation','flashcard-compose')}`,{bar:'Note editor',back:'vault',dock:button('Save note','vault')});
add(recall,'note-details','Note details','Optional code and reference fields sit behind a separate detail screen.',
  `${h('Add detail','Keep examples, trade-offs, and sources with the note.','PRIVATE NOTE',true)}${field('Code example','return existingResult(key) ?? createOrder(key)','textarea','','code-input')}${field('When to use it','When a write can be retried after an uncertain response.','textarea')}${field('Source link','https://developer.mozilla.org/','url')}`,{bar:'Note details',back:'note-compose',dock:button('Save details','note-compose')});

const social = 'Community & battles';
add(social,'community','Developer community','Community has explicit People, Friends, and Requests states with familiar mobile lists.',
  `${h('Community','Learn with people who share your interests.')}${seg([['Discover','community'],['Friends','friends'],['Requests','requests']])}${search('Find names, handles, or skills')}${list([row('avatar:DC','Daniel Cho','Platform engineer · Go, Kubernetes','friend-profile','','sage'),row('avatar:MS','Maya Sen','Full-stack engineer · React','friend-profile','','lav'),row('avatar:EG','Elena Garcia','Data engineer · PostgreSQL','friend-profile','','peach')])}${buttons(button('Open Battle Arena','arena','secondary','Swords'))}`,{bar:'Community',back:'learn'});
add(social,'friends','Friends list','Accepted friends have a clear route to their profile or a timed challenge.',
  `${h('Community','Keep your learning circle close.')}${seg([['Discover','community'],['Friends','friends'],['Requests','requests']],1)}${list([row('avatar:DC','Daniel Cho','Platform engineer · Friend','friend-profile'),row('avatar:EG','Elena Garcia','Data engineer · Friend','friend-profile','','peach')])}${buttons(button('Challenge a friend','arena','secondary','Swords'))}`,{bar:'Friends',back:'community'});
add(social,'requests','Friend requests','Incoming and outgoing requests are separated, with clear request actions.',
  `${h('Friend requests','Manage invitations to connect.')}${seg([['Discover','community'],['Friends','friends'],['Requests','requests']],2)}${section('Incoming',card(`${row('avatar:MS','Maya Sen','Frontend testing and accessibility','','','lav')}${duo(button('Accept','friends','primary'),button('Decline','friends','secondary'))}`))}${section('Sent',list([row('avatar:SI','Sam Idris','Requested yesterday','','Pending','peach')]))}${textButton('Blocked accounts','blocked')}`,{bar:'Requests',back:'community'});
add(social,'blocked','Blocked accounts','Privacy controls remain accessible from requests and Profile settings.',
  `${h('Blocked accounts','Manage who can contact you in DevOrbit.')}${list([row('avatar:JP','Jules Park','Blocked','','Unblock','lav',toast('Account unblocked in this preview.'))])}`,{bar:'Blocked accounts',back:'requests'});
add(social,'friend-profile','Public developer profile','A profile focuses on shared work and one social next step.',
  `<div class="profile-head">${avatar('DC','large')}<div><h1>Daniel Cho</h1><p>@daniel-cho · Platform engineer</p></div></div>${paragraph('Learning to design reliable services, one small lab at a time.')}${chips([['Go'],['Kubernetes'],['System design']])}${section('Published plans',list([row('Route','Practical API reliability','3 days · Backend','community-plans')]))}${section('Shared interests',list([row('BookOpen','Reliability patterns','Two topics in common'),row('Swords','Challenge Daniel','Tech Quiz, Bug Hunt, or System Design','arena')]))}`,{bar:'Developer profile',back:'friends',actions:ib('Ellipsis','Profile options','blocked'),dock:button('Invite to a battle','arena','primary','Swords')});
add(social,'arena','Battle Arena','Mode, opponent, and recent results are visible without leaving the invitation screen.',
  `${h('Battle Arena','Challenge a friend to a short technical round.')}${section('Choose a mode',`${option('CircleHelp','Tech Quiz · 3 min',true)}${option('Bug','Bug Hunt · 5 min')}${option('Network','System Design · 8 min')}`)}${section('Opponent',list([row('avatar:DC','Daniel Cho','Friend · Available','friends')]))}${section('Recent match',list([row('Trophy','Tech Quiz with Daniel','You won · Yesterday','battle-result')]),textButton('Rankings','leaderboard'))}`,{bar:'Battle Arena',back:'community',dock:button('Send invitation','battle-lobby','primary','Send')});
add(social,'battle-lobby','Battle lobby','Readiness is labeled for each player and the timer starts after both are ready.',
  `${h('Tech Quiz','The timer starts when both players are ready.','MATCH LOBBY')}${metrics([['3 min','Round time'],['5','Questions'],['30 XP','Eligible win']])}${section('Players',list([row('avatar:PR','Priya Rao','You','','Getting ready'),row('avatar:DC','Daniel Cho','Opponent','','Ready','lav')]))}${status('Timer','You can leave before the match begins.')}`,{bar:'Battle lobby',back:'arena',dock:button('I’m ready','battle-question','primary','Check')});
add(social,'battle-question','Timed battle','One question per screen reduces distraction. The timer and position remain easy to scan.',
  `<div class="meta-line"><span>Question 5 of 5</span><span>${icon('Timer',17)} 1:46 left</span></div>${progress(80,'Questions completed')}${h('What makes a write safe to retry?','Choose the best answer.','TECH QUIZ',true)}${option('Circle','A stable idempotency key',true)}${option('Circle','A longer network timeout')}${option('Circle','A new request ID each time')}${option('Circle','A bigger response payload')}`,{bar:'Tech Quiz',back:'arena',dock:button('Submit final answer','battle-result','primary','ArrowRight')});
add(social,'battle-result','Results and answer review','The result separates match outcome, earned XP, and the explanation.',
  `${hero('MATCH COMPLETE','You won','Tech Quiz against Daniel Cho','','','Trophy',true)}${metrics([['4 / 5','Your score'],['3 / 5','Daniel’s score'],['+30 XP','Earned']])}${section('Answer review',card(`${cardTitle('What makes a write safe to retry?')}<p>A stable idempotency key lets the server handle every retry as one logical operation.</p>`,'sage'))}${buttons(button('Leaderboard','leaderboard','secondary','Trophy'))}`,{bar:'Battle results',back:'arena',dock:button('Done','arena')});
add(social,'leaderboard','Leaderboard','Selected scopes and the personal ranking use labels, numbers, and clear alignment.',
  `${h('Leaderboard','Compare eligible learning and battle XP.')}${seg([['Weekly'],['Overall'],['Friends']])}${card(`${cardTitle('Your rank',pill('#2'))}<p>175 XP · 3 wins this week</p>`,'sage')}${section('Top developers',list([row('avatar:MS','1 · Maya Sen','4 battle wins','','205 XP','lav'),row('avatar:PR','2 · Priya Rao','3 battle wins','','175 XP'),row('avatar:DC','3 · Daniel Cho','2 battle wins','','145 XP','peach')]))}${status('Info','XP comes from eligible reading, recall, and contested battles.')}`,{bar:'Rankings',back:'arena'});

const account = 'Profile & account';
add(account,'profile','Profile hub','Profile organizes personal activity, projects, relationships, and workspace settings.',
  `<div class="profile-head">${avatar('PR','large')}<div><h1>Priya Rao</h1><p>@priya-rao · Backend engineer</p></div></div>${metrics([['3 days','Streak'],['175 XP','This week'],['38','Solved']])}${section('Your workspace',list([row('ChartNoAxesColumnIncreasing','Learning activity','Streaks and time logged','analytics'),row('Hammer','Projects','Backlog, progress, and evidence','projects','','lav'),row('Users','Friends & community','Requests, profiles, and battles','community')]))}${section('Account',list([row('Settings2','Settings','Preferences, privacy, connections','settings'),row('UserRound','Edit profile','Public name and rank participation','profile-edit')]))}`,{tab:'profile',customBar:top(common())});
add(account,'analytics','Growth analytics','Lead with learning time and a compact daily trend, followed by recent activity.',
  `${h('Learning activity','See where you spent time and how often you returned.')}${seg([['7 days'],['30 days'],['90 days']])}${metrics([['92 min','Time logged'],['3 days','Streak'],['7','Tasks done']])}${section('Minutes by day',card(`<div class="bars" role="img" aria-label="Minutes logged Mon 16, Tue 30, Wed 32, Thu 0, Fri 7, Sat 7, Sun 0">${[16,30,32,0,7,7,0].map((num,i)=>`<span class="${i===2?'active':''}"><i style="height:${Math.round(num/32*82)}px"></i>${['M','T','W','T','F','S','S'][i]}</span>`).join('')}</div>`,'sage'))}${section('Recent activity',list([row('CircleCheck','Read the pattern','Plan task · Today'),row('Terminal','Longest Substring','Practice · Yesterday','practice-history')]),textButton('Export','account-data'))}`,{bar:'Analytics',back:'profile'});
add(account,'projects','Build Projects','Status filters replace a three-column board that would be cramped on a phone.',
  `${h('Build projects','Move small builds from idea to evidence.')}${chips([['All'],['Backlog'],['In progress'],['Completed']])}${list([row('Hammer','Reliable task queue','In progress · Retry policy','project-edit','','lav'),row('NotebookPen','Query plan notebook','Backlog · SQL examples','project-edit'),row('CircleCheck','HTTP contract lab','Completed · Contract tests','project-edit','','peach')])}`,{tab:'profile',bar:'Projects',back:'profile',dock:button('New project','project-edit','primary','Plus')});
add(account,'project-edit','Edit a project','Status, evidence, and reflection use a single-column editing flow.',
  `${h('Edit project','Update progress and capture what you learned.')}${field('Title','Reliable task queue')}${select('Status',['Backlog','In progress','Completed'],1)}${field('Evidence link','','url','Repository or demo URL')}${field('Reflection','A retry policy is easier to test when the queue has a stable job ID.','textarea')}`,{bar:'Edit project',back:'projects',dock:button('Save project','projects')});
add(account,'profile-edit','Profile privacy','Public visibility and ranked participation are independently labeled.',
  `${h('Edit profile','Choose the details other developers can see.')}${field('Display name','Priya Rao')}${field('Handle','priya-rao')}${field('Role','Backend engineer')}${select('Profile visibility',['Public','Private'])}<label class="check-row"><input type="checkbox" checked><span>Include my public profile in rankings.</span></label>${textButton('Manage blocked accounts','blocked')}`,{bar:'Edit profile',back:'profile',dock:button('Save profile','profile')});
add(account,'settings','Settings','Native-style settings groups replace the desktop tabs and expose privacy and data controls.',
  `${h('Settings')}${section('Learning',list([row('SlidersHorizontal','Preferences','Daily time, timezone, and goals','preferences'),row('Link2','Practice connections','LeetCode and NeetCode','connections')]))}${section('Account & privacy',list([row('ShieldCheck','Profile privacy','Visibility and ranking','profile-edit'),row('FolderOpen','Account data','Export, copy guest data, or delete account','account-data'),row('Palette','Appearance','System default','appearance')]))}${section('Support',list([row('Info','About DevOrbit','Product information','about'),row('LogOut','Sign out','Return to a guest session','welcome')]))}`,{bar:'Settings',back:'profile'});
add(account,'preferences','Learning preferences','Daily time and the detected timezone can be reviewed and edited directly.',
  `${h('Learning preferences','Adjust your schedule and learning goals.', '',true)}${select('Daily time',['15 minutes','30 minutes','60 minutes','90 minutes'],1)}${field('Timezone','Asia/Kolkata')}${select('Experience',['Beginner','Intermediate','Advanced'],1)}${field('Goal','Build practical interview and backend skills.','textarea')}`,{bar:'Preferences',back:'settings',dock:button('Save preferences','settings')});
add(account,'connections','Practice connections','Provider links are separated from the heavier sync and import tools.',
  `${h('Practice connections','Link public handles to your practice journal.', '',true)}${card(`${cardTitle('LeetCode',pill('Linked','sage'))}<p>priya-demo · Synced today</p>${buttons(button('View sync details','practice-sync','secondary','RefreshCw'))}`,'sage')}${card(`${cardTitle('NeetCode',pill('Linked','lav'))}<p>priya-demo · Last import yesterday</p>${buttons(button('Import practice','capture-import','secondary','FileUp'))}`,'lav')}${status('Info','Only link profiles that belong to you.')}`,{bar:'Connections',back:'settings'});
add(account,'appearance','Appearance','System, light, and dark choices use visible text labels with a selected state.',
  `${h('Appearance','Choose how DevOrbit looks on this device.')}${option('Smartphone','Match system',true)}${option('Sun','Light')}${option('Moon','Dark')}`,{bar:'Appearance',back:'settings',dock:button('Use this appearance','settings')});
add(account,'guest-copy','Preview guest progress','Transfer is opt-in, names the destination account, and gives counts before copying.',
  `${h('Bring your progress','Copy the work you started on this device into your account.','GUEST WORKSPACE',true)}${card(`${cardTitle('Copy to your account')}<p>priya.rao@example.com</p>`,'sage')}${section('Ready to copy',list([row('Route','Plan run','Learning plans','','1'),row('NotebookPen','Notes','Knowledge Vault','','2','lav'),row('Terminal','Practice attempts','Coding practice','','3','peach')]))}${status('ShieldCheck','Your guest copy stays on this device. Existing account entries are kept.')}`,{bar:'Guest progress',back:'account-data',dock:buttons(button('Copy to my account','guest-copied','primary','Copy'),button('Skip for now','today','flat'))});
add(account,'guest-copied','Guest copy complete','A confirmation ends the transfer with a direct route back to the learning workspace.',
  `<div class="empty-center"><span class="big-icon">${icon('Check',40)}</span><h1>Progress copied</h1><p>Your plan, notes, and practice attempts are ready in your account.</p></div>`,{bar:'Guest progress',back:'account-data',dock:button('Go to Today','today','primary','ArrowRight')});
add(account,'account-data','Account data','Export, transfer, and deletion remain distinct, with deletion in a separate confirmation.',
  `${h('Account data','Manage the information in your DevOrbit workspace.')}${list([row('Download','Export learning data','Save a copy of your workspace','','','sage',toast('Export preview. No personal data was sent.')),row('Copy','Review guest progress','Eligible records from this device','guest-copy','','lav'),row('Trash2','Delete account','Open a separate confirmation','delete-account','','peach')])}`,{bar:'Account data',back:'settings'});
add(account,'delete-account','Delete confirmation','A typed confirmation makes the scope visible and protects against accidental taps.',
  `${h('Delete account','This removes your DevOrbit account and its stored workspace.', '',true)}${status('TriangleAlert','This action is permanent. Export your data first if you want to keep a copy.','peach')}${section('Confirm',field('Type DELETE to continue','','text','DELETE'))}`,{sheet:'account-data',bar:'Delete account',back:'account-data',dock:'<button class="primary" disabled>Delete account</button>'});
add(account,'about','About DevOrbit','Product information is available from Settings without introducing a separate app destination.',
  `${brand()}<div class="spacer"></div>${h('About DevOrbit','A daily learning workspace for developers.')}${card(`${cardTitle('What you can do')}<p>Make a plan, practice skills, turn learning into notes and flashcards, and connect with people studying the same topics.</p>`,'sage')}`,{bar:'About',back:'settings'});

const container = spec => `<div class="scroll${spec.plain?' full':''}">${spec.body}</div>`;
function frame(spec) {
  const barLabel = spec.bar ?? spec.label;
  const heading = spec.body.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];
  const topbar = spec.customBar ?? (spec.plain ? '' : bar(heading === esc(barLabel) ? '' : barLabel,spec.back,spec.actions));
  return `${sys()}${topbar}${container(spec)}${spec.dock ? bottom(spec.dock) : ''}${spec.tab ? nav(spec.tab) : ''}${home}`;
}
function screenHtml(spec) {
  if (!spec.sheet) return frame(spec);
  return `${frame(screens[spec.sheet])}<div class="sheet-scrim" data-to="${spec.back}" aria-hidden="true"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(spec.bar)}"><span class="sheet-grab" aria-hidden="true"></span><header class="sheet-head"><h1>${esc(spec.bar)}</h1>${ib('X','Close',spec.back)}</header>${container(spec)}${spec.dock ? bottom(spec.dock) : ''}${home}</section>`;
}

const wire = Object.fromEntries(Object.entries(screens).map(([id,spec])=>[id,{label:spec.label,group:spec.group,theme:spec.theme ?? '',back:spec.back ?? '',sheet:Boolean(spec.sheet),html:screenHtml(spec)}]));
for (const [id,spec] of Object.entries(wire)) {
  for (const match of spec.html.matchAll(/data-to="([^" ]+)"/g)) {
    if (!wire[match[1]]) throw new Error(`${id} links to missing screen ${match[1]}`);
  }
}
const index = Object.entries(groups).map(([group,ids],i)=>`<details class="index-group"${i===1?' open':''}><summary>${esc(group)}</summary>${ids.map(id=>button(screens[id].label,id)).join('').replaceAll('class="primary"','')}</details>`).join('');
const options = Object.entries(groups).map(([group,ids])=>`<optgroup label="${esc(group)}">${ids.map(id=>`<option value="${id}">${esc(screens[id].label)}</option>`).join('')}</optgroup>`).join('');
const runtime = String.raw`
(() => {
  const data = JSON.parse(document.getElementById('design-data').textContent);
  const phone = document.getElementById('phone');
  const caption = document.getElementById('stage-caption');
  const picker = document.getElementById('screen-picker');
  const params = new URLSearchParams(location.search);
  const capture = params.has('capture');
  document.body.classList.toggle('capture-mode', capture);
  let current, timer;
  const trail = [];
  const announce = message => {
    const note = phone.querySelector('.toast');
    note.textContent = message;
    note.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { note.hidden = true; }, 3300);
  };
  const show = (id, message = '') => {
    const next = data[id];
    if (!next) return;
    current = id;
    phone.className = 'phone ' + next.theme;
    phone.innerHTML = next.html + '<div class="toast" role="status" hidden></div>';
    phone.setAttribute('aria-label', next.label + ' preview');
    phone.dataset.screen = id;
    if (next.sheet) {
      for (const element of phone.children) {
        if (!element.matches('.sheet, .sheet-scrim, .toast')) element.inert = true;
      }
    }
    caption.textContent = next.group + ' / ' + next.label;
    picker.value = id;
    if (!capture) {
      const previous = document.querySelector('.index-group button[aria-current]');
      previous?.removeAttribute('aria-current');
      const currentNav = document.querySelector('.index-group button[data-to="' + id + '"]');
      currentNav?.setAttribute('aria-current','true');
      if (currentNav) currentNav.closest('details').open = true;
      history.replaceState(null,'','#' + id);
    }
    if (message) announce(message);
  };
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-to],[data-select],[data-toast]');
    if (!control || control.disabled) return;
    if (control.dataset.to) {
      const isBack = ['Back','Close'].includes(control.getAttribute('aria-label')) || control.matches('.sheet-scrim');
      let destination = control.dataset.to;
      if (isBack) destination = trail.pop() || destination;
      else if (!phone.contains(control) || control.hasAttribute('data-root')) trail.length = 0;
      else if (destination !== current) trail.push(current);
      show(destination, control.dataset.toast || '');
      return;
    }
    if (control.hasAttribute('data-toast')) announce(control.dataset.toast);
    if (control.hasAttribute('data-select')) {
      const peers = control.classList.contains('option') ? control.parentElement.querySelectorAll('.option[data-select]') : control.parentElement.querySelectorAll('[data-select]');
      peers.forEach(peer => {
        const selected = peer === control;
        peer.classList.toggle('on', selected);
        peer.setAttribute('aria-pressed', String(selected));
      });
    }
  });
  document.addEventListener('input', event => {
    if (!event.target.matches('[data-filter]')) return;
    const query = event.target.value.trim().toLowerCase();
    for (const row of event.target.closest('.scroll').querySelectorAll('.rowlist .row')) {
      row.style.display = !query || row.textContent.toLowerCase().includes(query) ? '' : 'none';
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && data[current]?.sheet) show(trail.pop() || data[current].back);
  });
  picker.addEventListener('change', () => show(picker.value));
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  window.openDemoScreen = show;
  const first = params.get('s') || location.hash.slice(1);
  show(data[first] ? first : 'today');
})();`;

const css = await readFile(new URL('./mobile.css', import.meta.url), 'utf8');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DevOrbit Mobile Prototype</title><style>${css}</style></head><body><main class="workspace"><aside class="screen-index" aria-label="Screen index"><div class="index-brand">${brand()}</div><p class="index-hint">Mobile design prototype · Sample data<br>Use the index or tap through the app.</p>${index}</aside><section class="stage" aria-label="Phone preview"><select id="screen-picker" class="picker" aria-label="Jump to a screen">${options}</select><div class="phone-frame"><div id="phone" class="phone"></div></div><p class="stage-caption" id="stage-caption"></p></section></main><script type="application/json" id="design-data">${JSON.stringify(wire).replaceAll('<','\\u003c')}</script><script>${runtime}</script></body></html>`;
await writeFile(new URL('../../../output/mobile/DevOrbit-Mobile-Prototype.html', import.meta.url), html);
const manifest = { groups:Object.entries(groups).map(([name,ids])=>({name,description:groupsInfo[name],screens:ids.map(id=>({id,name:screens[id].label,note:screens[id].detail}))})),count:Object.keys(screens).length };
await writeFile(new URL('./screens.json', import.meta.url), JSON.stringify(manifest,null,2));
console.log(`Built ${manifest.count} screens in ${manifest.groups.length} groups.`);
