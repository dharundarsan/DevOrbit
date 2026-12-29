import React, { useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { DesignPage, Field, IconButton, SearchField, Select, Notice, Progress, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s } from './native-design';
import { useWorkspace } from './state';
import { libraryResources, resourceEntries } from '../../shared/learning-library.js';
import { openLink } from './api';

const labels = { All: 'All', 'In progress': 'Reading now', 'Not started': 'Queued', Completed: 'Completed' };

function ResourceCard({ navigation, resource, entries, detail }) {
  const { act, pending } = useWorkspace();
  const action = useAction();
  const { id, status, title, url, author, bookmark, length } = resource;
  const percent = status === 'Completed' ? 100 : /^\d{1,3}%$/.test(bookmark) ? parseInt(bookmark, 10) : null;
  const update = status => action.run(() => act({ type: 'resource', id, item: { ...resource, status } }));
  return <Surface testID={detail ? 'library-resource-context' : 'library-resource-' + id} featured={status === 'In progress'}>
    <View style={s.row}>
      <Copy kind="label" tone="secondary" style={s.grow}>{resource.type}</Copy>
      <Badge>{labels[status]}</Badge>
      {percent !== null && <Copy kind="mono" tone="accent">{percent}%</Copy>}
    </View>
    <View style={s.stack}>
      <Copy heading kind="title">{title}</Copy>
      {!!(author || length) && <Copy tone="secondary">{[author, length].filter(Boolean).join(' · ')}</Copy>}
      {!!bookmark && !/^\d{1,3}%$/.test(bookmark) && <Copy kind="small">Bookmark · {bookmark}</Copy>}
      {percent !== null && <Progress value={percent} />}
      {detail && !!resource.notes && <Copy selectable>{resource.notes}</Copy>}
    </View>
    <View style={s.wrap}>
      {status !== 'Completed' && <Action primary compact disabled={pending || action.busy}
        onPress={() => update(status === 'In progress' ? 'Completed' : 'In progress')}>
        {status === 'In progress' ? 'Complete' : 'Start reading'}
      </Action>}
      {status === 'Completed' && <Action compact onPress={() => update('In progress')} disabled={pending || action.busy}>Mark as reading</Action>}
      {!detail && <Action compact onPress={() => navigation.navigate('LibraryNotes', { id })}>Notes ({entries.length})</Action>}
      <Action compact onPress={() => navigation.navigate('Resource', { id })}>Edit progress</Action>
      {!!url && <Action compact icon="external" onPress={() => action.run(() => openLink(url))}>Original</Action>}
      {status === 'Not started' && <Action compact disabled={pending || action.busy} onPress={() => update('Completed')}>Complete</Action>}
    </View>
    {action.error && <Notice error>{action.error}</Notice>}
  </Surface>;
}

export function LibraryScreen({ navigation }) {
  const { state } = useWorkspace();
  const { width } = useWindowDimensions();
  const add = () => {
    setQuery('');
    setStatus('All');
    navigation.navigate('Resource');
  };
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('Default');
  const all = libraryResources(state);
  const recall = state.libraryEntries?.find(entry => entry.kind === 'Highlight');
  const results = all.filter(item => status === 'All' || status === item.status)
    .map(resource => ({ resource, entries: resourceEntries(state, resource.id) }))
    .filter(({ resource: r, entries }) => [r.title, r.author, r.type, r.notes, ...(r.tags ?? []), ...entries.map(e => e.body)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'Title') results.sort((a, b) => a.resource.title.localeCompare(b.resource.title));
  if (sort === 'Most notes') results.sort((a, b) => b.entries.length - a.entries.length);
  return <DesignPage navigation={navigation} title="Learning Library" contentStyle={s.page}
    trailing={width < 360 ? <IconButton name="plus" label="+ Add" onPress={add} />
      : <Action primary compact accessibilityLabel="+ Add" icon="plus" onPress={add}>Add</Action>}>
    <View style={s.stack}>
      <SearchField placeholder="Search library" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {Object.entries(labels).map(([key, label]) => <Action compact key={key} primary={key === status}
          accessibilityState={{ selected: key === status }} onPress={() => setStatus(key)}>
          {label} ({key === 'All' ? all.length : all.filter(item => item.status === key).length})
        </Action>)}
      </ScrollView>
      <Select label="Sort" inline items={['Default', 'Title', 'Most notes']} value={sort} onChange={setSort} />
    </View>
    {recall && !query && status === 'All' && <Surface>
      <Copy kind="mono" tone="accent">Daily recall · {recall.chapter}</Copy>
      <Copy selectable>{recall.body}</Copy>
    </Surface>}
    {!results.length && <Copy>No resources match these filters.</Copy>}
    {results.map(row => <ResourceCard key={row.resource.id} navigation={navigation} {...row} />)}
  </DesignPage>;
}

export function LibraryNotesScreen({ navigation, route }) {
  const { state, act, pending } = useWorkspace();
  const resource = libraryResources(state).find(item => item.id === route.params.id);
  const entries = resourceEntries(state, route.params.id);
  const chapters = [...new Set(['General', ...(resource?.chapters ?? []), ...entries.map(e => e.chapter)])];
  const [filter, setFilter] = useState(null);
  const [chapter, setChapter] = useState(resource?.chapters?.[0] || 'General');
  const [kind, setKind] = useState('Highlight');
  const [body, setBody] = useState('');
  const [vault, setVault] = useState(true);
  const [editing, setEditing] = useState(null);
  const action = useAction();
  const scroll = useRef(null);
  const busy = pending || action.busy;
  const edit = entry => {
    setEditing(entry?.id);
    setChapter(entry?.chapter || filter || resource?.chapters?.[0] || 'General');
    setBody(entry?.body || '');
    setKind(entry?.kind || 'Highlight');
    setVault(entry?.vault ?? true);
    action.setError('');
    scroll.current?.scrollTo({ y: 0 });
  };
  const save = () => action.run(async () => {
    if (!body.trim()) throw new Error('Enter a highlight or note.');
    const previous = entries.find(e => e.id === editing);
    await act({ type: 'library-entry', id: editing || undefined, resourceId: resource.id, kind, chapter, body,
      tags: previous?.tags ?? [], vault, revision: previous?.revision ?? false });
    setFilter(null);
    edit(null);
  });
  return <DesignPage title="Resource notes" navigation={navigation} scrollRef={scroll} contentStyle={s.page}>
    {!resource ? <Copy>Resource no longer available.</Copy> : <>
      <ResourceCard resource={resource} navigation={navigation} entries={entries} detail />
      <Surface>
        <Copy heading kind="title">{editing ? 'Edit entry' : 'Quick capture'}</Copy>
        <Select label="Chapter" value={chapter} items={chapters} onChange={setChapter} />
        <Select label="Type" inline value={kind} items={['Highlight', 'Note']} onChange={setKind} />
        <Field label="Note text" multiline maxLength={6000} value={body} onChangeText={setBody} />
        <View style={s.wrap}>
          <Action compact accessibilityRole="checkbox" accessibilityState={{ checked: vault }} icon={vault ? 'check' : undefined}
            onPress={() => setVault(!vault)}>Sync to Vault</Action>
          <Action compact primary disabled={busy} onPress={save}>Save note</Action>
          {editing && <Action compact onPress={() => edit(null)}>Cancel</Action>}
        </View>
        {!!action.error && <Notice error>{action.error}</Notice>}
      </Surface>
      <Select label="Filter by chapter" items={[null, ...chapters]} value={filter} onChange={setFilter}
        format={key => (key ?? 'All') + ' (' + entries.filter(e => !key || e.chapter === key).length + ')'} />
      <Copy kind="label" tone="secondary">{entries.length} total · {entries.filter(e => e.vault).length} in Vault</Copy>
      {!entries.length && <Copy>Your notes and highlights will appear here.</Copy>}
      {entries.filter(entry => !filter || entry.chapter === filter).map(entry => <Surface key={entry.id}>
        <Copy kind="mono" tone="accent">{entry.chapter} · {entry.kind}</Copy>
        <Tap style={{ alignItems: 'stretch' }} onPress={() => edit(entry)} onLongPress={() => edit(entry)}>
          <Copy>{entry.body}</Copy>
        </Tap>
        <Copy kind="small" tone="secondary">{new Date(entry.updatedAt).toLocaleDateString()} {entry.tags.map(tag => '#' + tag).join(' ')}</Copy>
        <View style={s.wrap}>
          <Action compact onPress={() => edit(entry)}>Edit</Action>
          <Action compact disabled={busy || entry.vault} onPress={() => action.run(() => act({ ...entry, type: 'library-entry', vault: true }))}>
            {entry.vault ? 'In Vault' : 'Sync to Vault'}
          </Action>
          <Action compact disabled={busy || entry.revision} onPress={() => action.run(() => act({ ...entry, type: 'library-entry', revision: true }))}>
            {entry.revision ? 'In Revision' : 'Smart Revision'}
          </Action>
        </View>
      </Surface>)}
    </>}
  </DesignPage>;
}
