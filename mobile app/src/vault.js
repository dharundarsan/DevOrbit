import { useEditorExit } from './SystemStates';
import React, { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { localDecision } from '../../shared/intelligence.js';
import { safeURL } from '../../shared/model.js';
import { openLink } from './api';
import { exportJSON, pickMarkdown } from './files';
import { useWorkspace } from './state';
import { Confirm, DesignPage, Field, IconButton, Notice, Row, SearchField, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s } from './native-design';

const tags = note => (note.tag || '').split(',').map(tag => tag.trim().replace(/^#/, '')).filter(Boolean);

export function VaultScreen({ navigation, route }) {
  const { width } = useWindowDimensions();
  const { state } = useWorkspace();
  const [area, setArea] = useState(route?.params?.area);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const action = useAction();
  const topics = [...new Set(state.notes.flatMap(tags))];
  const selected = topics.includes(topic) ? topic : '';
  const notes = state.notes.filter(note => (!area || localDecision('topics', [note.tag, note.title, note.body].join(' ')).choice === area) && (!selected || tags(note).includes(selected)) &&
    [note.title, note.tag, note.body, note.example, note.why, note.url].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const open = params => {
    setQuery('');
    setTopic('');
    navigation.navigate('Note', params);
  };
  const create = <Action compact primary icon="plus" accessibilityLabel="New note" onPress={() => open({})}>{state.notes.length ? 'Note' : 'Create first note'}</Action>;
  const importNote = <Action compact disabled={action.busy} onPress={() => action.run(async () => {
    const draft = await pickMarkdown();
    if (draft) open({ draft });
  })}>Import Markdown</Action>;
  return <DesignPage navigation={navigation} title="Knowledge Vault" contentStyle={s.page} trailing={!state.notes.length ? null : width < 360
    ? <IconButton name="plus" label="New note" onPress={() => open({})} /> : create}>
    {action.error && <Notice error>{action.error}</Notice>}
    {!state.notes.length ? <>
      <Surface featured>
        <Copy heading kind="headline">Your Knowledge Vault is empty</Copy>
        <Copy tone="secondary">Capture technical insights from reading and practice, then turn them into Daily Revision cards.</Copy>
        {create}{importNote}
      </Surface>
      <Copy kind="title">Ways to capture knowledge</Copy>
      <Row icon="learn" title="Tech Feed" description="Collect ideas while reading articles." onPress={() => navigation.navigate('Feed')} />
      <Row icon="learn" title="Learning Library" description="Sync highlights from your reading." onPress={() => navigation.navigate('Library')} />
      <Row icon="practice" title="Practice" description="Save invariants and edge cases." onPress={() => navigation.navigate('Practice', { screen: 'PracticeHome' })} />
    </> : <>
      <View style={s.stack}>
        <View style={s.wrap}>{importNote}
          <Action compact icon="download" onPress={() => action.run(() => exportJSON('devorbit-notes.json', state.notes))}>Export notes</Action>
        </View>
        {!!area && <Action compact icon="close" onPress={() => setArea(null)}>Clear {area} filter</Action>}
        <SearchField placeholder="Find a private note" value={query} onChangeText={setQuery} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
          {['', ...topics].map(tag => <Action compact key={tag} primary={selected === tag} accessibilityState={{ selected: selected === tag }}
            onPress={() => setTopic(tag)}>{tag ? '#' + tag : 'All (' + state.notes.length + ')'}</Action>)}
        </ScrollView>
      </View>
      {!notes.length && <Copy>No notes match</Copy>}
      {notes.map(note => <Surface key={note.id}>
        <View style={s.wrap}>{[...new Set(tags(note))].map(tag => <Badge key={tag}>#{tag}</Badge>)}
          <Copy kind="caption" tone="secondary">{new Date(note.updatedAt).toLocaleDateString()}</Copy>
        </View>
        <Tap accessibilityLabel={note.title} style={{ alignItems: 'stretch', gap: 8 }} onPress={() => navigation.navigate('Note', { id: note.id })}>
          <Copy kind="title">{note.title}</Copy><Copy numberOfLines={4} tone="secondary">{note.body}</Copy>
        </Tap>
        <View style={s.wrap}>
          <Action compact onPress={() => navigation.navigate('Note', { id: note.id })}>Edit note</Action>
          <Action compact primary onPress={() => navigation.navigate('Flashcard', { noteId: note.id })}>Send to Revision</Action>
        </View>
      </Surface>)}
    </>}
  </DesignPage>;
}

export function NoteScreen({ navigation, route }) {
  const { state, act, setFeedback } = useWorkspace();
  const note = state.notes.find(item => item.id === route.params?.id);
  const fields = { title: '', tag: '', body: '', example: '', why: '', url: '' };
  const [item, setItem] = useState(() => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, note?.[key] ?? route.params?.draft?.[key] ?? value])));
  const action = useAction();
  const editor = useEditorExit(navigation, item, item.title.trim() || 'this note', action.busy);
  useEffect(() => {
    if (!route.params?.details) return;
    setItem(previous => ({ ...previous, ...route.params.details }));
    navigation.setParams({ details: null });
  }, [navigation, route.params?.details]);
  const field = (key, label, args) => <Field key={key} label={label} value={item[key]} onChangeText={value => setItem(previous => ({ ...previous, [key]: value }))} {...args} />;
  return <DesignPage contentStyle={s.page} navigation={navigation} title="Note editor" dock={<Action primary icon="check" disabled={action.busy} onPress={() => action.run(async () => {
    if (!item.title.trim() || !item.body.trim()) throw new Error('Enter a title and explanation.');
    await act({ type: 'note', id: note?.id, item: { ...item, category: note?.category } }); setFeedback?.({ message: 'Note saved' });
    editor.finish();
  })}>Save note</Action>}>
    {editor.prompt}
    <Surface>
    <Copy kind="title">{note ? 'Edit private note' : 'New private note'}</Copy>
      {field('title', 'Title', { maxLength: 120 })}
      {field('body', 'Explanation', { multiline: true, maxLength: 10000 })}
      {field('tag', 'Topic', { maxLength: 70, placeholder: 'Separate tags with commas' })}
    </Surface>
    <Surface>
    <Row icon="code" title="Code, trade-offs, or source" description={item.example || item.why || item.url ? 'Edit additional details' : 'Add optional context'}
      onPress={() => navigation.navigate('NoteDetails', { example: item.example, why: item.why, url: item.url })} />
    {!!item.example && <Copy kind="mono" selectable>{item.example}</Copy>}
    {!!item.why && <Copy selectable>{item.why}</Copy>}
    {!!item.url && <Action icon="external" onPress={() => action.run(() => openLink(item.url))}>Open source</Action>}
    </Surface>
    {note && <>
      <Row icon="review" title="Make a flashcard" description="Start with this note’s title and explanation" onPress={() => navigation.navigate('Flashcard', { noteId: note.id })} />
      <Confirm title="Delete note" message="This removes the note and unlinks its flashcards." onConfirm={async () => { await act({ type: 'note-delete', id: note.id }); editor.finish(); }} />
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}

export function NoteDetailsScreen({ navigation, route }) {
  const [details, setDetails] = useState(route.params);
  const editor = useEditorExit(navigation, details, 'these note details', false);
  const action = useAction();
  const field = (name, label, props) => <Field label={label} value={details[name]} onChangeText={value => setDetails(current => ({ ...current, [name]: value }))} {...props} />;
  return <DesignPage contentStyle={s.page} navigation={navigation} title="Note details" dock={<Action primary icon="check" onPress={() => action.run(() => {
    const url = details.url.trim();
    if (url && !safeURL(url)) throw new Error('Enter a valid HTTP or HTTPS source link.');
    editor.finish(() => navigation.popTo('Note', { details: { ...details, url } }, { merge: true }));
  })}>Save details</Action>}>
    {editor.prompt}
    <Surface>
    {field('example', 'Code example', { multiline: true, maxLength: 10000 })}
    {field('why', 'Use cases and trade-offs', { multiline: true, maxLength: 3000 })}
    {field('url', 'Source URL', { keyboardType: 'url', maxLength: 1000 })}
    </Surface>
    {action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}
