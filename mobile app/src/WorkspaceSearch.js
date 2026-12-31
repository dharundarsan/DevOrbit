import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { curatedPlans, problems } from '../../shared/catalog.js';
import { engineeringPaths } from '../../shared/engineering-paths.js';
import { libraryResources } from '../../shared/learning-library.js';
import { apiConfigured, query } from './api';
import { useRemote, useWorkspace } from './state';
import { destination, destinations } from './workspace-links';
import { lookupProblem } from './practice';
import { DesignPage, Empty, Icon, IconButton, Notice, Remote, Row, SearchField, useAction } from './ui';
import { Action, Copy, Tap, layout as s } from './native-design';

const categories = ['All', 'Plans', 'Roadmaps', 'Problems', 'Resources', 'Notes', 'Flashcards', 'Projects', 'Articles'];

function workspaceIndex(state) {
  const sections = {};
  function add(group, route, icon, title, description, params, keywords = '') {
    (sections[group] ??= []).push({ route, icon, title, description, params,
      match: [title, description, keywords].join(' ').toLowerCase() });
  }
  for (const [route, [title, icon, detail]] of Object.entries(destinations)) add('Workspace', route, icon, title, detail);
  for (const entry of state.enrollments) add('Plans', 'PlanDetails', 'plan', entry.plan.title, 'My plan', { enrollmentId: entry.id });
  for (const plan of [...state.drafts, ...curatedPlans]) add('Plans', 'PlanDetails', 'plan', plan.title,
    state.drafts.includes(plan) ? 'Draft' : 'Learning plan · ' + plan.category, { planId: plan.id });
  for (const path of engineeringPaths) add('Roadmaps', 'PathSyllabus', 'map', path.title, 'Roadmap · ' + path.group,
    { path: path.id }, path.modules.map(item => item.title).join(' '));
  for (const note of state.notes) add('Notes', 'Note', 'pen', note.title, note.tag || 'Private note', { id: note.id }, note.body);
  for (const card of state.cards) add('Flashcards', 'Flashcard', 'review', card.front, card.topic || 'Flashcard', { id: card.id }, card.back);
  for (const project of state.projects) add('Projects', 'Project', 'code', project.title, 'Project', { id: project.id }, project.goal);
  for (const resource of libraryResources(state)) add('Resources', 'LibraryNotes', 'library', resource.title, resource.type, { id: resource.id }, resource.notes);
  const catalog = new Map(problems.map(item => [item.id, item]));
  for (const id of Object.keys(state.practice)) if (!catalog.has(id)) catalog.set(id, lookupProblem(state, id));
  for (const item of catalog.values()) add('Problems', 'Problem', 'code', item.title, item.topic + ' · ' + item.difficulty, { id: item.id });
  return sections;
}

export function SearchScreen({ navigation }) {
  const { accountId, state } = useWorkspace();
  const storageKey = 'devorbit-mobile.search.v1.' + (accountId ?? 'guest');
  return <Search key={storageKey} {...{ navigation, storageKey, state }} />;
}

function Search({ navigation, storageKey, state }) {
  const focused = useIsFocused();
  const open = useAction();
  const [text, setText] = useState('');
  const [category, select] = useState('All');
  const [recent, setRecent] = useState([]);
  const [storageError, setStorageError] = useState(false);
  const [limits, setLimits] = useState({});
  const limit = name => limits[name] ?? 6;
  const more = name => setLimits({ ...limits, [name]: limit(name) + 15 });
  const term = text.trim().toLowerCase();
  const [debounced, setDebounced] = useState('');
  const index = useMemo(() => workspaceIndex(state), [state]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      const list = JSON.parse(raw);
      if (active && Array.isArray(list)) setRecent(list.filter(item => typeof item === 'string'));
    }).catch(() => active && setStorageError(true));
    return () => { active = false; };
  }, [storageKey]);
  function save(list) {
    setRecent(list);
    AsyncStorage.setItem(storageKey, JSON.stringify(list)).then(() => setStorageError(false), () => setStorageError(true));
  }
  function remember() {
    if (term) save([text.trim(), ...recent.filter(item => item.toLowerCase() !== term)].slice(0, 6));
  }
  function change(value, filter = category) {
    setText(value);
    select(filter);
    setLimits({});
  }
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), 350);
    return () => clearTimeout(timer);
  }, [term]);
  const articles = category === 'Articles';
  const online = apiConfigured && (articles || category === 'All') && term.length > 1;
  const stories = useRemote(online && debounced === term ? query('/articles', { q: term, mode: 'latest' }) : null, { enabled: focused });
  const groups = Object.entries(index).filter(([name]) => term && (category === 'All' || name === category))
    .map(([name, rows]) => [name, rows.filter(item => item.match.includes(term))]).filter(([, rows]) => rows.length);
  const matches = groups.reduce((sum, [, rows]) => sum + rows.length, 0);
  const waiting = online && (term !== debounced || stories.loading);
  const count = matches + (stories.data?.items.length ?? 0);
  const clear = () => change('', 'All');
  const filters = categories.map(name => <Action key={name} compact primary={name === category}
      accessibilityLabel={name} accessibilityState={{ selected: name === category }} onPress={() => change(text, name)}>
      {name === 'All' && category === name && term && !waiting ? 'All (' + count + ')' : name}
    </Action>);
  return <DesignPage navigation={navigation} title="Workspace search" contentStyle={[s.page, { gap: 16 }]}>
    <View style={s.row}>
      <View style={s.grow}><SearchField placeholder="Search workspace" value={text} onChangeText={value => change(value)} onSubmitEditing={remember} /></View>
      {!!text && <IconButton name="close" label="Clear search" onPress={clear} />}
    </View>
    {!term && <Copy kind="title" heading>Search within</Copy>}
    {term ? <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.row}>{filters}</ScrollView> : <View style={s.wrap}>{filters}</View>}
    {!!open.error && <Notice error>{open.error}</Notice>}
    {storageError && <Notice error>Couldn’t access recent searches on this device.</Notice>}
    {!term ? <>
      {!!recent.length && <View style={s.stack}>
        <View style={s.row}><Copy style={s.grow} kind="title" heading>Recent searches</Copy>
          <Action compact onPress={() => save([])}>Clear all</Action></View>
        {recent.map(item => <View key={item} style={s.row}>
          <Tap style={[s.row, s.grow]} onPress={() => change(item)}><Icon name="history" /><Copy style={s.grow}>{item}</Copy></Tap>
          <IconButton name="close" label={'Remove ' + item} onPress={() => save(recent.filter(value => value !== item))} />
        </View>)}
      </View>}
      <Copy kind="title" heading>Quick jump</Copy>
      <Row icon="code" title="Bookmarked coding problems" trailing={String(Object.values(state.practice).filter(item => item.saved).length)}
        onPress={() => navigation.navigate('PracticeTracker', { view: 'Saved' })} />
      <Row icon="pen" title="Knowledge Vault notes" trailing={String(state.notes.length)} onPress={() => navigation.navigate('Vault')} />
    </> : <>
      {groups.map(([name, rows]) => <View key={name} style={s.stack}>
        <Copy kind="title" heading>{name} ({rows.length})</Copy>
        {rows.slice(0, limit(name)).map(item => <Row key={item.route + JSON.stringify(item.params)} title={item.title} icon={item.icon}
          description={item.description} onPress={() => { remember(); open.run(() => destination(navigation, item.route, item.params)); }} />)}
        {rows.length > limit(name) && <Action onPress={() => more(name)}>Show more {name.toLowerCase()}</Action>}
      </View>)}
      {online && term === debounced && <Remote result={stories}>{data => !!data.items.length && <View style={s.stack}>
        <Copy kind="title" heading>Articles ({data.items.length})</Copy>
        {data.items.slice(0, limit('Articles')).map(article => <Row key={article.id} icon="feed" title={article.title} description={article.source}
          onPress={() => { remember(); navigation.navigate('Article', { article }); }} />)}
        {data.items.length > limit('Articles') && <Action onPress={() => more('Articles')}>Show more articles</Action>}
      </View>}</Remote>}
      {articles && !online ? <Notice>{apiConfigured ? 'Enter at least two characters.' : 'Article search requires a connected API.'}</Notice>
        : !count && !waiting && !stories.error && <Empty icon="search" title="No matching results"
          description={'Nothing matched “' + text.trim() + '”. Try a broader keyword or clear the category filter.'}>
          <Action primary onPress={clear}>Clear Search</Action>
        </Empty>}
    </>}
  </DesignPage>;
}
