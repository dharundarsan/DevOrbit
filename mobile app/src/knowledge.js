import LibraryDesign from './LibraryDesign';
import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Pressable, ScrollView, TextInput } from 'react-native';
import { githubSuggestions, githubTopics, githubQueries } from '../../shared/github-explore.js';
import { useIsFocused } from '@react-navigation/native';
import { library } from '../../shared/catalog.js';
import { addDays, localDay, ratings, safeURL, summarize } from '../../shared/model.js';
import { openLink, query } from './api';
import { exportJSON } from './files';
import { HeaderTools } from './learning';
import { SmartRevision } from './revision';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Actions, Body, Button, Card, Confirm, Empty, Field, Hero, Icon, IconButton, Label, Metrics, Muted, Notice, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Sheet, ThemeSwitch, Title, useAction } from './ui';

const todayFor = state => localDay(new Date(), state.preferences.timezone);
const scheduled = state => state.cards.filter(card => card.due <= todayFor(state)).sort((a, b) => a.due.localeCompare(b.due));

export function ReviewScreen({ navigation }) {
  const { state, user, refreshAccount } = useWorkspace();
  const refresh = useAction();
  const due = scheduled(state);
  return <Page main trailing={<HeaderTools navigation={navigation} />} refresh={user ? () => refresh.run(refreshAccount) : undefined} refreshing={refresh.busy}>
    <Title subtitle="Recall an idea, rate it, and let DevOrbit schedule it again.">Daily Revision</Title>
    {refresh.error && <Notice error>{refresh.error}</Notice>}
    <SmartRevision navigation={navigation} />
    {due.length > 0 && <Hero label="Due today" title={`${due.length} ${due.length === 1 ? 'flashcard' : 'flashcards'}`} description="A short review session" icon="review">
      <Button icon="arrow" onPress={() => navigation.navigate('ReviewSession')}>Start review</Button>
    </Hero>}
    <Section title="Your materials">
      <Row icon="review" title="Flashcards" description={`${state.cards.length} in your library`} onPress={() => navigation.navigate('Flashcards')} />
      <Row icon="history" title="Review history" description="Past ratings and next due dates" onPress={() => navigation.navigate('ReviewHistory')} />
      <Row icon="pen" title="Knowledge Vault" description="Private notes and examples" onPress={() => navigation.navigate('Vault')} />
      <Button variant="secondary" icon="plus" onPress={() => navigation.navigate('Flashcard')}>New flashcard</Button></Section>
  </Page>;
}

export function FlashcardLibraryScreen({ navigation }) {
  const { state } = useWorkspace();
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const cards = state.cards.filter(card => `${card.front} ${card.back} ${card.topic}`.toLowerCase().includes(term)).sort((a, b) => a.due.localeCompare(b.due));
  return <Page navigation={navigation} title="Review" dock={<Button icon="plus" onPress={() => navigation.navigate('Flashcard')}>New flashcard</Button>}>
    <Title subtitle="Manage your questions, answers, and topics.">Flashcards</Title>
    <SearchField placeholder="Find a flashcard" value={search} onChangeText={setSearch} />
    {cards.length ? cards.map(card => <Row key={card.id} icon="review" title={card.front} description={`${card.topic || 'General'} · Due ${card.due}`}
      onPress={() => navigation.navigate('Flashcard', { id: card.id })} />) : <Empty icon="review" title={term ? 'No matching flashcards' : 'No flashcards yet'} />}
  </Page>;
}

export function ReviewHistoryScreen({ navigation }) {
  const { state } = useWorkspace();
  const today = todayFor(state);
  const yesterday = addDays(today, -1);
  const [limit, setLimit] = useState(30);
  const history = state.cards.flatMap(card => card.history.map(item => ({ ...item, cardId: card.id, front: card.front }))).sort((a, b) => b.at.localeCompare(a.at));
  const groups = new Map();
  for (const item of history.slice(0, limit)) {
    const day = localDay(new Date(item.at), state.preferences.timezone);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(item);
  }
  return <Page navigation={navigation} title="Review">
    <Title subtitle="See when you reviewed a card and when it comes back.">Review history</Title>
    {groups.size ? [...groups].map(([day, items]) => <Section key={day} title={day === today ? 'Today' : day === yesterday ? 'Yesterday' : day}>
      {items.map(item => <Row key={`${item.cardId}-${item.id}`} icon="history" title={item.front} description={`${item.rating} · Next due ${item.due}`}
        onPress={() => navigation.navigate('Flashcard', { id: item.cardId })} />)}
    </Section>) : <Empty icon="history" title="No reviews recorded" />}
    {history.length > limit && <Button variant="secondary" onPress={() => setLimit(limit + 30)}>More reviews</Button>}
  </Page>;
}

export function ReviewSessionScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const [ids] = useState(() => scheduled(state).filter(card => !route?.params?.ids || route.params.ids.includes(card.id)).map(card => card.id));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [summary, setSummary] = useState(null);
  const attempt = useRef(null);
  const action = useAction();
  const card = state.cards.find(item => item.id === ids[index]);
  const rate = rating => action.run(async () => {
    attempt.current ??= globalThis.crypto.randomUUID();
    const result = await act({ type: 'review', id: card.id, rating, requestId: attempt.current });
    attempt.current = null;
    setSummary({ rating, due: result.state.cards.find(item => item.id === card.id).due });
  });
  return <Page navigation={navigation} title="Daily review" dock={card && !summary && !revealed ? <Button icon="review" onPress={() => setRevealed(true)}>Reveal answer</Button> : undefined}>
    {summary ? <>
      <Hero label="Daily review" title="Review saved" icon="done" description={`${summary.rating} · Next due ${summary.due}`} />
      <Body>{`${index + 1} of ${ids.length} cards reviewed.`}</Body>
      <Button icon="arrow" onPress={() => {
        if (index === ids.length - 1) navigation.goBack();
        else { setIndex(index + 1); setRevealed(false); setSummary(null); }
      }}>{index < ids.length - 1 ? 'Next card' : 'Finish review'}</Button>
    </> : card ? <>
      <Label>{`Card ${index + 1} of ${ids.length}`}</Label><Progress value={index * 100 / ids.length} label="Review progress" />
      <Card emphasized style={{ minHeight: 235, justifyContent: 'center', padding: 20 }}>
        <Pill>{card.topic || 'Recall'}</Pill><Title compact>{card.front}</Title>
        {revealed && <Body selectable>{card.back}</Body>}
      </Card>
      {revealed && <Section title="How well did you recall?">
        <Actions>{ratings.map(rating => <Button key={rating} variant="secondary" style={{ flexGrow: 1, flexBasis: '45%' }} disabled={action.busy} onPress={() => rate(rating)}>{rating}</Button>)}</Actions>
        {card.noteId && <Row icon="pen" title="Open linked note" onPress={() => navigation.navigate('Note', { id: card.noteId })} />}
      </Section>}
    </> : <Empty icon="review" title="No cards due" description="You can create a card or return when a review is due." />}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function VaultScreen({ navigation }) {
  const { state } = useWorkspace();
  const [query, setQuery] = useState('');
  const action = useAction();
  const notes = state.notes.filter(note => `${note.title} ${note.tag} ${note.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <Page navigation={navigation} title="Knowledge Vault" dock={<Button icon="plus" onPress={() => navigation.navigate('Note')}>New note</Button>}>
    <Title subtitle="Keep the examples and explanations worth revisiting.">Knowledge Vault</Title>
    <SearchField placeholder="Find a private note" value={query} onChangeText={setQuery} />
    {notes.length ? notes.map(note => <Row key={note.id} icon="pen" title={note.title} description={note.tag || note.body.slice(0, 85)} onPress={() => navigation.navigate('Note', { id: note.id })} />)
      : <Empty icon="pen" title={query ? 'No notes match' : 'Your vault is empty'} description="Write one concept in your own words." />}
    {!!state.notes.length && <Button variant="quiet" icon="download" onPress={() => action.run(() => exportJSON('devorbit-notes.json', state.notes))}>Export notes</Button>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function NoteScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const note = state.notes.find(item => item.id === route.params?.id);
  const fields = { title: '', tag: '', body: '', example: '', why: '', url: '' };
  const [item, setItem] = useState(() => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, note?.[key] ?? value])));
  const action = useAction();
  useEffect(() => {
    if (!route.params?.details) return;
    setItem(previous => ({ ...previous, ...route.params.details }));
    navigation.setParams({ details: null });
  }, [navigation, route.params?.details]);
  const field = (key, label, args) => <Field key={key} label={label} value={item[key]} onChangeText={value => setItem(previous => ({ ...previous, [key]: value }))} {...args} />;
  return <Page navigation={navigation} title="Note editor" dock={<Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    await act({ type: 'note', id: note?.id, item }); navigation.goBack();
  })}>Save note</Button>}>
    <Title compact label="Private note">{note ? 'Edit note' : 'Write a note'}</Title>
    {field('title', 'Title', { maxLength: 120 })}{field('tag', 'Topic', { maxLength: 70 })}{field('body', 'Explanation', { multiline: true, maxLength: 10000 })}
    <Row icon="code" title="Code, trade-offs, or source" description={item.example || item.why || item.url ? 'Edit additional details' : 'Add optional context'}
      onPress={() => navigation.navigate('NoteDetails', { example: item.example, why: item.why, url: item.url })} />
    {note && <>
      <Row icon="review" title="Make a flashcard" description="Start with this note’s title and explanation" onPress={() => navigation.navigate('Flashcard', { noteId: note.id })} />
      <Confirm title="Delete note" message="This removes the note and unlinks its flashcards." onConfirm={async () => { await act({ type: 'note-delete', id: note.id }); navigation.goBack(); }} />
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function NoteDetailsScreen({ navigation, route }) {
  const [details, setDetails] = useState(route.params);
  const action = useAction();
  const field = (name, label, props) => <Field label={label} value={details[name]} onChangeText={value => setDetails(current => ({ ...current, [name]: value }))} {...props} />;
  return <Page navigation={navigation} title="Note details" dock={<Button icon="check" onPress={() => action.run(() => {
    const url = details.url.trim();
    if (url && !safeURL(url)) throw new Error('Enter a valid HTTP or HTTPS source link.');
    navigation.popTo('Note', { details: { ...details, url } }, { merge: true });
  })}>Save details</Button>}>
    <Title label="Private note" subtitle="Keep examples, trade-offs, and sources with the note.">Note details</Title>
    {field('example', 'Code example', { multiline: true, maxLength: 10000 })}
    {field('why', 'Use cases and trade-offs', { multiline: true, maxLength: 3000 })}
    {field('url', 'Source URL', { keyboardType: 'url', maxLength: 1000 })}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function FlashcardScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const card = state.cards.find(item => item.id === route.params?.id);
  const note = state.notes.find(item => item.id === route.params?.noteId);
  const [form, setForm] = useState({ front: card?.front ?? note?.title ?? '', back: card?.back ?? note?.body?.slice(0, 6000) ?? '', topic: card?.topic ?? note?.tag ?? '' });
  const action = useAction();
  const field = (key, label, maxLength, multiline = false) => <Field label={label} value={form[key]} maxLength={maxLength} multiline={multiline} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} />;
  return <Page navigation={navigation} title="Flashcard" dock={<Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    await act({ type: 'card', id: card?.id, item: { ...form, noteId: note?.id || card?.noteId } }); navigation.goBack();
  })}>Save flashcard</Button>}>
    <Title compact>{card ? 'Edit flashcard' : 'Create a flashcard'}</Title>
    {field('front','Question',300,true)}{field('back','Answer',6000,true)}{field('topic','Topic',80)}
    {note && <Notice icon="pen">Linked to {note.title}.</Notice>}
    {card && <Confirm title="Delete flashcard" message="This removes the card and its review history." onConfirm={async () => { await act({ type: 'card-delete', id: card.id }); navigation.goBack(); }} />}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

const projectStatus = ['Backlog', 'In progress', 'Completed'];
const resourceStatus = ['Not started', 'In progress', 'Completed'];
const curated = library.map(([title, type, url], i) => ({ id: `curated-${i}`, title, type, url, status: 'Not started', notes: '' }));

export function LibraryScreen({navigation}) { return <LibraryDesign navigation={navigation}/>; }

export function ProjectsScreen({ navigation }) {
  const { state } = useWorkspace();
  const [scope, setScope] = useState('All');
  const items = state.projects.filter(item => scope === 'All' || scope === item.status);
  return <Page navigation={navigation} title="Projects" dock={<Button icon="plus" onPress={() => navigation.navigate('Project')}>New project</Button>}>
    <Title subtitle="Turn a learning goal into something you can show.">Build Projects</Title>
    <Segments items={['All', ...projectStatus]} value={scope} onChange={setScope} />
    {items.length ? items.map(item => <Row key={item.id} icon="work" title={item.title} description={[item.status, item.goal].filter(Boolean).join(' · ')} onPress={() => navigation.navigate('Project', { id: item.id })} />)
      : <Empty icon="work" title="No projects in this view" description="Add a project and track it from idea to completion." />}
  </Page>;
}

export function MaterialEditorScreen({ navigation, route, onClose }) {
  const { state, act } = useWorkspace();
  const project = route.name === 'Project';
  const id = route.params?.id;
  const existing = project ? state.projects.find(item => item.id === id) : state.resources.find(item => item.id === id) ?? curated.find(item => item.id === id);
  const status = project ? projectStatus : resourceStatus;
  const blanks = project ? { title: '', goal: '', status: status[0], url: '', reflection: '' } : { title: '', type: '', status: status[0], url: '', notes: '' };
  const [form, setForm] = useState(Object.fromEntries(Object.entries(blanks).map(([key, value]) => [key, existing?.[key] ?? value])));
  const kind = project ? 'project' : 'resource';
  const action = useAction();
  const field = (key, label, props) => <Field label={label} value={form[key]} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} {...props} />;
  const dock = <Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    await act({ type: kind, id, item: form });
    if (onClose) onClose(); else navigation.goBack();
  })}>{`Save ${kind}`}</Button>;
  const fields = <>
    {field('title','Title',{ maxLength: project ? 120 : 150 })}
    {project ? field('goal','Goal',{ maxLength:2000 }) : field('type','Resource type',{ maxLength:40 })}
    {!onClose && <Select label="Progress" items={status} value={form.status} onChange={value => setForm(current => ({ ...current, status: value }))} />}
    {field('url',project ? 'Repository or evidence URL' : 'Resource URL',{ keyboardType:'url',maxLength:1000 })}
    {project ? field('reflection','Learning reflection',{ multiline:true,maxLength:3000 }) : field('notes','Notes',{ multiline:true,maxLength:3000 })}
    {!onClose && form.url && <Button variant="secondary" icon="external" onPress={() => action.run(() => openLink(form.url))}>Open link</Button>}
    {id && !id.startsWith('curated-') && <Confirm title={`Delete ${kind}`} message={`Remove this ${kind} from your workspace?`} onConfirm={async () => {
      await act({ type: `${kind}-delete`, id }); navigation.goBack();
    }} />}
    {action.error && <Notice error>{action.error}</Notice>}
  </>;
  return onClose ? <Sheet title="Add resource" onClose={() => { if (!action.busy) onClose(); }} dock={dock}>{fields}</Sheet>
    : <Page navigation={navigation} title={project ? 'Project' : 'Resource'} dock={dock}><Title compact>{`${existing ? 'Edit' : 'Add'} ${kind}`}</Title>{fields}</Page>;
}

export function GitHubScreen({ navigation }) {
  const { state, act } = useWorkspace();
  const [mode,setMode]=useState('Discover'),[topic,setTopic]=useState(0),[filters,setFilters]=useState(false),[creating,setCreating]=useState(false),[newName,setNewName]=useState(''),[note,setNote]=useState('');
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('');
  const [path, setPath] = useState(null);
  const [scope, setScope] = useState('All repositories');
  const [edit, setEdit] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [pin, setPin] = useState(false);
  const [collection, setCollection] = useState('');
  const action = useAction();
  const focus = useIsFocused();
  const remote = useRemote(path, { enabled: focus });
  const sets = state.repoCollections ?? [];
  const pins = state.pinnedRepos ?? [];
  const visible = (sets.find(item => item.name === scope)?.repos ?? state.repos).slice().sort((a, b) => Number(pins.includes(b)) - Number(pins.includes(a)));
  const memberships = name => sets.filter(item => item.repos.includes(name)).map(item => item.name);
  const startEdit = name => { setEdit(name); setNote(state.repoStudyNotes?.find(n=>n.name.toLowerCase()===name.toLowerCase())?.note||''); setChosen(memberships(name)); setPin(pins.includes(name)); setCollection(''); action.setError(''); };
  const save = () => action.run(async () => {
    const labels = [...new Set([...chosen, ...(collection.trim() ? [collection.trim()] : [])])];
    await act({ type: 'repo', name: edit, saved: true, note, addCollections: labels, removeCollections: memberships(edit).filter(label => !labels.includes(label)), pinned: pin });
    setEdit(null);
  });
  const button=(label,press,selected=false)=> <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={press} style={{paddingVertical:7,paddingHorizontal:12,borderWidth:1,borderColor:'#494454',borderRadius:8,backgroundColor:selected?'#513e7f':'#211e27',alignItems:'center'}}><Text style={{fontFamily:'Geist',fontSize:12,color:selected?'#c3adf7':'#e7e0ed'}}>{label}</Text></Pressable>;
  const repos=mode==='Discover'?(remote.data?.items??githubSuggestions):visible.filter(n=>n.toLowerCase().includes(text.toLowerCase())).map(n=>githubSuggestions.find(r=>r.name===n)??{name:n,title:n.split('/')[1]});
  return <Page design surface="#15121b" navigation={navigation} title="GitHub Explore" trailing={button(mode==='Discover'?'Filters':'+ Collection',()=>mode==='Discover'?setFilters(!filters):setCreating(true))}>
    <View style={{flexDirection:'row',borderWidth:1,borderColor:'#494454',backgroundColor:'#1d1a23',borderRadius:12,padding:4,gap:4}}>{['Discover','Saved'].map(tab=><View key={tab} style={{flex:1}}>{button(tab+(tab==='Saved'?' ('+state.repos.length+')':''),()=>{setMode(tab);setText('');},mode===tab)}</View>)}</View>
    <TextInput accessibilityLabel="Search GitHub repositories" placeholder={mode==='Saved'?'Filter saved repos…':'Search repos, topics, or architecture'} placeholderTextColor="#958ea0" value={text} onChangeText={setText} onSubmitEditing={()=>mode==='Discover'&&setPath(query('/github',{q:text.trim()||githubQueries[topic],language}))} style={{backgroundColor:'#211e27',borderWidth:1,borderColor:'#494454',borderRadius:8,padding:10,color:'#e7e0ed',fontFamily:'Geist',fontSize:12}}/>
    {mode==='Discover'&&filters&&<><Select label="Language" value={language} items={['','Go','Rust','Python','TypeScript','JavaScript','Java']} format={n=>n||'All languages'} onChange={value=>{setLanguage(value);setPath(query('/github',{q:text.trim()||githubQueries[topic],language:value}));}}/>{button('Search GitHub',()=>setPath(query('/github',{q:text.trim()||githubQueries[topic],language})))}</>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{mode==='Discover'?githubTopics.map((t,i)=><View key={t}>{button(i===0?'All':t,()=>{setTopic(i);setPath(query('/github',{q:githubQueries[i],language}));},topic===i)}</View>):['All repositories',...sets.map(s=>s.name)].map(t=><View key={t}>{button(t==='All repositories'?'All ('+state.repos.length+')':t,()=>setScope(t),scope===t)}</View>)}</ScrollView>
    {remote.loading&&<Muted>Searching GitHub…</Muted>}{!!remote.error&&<Notice error>{remote.error}</Notice>}
    {repos.map(repo=><View key={repo.name} style={{backgroundColor:'#1d1a23',borderWidth:1,borderColor:pins.includes(repo.name)?'#6f6187':'#494454',borderRadius:12,padding:16,gap:12}}><View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><Text style={{fontFamily:'SpaceMono',fontSize:11,color:'#cbc3d7',flex:1}}>{repo.name.replace('/',' / ')}</Text>{pins.includes(repo.name)&&<Text style={{color:'#c3adf7',fontSize:11}}>Pinned</Text>}</View><Text style={{fontFamily:'SpaceGrotesk',fontSize:16,color:'#e7e0ed'}}>{repo.title||repo.name.split('/')[1]}</Text>{mode==='Discover'&&repo.description&&<Text style={{fontFamily:'Geist',fontSize:12,lineHeight:17,color:'#cbc3d7'}}>{repo.description}</Text>}{mode==='Discover'&&<Text style={{color:'#cbc3d7',fontSize:11}}>{Number.isFinite(repo.stars)?'☆ '+repo.stars.toLocaleString()+'   ':''}{repo.language}</Text>}{mode==='Saved'&&!!state.repoStudyNotes?.find(n=>n.name===repo.name)?.note&&<Text style={{borderWidth:1,borderColor:'#494454',borderRadius:8,padding:12,color:'#e7e0ed',fontFamily:'Geist',fontSize:12}}>{state.repoStudyNotes.find(n=>n.name===repo.name).note}</Text>}
      <View style={{borderTopWidth:1,borderColor:'#494454',paddingTop:12,flexDirection:'row',gap:8}}><View style={{flex:1}}>{button(mode==='Discover'?(state.repos.includes(repo.name)?'Saved':'Save'):(memberships(repo.name).join(', ')||'Collections'),()=>startEdit(repo.name))}</View>{button('Open',()=>action.run(()=>openLink('https://github.com/'+repo.name)))}{mode==='Saved'&&button('Remove',()=>action.run(()=>act({type:'repo',name:repo.name,saved:false})))}</View></View>)}
    {!repos.length&&<Empty icon="repo" title={mode==='Saved'?'No saved repositories yet':'No repositories found'}/>}
    {creating&&<Sheet title="New collection" onClose={()=>setCreating(false)}><Field label="Collection name" value={newName} maxLength={60} onChangeText={setNewName}/><Button busy={action.busy} onPress={()=>action.run(async()=>{await act({type:'repo-collection',name:newName});setCreating(false);setNewName('');})}>Create collection</Button>{action.error&&<Notice error>{action.error}</Notice>}</Sheet>}
    {edit && <Sheet title="Save repository" onClose={() => { if (!action.busy) setEdit(null); }} dock={<Button busy={action.busy} icon="check" onPress={save}>Save repository</Button>}>
      <Body>{edit}</Body><Field label="Study note" value={note} onChangeText={setNote} maxLength={1000} multiline/>
      {sets.map(item => <Row key={item.name} icon="folder" title={item.name} selected={chosen.includes(item.name)} trailing={chosen.includes(item.name) ? <Icon name="check" /> : undefined}
        onPress={() => setChosen(previous => previous.includes(item.name) ? previous.filter(name => name !== item.name) : [...previous, item.name])} />)}
      <Field label="New collection name" maxLength={60} value={collection} onChangeText={setCollection} />
      <Row icon="pin" title="Pin repository" trailing={<ThemeSwitch accessibilityLabel="Pin repository" value={pin} onValueChange={setPin} />} />
      <Button variant="quiet" icon="external" onPress={() => action.run(() => openLink(`https://github.com/${edit.split('/').map(encodeURIComponent).join('/')}`))}>Open repository</Button>
      {state.repos.includes(edit) && <Button variant="danger" onPress={() => action.run(async () => { await act({ type: 'repo', name: edit, saved: false }); setEdit(null); })}>Remove from saved</Button>}
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
  </Page>;
}

const mentorModes = ['Technical tutor', 'Article explanation', 'DSA hints', 'Code reviewer', 'Revision assistant'];
export function MentorScreen({ navigation, route }) {
  const { user, api } = useWorkspace();
  const topic = route.params?.topic;
  const [mode, setMode] = useState(topic ? 'DSA hints' : mentorModes[0]);
  const [prompt, setPrompt] = useState(topic ? `Give me a hint for ${topic}.` : '');
  const [consent, setConsent] = useState(false);
  const action = useAction();
  useEffect(() => {
    if (!route.params?.followUp) return;
    setPrompt(route.params.followUp);
    setConsent(false);
    navigation.setParams({ followUp: null });
  }, [navigation, route.params?.followUp]);
  return <Page navigation={navigation} title="AI Mentor"><Title subtitle="Ask a question or request one focused hint.">AI Mentor</Title>
    {!user ? <Empty icon="lock" title="Sign in to open the mentor"><Button onPress={() => navigation.navigate('SignIn')}>Sign in</Button></Empty> : <>
      <Select label="Teaching mode" value={mode} items={mentorModes} onChange={setMode} />
      <Field label="Your question" value={prompt} onChangeText={setPrompt} multiline maxLength={6000} />
      <Row title="Send this text to Cloudflare Workers AI" trailing={<ThemeSwitch accessibilityLabel="Allow sending this question to the AI provider" value={consent} onValueChange={setConsent} />} />
      <Button icon="mentor" disabled={!consent || !prompt.trim()} busy={action.busy} onPress={() => action.run(async () => {
        const { answer } = await api('/mentor', { method: 'POST', data: { prompt, mode, consent } });
        navigation.navigate('MentorAnswer', { answer, prompt, mode });
      })}>Ask mentor</Button>
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function MentorAnswerScreen({ navigation, route }) {
  const { color } = useTheme();
  const { answer, prompt, mode } = route.params;
  return <Page navigation={navigation} title="AI Mentor" dock={<Button icon="arrow" onPress={() => navigation.popTo('Mentor', {
    followUp: `Give me an example I can work through for this question: ${prompt}`.slice(0, 6000),
  }, { merge: true })}>Ask a follow-up</Button>}>
    <Title label={mode}>{mode === 'DSA hints' ? 'Guided hint' : 'Mentor response'}</Title>
    <Card><Muted>Your question</Muted><Body selectable>{prompt}</Body></Card>
    <Card emphasized>{answer.split(/(```[\s\S]*?```)/g).filter(part => part.trim()).map((part, i) => part.startsWith('```')
      ? <Text selectable key={i} style={{ color: color.code, fontFamily: 'monospace', lineHeight: 21 }}>{part.replace(/^```[^\n]*\n?|```$/g, '').trim()}</Text>
      : <Body selectable key={i}>{part.replace(/^#{1,6}\s+/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').trim()}</Body>)}</Card>
  </Page>;
}

export function AnalyticsScreen({ navigation }) {
  const { color } = useTheme();
  const { state } = useWorkspace();
  const [days, setDays] = useState(7);
  const action = useAction();
  const stats = summarize(state, new Date(), days);
  const totals = new Map();
  for (const event of stats.activity) totals.set(event.day, (totals.get(event.day) ?? 0) + (event.minutes ?? 0));
  const span = Math.ceil(days / 7);
  const bars = [];
  for (let offset = 1 - days; offset <= 0; offset += span) {
    let minutes = 0;
    for (let i = offset; i <= Math.min(0, offset + span - 1); i++) minutes += totals.get(addDays(stats.day, i)) ?? 0;
    bars.push([addDays(stats.day, offset), minutes]);
  }
  const peak = Math.max(1, ...bars.map(([, minutes]) => minutes));
  return <Page navigation={navigation} title="Analytics"><Title subtitle="See what you completed and where you spent your time.">Growth Analytics</Title>
    <Segments items={[[7,'7 days'],[30,'30 days'],[90,'90 days']]} value={days} onChange={setDays} />
    <Metrics items={[[`${stats.minutes} min`,'Logged'],[stats.activity.length,'Activities'],[`${stats.streak} days`,'Streak']]} />
    <Section title={span === 1 ? 'Minutes by day' : `Minutes per ${span}-day period`}><Card><View style={{ flexDirection: 'row', gap: 6, height: 119, alignItems: 'flex-end' }}>
      {bars.map(([day, minutes], i) => <View key={day} accessible accessibilityLabel={`${day}, ${minutes} minutes`} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
        <View style={{ backgroundColor: i === bars.length - 1 ? color.accent : color.chart, height: Math.max(4, 89 * minutes / peak), width: '78%', borderRadius: 5 }} />
        <Muted style={{ fontSize: 11 }}>{day.slice(5)}</Muted>
      </View>)}
    </View></Card></Section>
    <Section title="Activity">{stats.activity.length ? stats.activity.slice(0, 30).map((item, i) => <Row key={i} icon="history" title={item.title} description={`${item.type} · ${item.day}`} />)
      : <Empty icon="chart" title="No activity in this range" />}</Section>
    <Button variant="secondary" icon="download" onPress={() => action.run(() => exportJSON('devorbit-activity.json', Object.values(state.events)))}>Export activity</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}
