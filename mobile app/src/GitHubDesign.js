import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { githubSuggestions, githubTopics, githubQueries, radarViews, radarList, radarStatus, radarDate, growthText, followsRepo, followAction } from '../../shared/github-explore.js';
import { openLink, query } from './api';
import { useRemote, useWorkspace } from './state';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors } from './native-design';
import { DesignPage, RequestFailure, Field, IconButton, Notice, Row, Sheet, ThemeSwitch, useAction } from './ui';

const languages = ['', 'Go', 'Rust', 'Python', 'TypeScript', 'JavaScript', 'Java'];
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const urlFor = name => 'https://github.com/' + name.split('/').map(encodeURIComponent).join('/');
const count = n => n >= 1000 ? +(n / 1000).toFixed(1) + 'k' : String(n);
const noteFor = (state, name) => state.repoStudyNotes?.find(item => same(item.name, name))?.note || '';
const groups = (state, name) => (state.repoCollections ?? []).filter(set => set.repos.some(n => same(n, name))).map(set => set.name);

function SaveSheet({ name, close }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [chosen, setChosen] = useState(() => groups(state, name));
  const [note, setNote] = useState(() => noteFor(state, name));
  const [pin, setPin] = useState(() => state.pinnedRepos?.some(n => same(n, name)) ?? false);
  const [collection, setCollection] = useState('');
  const save = () => action.run(async () => {
    const labels = collection.trim() ? [...chosen, collection.trim()] : chosen;
    await act({ type: 'repo', name, saved: true, note, pinned: pin, addCollections: labels,
      removeCollections: groups(state, name).filter(label => !labels.includes(label)) });
    close();
  });
  return <Sheet title="Save repository" onClose={() => !action.busy && close()}
    dock={<Action primary disabled={action.busy} onPress={save}>Save repository</Action>}>
    <Copy kind="mono">{name}</Copy>
    {(state.repoCollections ?? []).map(({ name: label }) => <Row key={label} icon="folder" title={label}
      selected={chosen.includes(label)} trailing={chosen.includes(label) && <Badge>Selected</Badge>}
      onPress={() => setChosen(prev => prev.includes(label) ? prev.filter(n => n !== label) : [...prev, label])} />)}
    <Field label="New collection name" maxLength={60} value={collection} onChangeText={setCollection} />
    <Field label="Study note" maxLength={1000} multiline value={note} onChangeText={setNote} />
    <Row icon="pin" title="Pin repository" trailing={<ThemeSwitch accessibilityLabel="Pin repository" value={pin} onValueChange={setPin} />} />
    {state.repos.some(n => same(n, name)) && <Action disabled={action.busy} onPress={() => action.run(async () => {
      await act({ type: 'repo', name, saved: false });
      close();
    })}>Remove from saved</Action>}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </Sheet>;
}

export function RepositoryScreen({ navigation, route }) {
  const { state } = useWorkspace();
  const { repo: initial, topic } = route.params;
  const { name } = initial;
  const [lookup, setLookup] = useState(false);
  const metadata = useRemote(lookup ? query('/github', { q: 'repo:' + name }) : null);
  const repo = metadata.data?.items.find(item => same(item.name, name)) ?? initial;
  const c = useColors();
  const [panel, setPanel] = useState('');
  const action = useAction();
  const labels = groups(state, name);
  const saved = state.repos.some(n => same(n, name));
  const metrics = [['Stars', Number.isFinite(repo.stars) && count(repo.stars)], ['Forks', Number.isFinite(repo.forks) && count(repo.forks)],
    ['License', repo.license]].filter(([, value]) => value);
  const link = id => {
    setPanel('');
    navigation.navigate('ProjectEdit', { id, repository: name });
  };
  return <DesignPage navigation={navigation} title={name} contentStyle={s.page}
    trailing={<IconButton label="Open repository" name="external" onPress={() => action.run(() => openLink(urlFor(name)))} />}>
    <Surface>
      <View style={s.wrap}>
        {!!(topic || repo.language) && <Badge>{[topic, repo.language].filter(Boolean).join(' · ')}</Badge>}
        {!!repo.updatedAt && <Copy kind="small" tone="secondary">Updated {new Date(repo.updatedAt).toLocaleDateString()}</Copy>}
      </View>
      <Copy heading kind="headline">{name}</Copy>
      {!!repo.description && <Copy>{repo.description}</Copy>}
      {!repo.language && !repo.description && !metrics.length && <>
        <Action disabled={metadata.loading} onPress={() => lookup ? metadata.refresh() : setLookup(true)}>
          {metadata.loading ? 'Loading…' : 'Load details from GitHub'}
        </Action>
        {!!metadata.error && <Notice error>{metadata.error}</Notice>}
        {!!metadata.data && repo === initial && <Copy>No matching public repository found.</Copy>}
      </>}
      {!!repo.focus && <Copy tone="secondary">Study focus · {repo.focus}</Copy>}
      {!!metrics.length && <View style={s.row}>{metrics.map(([label, value]) =>
        <View key={label} style={[s.grow, { backgroundColor: c.panel, borderRadius: 12, padding: 10, alignItems: 'center' }]}>
          <Copy tone="secondary" kind="label">{label}</Copy><Copy kind="title">{value}</Copy>
        </View>)}</View>}
      {!!noteFor(state, name) && <Copy selectable>{noteFor(state, name)}</Copy>}
    </Surface>
    <View style={s.stack}>
      <Action primary icon="save" onPress={() => setPanel('save')}>{saved ? 'Edit saved repository' : 'Save to Collection'}</Action>
      {!!labels.length && <Copy kind="small" tone="secondary">{labels.join(' · ')}</Copy>}
      <View style={s.row}>
        <Action style={[s.grow, { backgroundColor: c.accentSoft }]} onPress={() => navigation.navigate('Resource', { repository: name })}>Add to Library</Action>
        <Action style={s.grow} onPress={() => setPanel('project')}>Link to Project</Action>
      </View>
    </View>
    {!!action.error && <Notice error>{action.error}</Notice>}
    {panel === 'save' && <SaveSheet name={name} close={() => setPanel('')} />}
    {panel === 'project' && <Sheet title="Link to Project" onClose={() => setPanel('')}>
      <Copy>Review the repository link in the project editor before saving.</Copy>
      <Action onPress={() => link()}>New project</Action>
      {state.projects.map(p => <Row key={p.id} title={p.title} description={p.url ? 'Replace ' + p.url : 'Add repository link'} onPress={() => link(p.id)} />)}
    </Sheet>}
  </DesignPage>;
}

export function GitHubScreen({ navigation }) {
  const { state, act, user } = useWorkspace();
  const c = useColors();
  const focused = useIsFocused();
  const action = useAction();
  const [tab, setTab] = useState('Discover');
  const [view, setView] = useState('relevant');
  const saved = tab === 'Saved & Collections';
  const radar = tab === 'Radar';
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('');
  const [topic, setTopic] = useState(0);
  const [language, setLanguage] = useState('');
  const [sort, setSort] = useState('stars');
  const [path, setPath] = useState(null);
  const [resultTopic, setResultTopic] = useState('');
  const [panel, setPanel] = useState('');
  const [edit, setEdit] = useState('');
  const [scope, setScope] = useState('');
  const [newName, setNewName] = useState('');
  const searchRemote = useRemote(path, { enabled: focused && !saved && !radar });
  const radarRemote = useRemote('/github/radar', { enabled: focused && radar });
  const remote = radar ? radarRemote : searchRemote;
  const search = (options = {}) => {
    const next = query('/github', { q: text.trim() || githubQueries[topic], language, sort, ...options });
    const index = githubQueries.indexOf(options.q ?? (text.trim() || githubQueries[topic]));
    setResultTopic(index > 0 ? githubTopics[index] : '');
    if (next === path) remote.refresh();
    else setPath(next);
  };
  const sets = state.repoCollections ?? [];
  const pins = state.pinnedRepos ?? [];
  const collection = sets.find(item => same(item.name, scope));
  const results = remote.data?.items ?? (path ? [] : githubSuggestions);
  const repos = radar ? radarList(remote.data?.items ?? [], state, view) : saved ? (collection?.repos ?? state.repos)
    .filter(name => name.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => Number(pins.includes(b)) - Number(pins.includes(a)))
    .map(name => results.find(item => same(item.name, name)) ?? githubSuggestions.find(item => same(item.name, name)) ?? { name }) : results;
  const create = () => action.run(async () => {
    await act({ type: 'repo-collection', name: newName.trim() });
    setScope(newName.trim());
    setFilter('');
    setPanel('');
  });
  return <DesignPage title="GitHub Explore" navigation={navigation} contentStyle={[s.page, { gap: 16 }]}
    trailing={saved && <Action compact icon="plus" onPress={() => { setNewName(''); action.setError(''); setPanel('new'); }}>New</Action>}>
    <View style={[s.row, { borderRadius: 32, padding: 4, backgroundColor: c.panel, borderColor: c.edge, borderWidth: 1 }]}>
      {['Discover', 'Radar', 'Saved & Collections'].map(label => <Tap key={label} accessibilityState={{ selected: tab === label }}
        style={[s.grow, { borderRadius: 28, backgroundColor: tab === label ? c.lowest : 'transparent' }]}
        onPress={() => { action.setError(''); setTab(label); }}>
        <Copy kind="label" tone={tab === label ? 'text' : 'secondary'}>{label}</Copy>
      </Tap>)}
    </View>
    {radar ? <>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Open Source Radar</Copy>
        <Action compact onPress={remote.refresh} disabled={remote.loading}>Refresh</Action>
      </View>
      <View style={s.wrap}>{radarViews.map(([id, title]) => <Action key={id} compact primary={view === id}
        accessibilityState={{ selected: view === id }} onPress={() => setView(id)}>{title}</Action>)}</View>
      {!!remote.loading && <Copy>Loading Radar…</Copy>}
      {!!remote.error && <RequestFailure result={remote} />}
      {!!remote.data && <Copy kind="small" tone="secondary">{radarStatus(remote.data)}</Copy>}
      <Copy kind="small" tone="secondary">{view === 'following'
        ? user ? 'Follow public projects to check releases on scheduled syncs.' : 'Guest follows stay on this device. Sign in for background checks outside the shared list.'
        : 'Growth compares observed star counts. Intervals may vary with sync time.'}</Copy>
    </> : <>
    <View style={s.row}>
      <View style={s.grow}><Field labelHidden label="Search GitHub repositories" autoCorrect={false} maxLength={120}
        placeholder={saved ? 'Filter saved repositories…' : 'Search repositories…'} value={saved ? filter : text}
        onChangeText={saved ? setFilter : setText} returnKeyType="search" onSubmitEditing={() => !saved && search()} /></View>
      {!saved && <IconButton label="Search GitHub" name="search" onPress={() => search()} />}
    </View>
    {!saved ? <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        <Action compact onPress={() => setPanel('language')}>Lang: {language || 'All'}</Action>
        {['stars', 'updated'].map(key => <Action key={key} compact accessibilityState={{ selected: key === sort }}
          style={key === sort && { backgroundColor: c.accentSoft }} onPress={() => { setSort(key); search({ sort: key }); }}>
          {key === 'stars' ? 'Most stars' : 'Recently updated'}
        </Action>)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {githubTopics.map((label, i) => <Action key={label} compact primary={topic === i} accessibilityState={{ selected: topic === i }}
          onPress={() => { setTopic(i); setText(''); search({ q: githubQueries[i] }); }}>{label}</Action>)}
      </ScrollView>
      {remote.loading && <Copy tone="secondary">Searching GitHub…</Copy>}
      {!!remote.error && <RequestFailure result={remote} />}
    </> : <>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Collections ({sets.length})</Copy>
        <Action compact primary={!collection} onPress={() => setScope('')}>All ({state.repos.length})</Action>
      </View>
      {!!sets.length && <View style={s.wrap}>{sets.map(item => <Tap key={item.name}
        accessibilityState={{ selected: collection === item }} onPress={() => setScope(item.name)}
        style={{ width: '48%', alignItems: 'stretch' }}>
        <Surface featured={collection === item} style={{ gap: 4, backgroundColor: collection === item ? c.accentSoft : c.lowest }}>
          <Copy kind="action">{item.name}</Copy><Copy kind="small" tone="secondary">{item.repos.length} {item.repos.length === 1 ? 'repo' : 'repos'}</Copy>
        </Surface>
      </Tap>)}</View>}
      <Copy heading kind="title">{collection ? 'In “' + collection.name + '”' : 'All repositories'}</Copy>
    </>}
    </>}
    {!panel && !!action.error && <Notice error>{action.error}</Notice>}
    {repos.map(repo => {
      const { name } = repo;
      const stored = state.repos.some(n => same(n, name));
      const meta = [Number.isFinite(repo.stars) && count(repo.stars) + ' stars', repo.language].filter(Boolean).join(' · ');
      return <Surface key={name} style={{ gap: 6 }}>
        <View style={s.row}>
          <Tap accessibilityLabel={'Details for ' + name} style={[s.grow, { alignItems: 'flex-start' }]}
            onPress={() => navigation.navigate('Repository', { repo, topic: saved || radar ? '' : resultTopic })}>
            <Copy kind="title">{name}</Copy>
            {!!meta && <Copy kind="small" tone="secondary">{meta}</Copy>}
            {!saved && !!repo.description && <Copy tone="secondary">{repo.description}</Copy>}
            {saved && !!noteFor(state, name) && <Copy>{noteFor(state, name)}</Copy>}
          </Tap>
          <View>
            <IconButton name="save" label={(stored ? 'Edit saved ' : 'Save ') + name} selected={stored} onPress={() => setEdit(name)} />
            <IconButton label={'Open ' + name} name="external" onPress={() => action.run(() => openLink(urlFor(name)))} />
          </View>
        </View>
        {radar && <>
          <Copy kind="action" tone="accent">{growthText(repo)}</Copy>
          <Copy kind="small" tone="secondary">{[repo.match && 'Matches ' + repo.match, repo.archived && 'Archived',
            repo.forks != null && repo.forks + ' forks', repo.license, repo.updatedAt && 'Pushed ' + radarDate(repo.updatedAt)].filter(Boolean).join(' · ')}</Copy>
          {!!repo.observedAt && <Copy kind="small" tone="secondary">{repo.cached && 'Cached · '}Observed {new Date(repo.observedAt).toLocaleString()}</Copy>}
          {!!repo.release && <Action compact onPress={() => action.run(() => openLink(repo.release.url))}>
            Release {repo.release.tag} · {radarDate(repo.release.publishedAt)}</Action>}
          {!!repo.releaseCheckedAt && <Copy kind="small" tone="secondary">
            {repo.release ? 'Checked ' : 'No stable release as of '}{radarDate(repo.releaseCheckedAt)}</Copy>}
        </>}
        <View style={s.wrap}>
          {!!repo.id && !saved && <Action compact disabled={action.busy}
            accessibilityLabel={(followsRepo(state, repo) ? 'Unfollow ' : 'Follow ') + name}
            onPress={() => action.run(() => act(followAction(state, repo)))}>{followsRepo(state, repo) ? 'Unfollow' : 'Follow releases'}</Action>}
          {pins.some(n => same(n, name)) && <Badge>Pinned</Badge>}
          {saved && groups(state, name).map(label => <Badge key={label}>{label}</Badge>)}
        </View>
      </Surface>;
    })}
    {!repos.length && (saved || (!remote.loading && !remote.error)) &&
      <Copy tone="secondary">{radar ? view === 'following' ? 'Follow a project in Discover or Radar to see it here.' :
        view === 'relevant' ? 'No observations available yet.' : 'No comparable snapshots yet. Check back after the next observation window.'
        : saved && !filter ? 'No saved repositories yet' : 'No repositories found'}</Copy>}
    {panel === 'language' && <Sheet title="Language" onClose={() => setPanel('')}>
      {languages.map(value => <Row key={value} title={value || 'All languages'} selected={value === language}
        onPress={() => { setLanguage(value); setPanel(''); search({ language: value }); }} />)}
    </Sheet>}
    {panel === 'new' && <Sheet title="New collection" onClose={() => !action.busy && setPanel('')}>
      <Field label="Collection name" maxLength={60} value={newName} onChangeText={setNewName} />
      <Action primary disabled={action.busy || !newName.trim()} onPress={create}>Create collection</Action>
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    {!!edit && <SaveSheet name={edit} close={() => setEdit('')} />}
  </DesignPage>;
}
