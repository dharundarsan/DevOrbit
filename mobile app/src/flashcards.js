import { useEditorExit } from './SystemStates';
import React, { useState } from 'react';
import { View } from 'react-native';
import { addDays, localDay } from '../../shared/model.js';
import { flashcardOverview, revisionOverview } from '../../shared/revision.js';
import { useWorkspace } from './state';
import { Confirm, DesignPage, Field, Notice, Row, SearchField, Section, Select, useAction } from './ui';
import { Action, Badge, Copy, Surface, layout as s, useWorkspaceClock } from './native-design';

export function FlashcardLibraryScreen({ navigation }) {
  const { state } = useWorkspace();
  const today = localDay(useWorkspaceClock(), state.preferences.timezone);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState(null);
  const [limit, setLimit] = useState(30);
  const { cards } = flashcardOverview(state.cards, today);
  const topics = [...new Set(cards.map(item => item.topic || 'General'))].sort();
  const term = search.trim().toLowerCase();
  const filtered = cards.filter(card => (!topic || (card.topic || 'General') === topic) &&
    [card.front, card.back, card.topic].join(' ').toLowerCase().includes(term)).sort((a, b) => a.due.localeCompare(b.due));
  const matchingTopics = new Set(filtered.map(card => card.topic || 'General')).size;
  const due = filtered.filter(card => card.due <= today);
  return <DesignPage navigation={navigation} title="Flashcards" contentStyle={s.page}
    dock={<Action primary icon="plus" onPress={() => navigation.navigate('Flashcard', { topic })}>New flashcard</Action>}>
    <Surface>
      <Copy heading kind="headline">{due.length} due today</Copy>
      <Copy tone="secondary">{filtered.length} {filtered.length === 1 ? 'card' : 'cards'} · {matchingTopics} {matchingTopics === 1 ? 'topic' : 'topics'}</Copy>
      {!!due.length && <Action primary onPress={() => navigation.navigate('ReviewSession', { ids: due.map(card => card.id) })}>Review due cards</Action>}
    </Surface>
    <SearchField placeholder="Find a flashcard" value={search} onChangeText={value => { setSearch(value); setLimit(30); }} />
    {topics.length > 0 && <Select label="Topic" value={topic} items={[null, ...topics]} format={key => key ?? 'All topics'}
      onChange={value => { setTopic(value); setLimit(30); }} />}
    {!filtered.length && <Copy>{term || topic ? 'No matching flashcards' : 'No flashcards yet'}</Copy>}
    {filtered.slice(0, limit).map(card => <Row key={card.id} icon="review" title={card.front}
      description={(card.topic || 'General') + ' · ' + (card.due <= today ? 'Due now' : 'Due ' + card.due)}
      onPress={() => navigation.navigate('Flashcard', { id: card.id })} />)}
    {filtered.length > limit && <Action onPress={() => setLimit(limit + 30)}>Show more</Action>}
  </DesignPage>;
}

export function FlashcardScreen({ navigation, route }) {
  const { state, act, setFeedback } = useWorkspace();
  const card = state.cards.find(item => item.id === route.params?.id);
  const note = state.notes.find(item => item.id === (card?.noteId ?? route.params?.noteId));
  const fromVault = note && !card;
  const [form, setForm] = useState({ front: card?.front ?? note?.title ?? '', back: card?.back ?? note?.body?.slice(0, 6000) ?? '',
    topic: card?.topic ?? note?.tag ?? route.params?.topic ?? '' });
  const action = useAction();
  const editor = useEditorExit(navigation, form, 'this flashcard', action.busy);
  const field = (key, label, maxLength, multiline = false) => <Field label={label} value={form[key]} maxLength={maxLength}
    multiline={multiline} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} />;
  const save = () => action.run(async () => {
    if (!form.front.trim() || !form.back.trim()) throw new Error('Enter both a question and an answer.');
    await act({ type: 'card', id: card?.id, item: { ...form, noteId: note?.id || card?.noteId } });
    setFeedback?.({ message: 'Flashcard saved' });
    editor.finish();
  });
  return <DesignPage navigation={navigation} title={card ? 'Edit flashcard' : fromVault ? 'Send to Smart Revision' : 'Create flashcard'} contentStyle={s.page}
    dock={<Action primary icon="check" disabled={action.busy} onPress={save}>{card ? 'Save changes' : fromVault ? 'Create & queue flashcard' : 'Save flashcard'}</Action>}>
    {editor.prompt}
    {fromVault && <Surface featured>
      <Copy kind="mono" tone="accent">SOURCE · KNOWLEDGE VAULT</Copy>
      <Copy kind="title">{note.title}</Copy>
      <Copy tone="secondary">Linked to Vault · New cards are due today</Copy>
    </Surface>}
    {card && <View style={s.wrap}><Badge>Next due {card.due}</Badge><Copy kind="label">{card.history.length} reviews</Copy></View>}
    <Surface>
      {field('topic','Topic',80)}
      {field('front','Question',300,true)}
      {field('back','Answer',6000,true)}
      {note && card && <Copy kind="label" tone="accent">Source · {note.title}</Copy>}
      {action.error && <Notice error>{action.error}</Notice>}
    </Surface>
    {card && <Confirm title="Delete flashcard" message="This removes the card and its review history." onConfirm={async () => {
      await act({ type: 'card-delete', id: card.id }); editor.finish();
    }} />}
  </DesignPage>;
}

export function ReviewHistoryScreen({ navigation }) {
  const { state } = useWorkspace();
  const zone = state.preferences.timezone;
  const today = localDay(useWorkspaceClock(), zone);
  const [limit, setLimit] = useState(30);
  const history = [
    ...state.cards.flatMap(card => card.history.map(row => ({ ...row, cardId: card.id, title: card.front }))),
    ...revisionOverview(state, today).history,
  ].sort((a, b) => b.at.localeCompare(a.at));
  const recent = history.filter(item => localDay(new Date(item.at), zone) >= addDays(today, -29));
  const confident = recent.filter(item => ['Good', 'Easy'].includes(item.rating)).length;
  const groups = new Map();
  for (const item of history.slice(0, limit)) {
    const day = localDay(new Date(item.at), zone);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(item);
  }
  return <DesignPage navigation={navigation} title="Review history" contentStyle={s.page}>
    <Surface>
      <Copy kind="mono" tone="accent">LAST 30 DAYS</Copy>
      <Copy kind="display">{recent.length ? Math.round(100 * confident / recent.length) + '%' : '—'} Good or Easy</Copy>
      <Copy tone="secondary">{recent.length} {recent.length === 1 ? 'review' : 'reviews'} · {confident} confident {confident === 1 ? 'rating' : 'ratings'}</Copy>
    </Surface>
    {!history.length && <Copy>No reviews recorded</Copy>}
    {[...groups].map(([day, items]) => <Section key={day} title={day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : day}>
      {items.map(item => <Row key={item.id} icon={item.cardId ? 'review' : 'code'} title={item.title}
        description={item.rating + ' · Next due ' + item.due}
        onPress={() => navigation.navigate(item.cardId ? 'Flashcard' : 'Problem', { id: item.cardId ?? item.problemId })} />)}
    </Section>)}
    {history.length > limit && <Action onPress={() => setLimit(limit + 30)}>More reviews</Action>}
  </DesignPage>;
}
