import ReadingReels from './ReadingReels';
import ArticleReader from './ArticleReader';
import FeedView from './FeedView';
import { articleOptions, selectFeedArticles } from '../../shared/feed.js';
import React, { useRef, useState } from 'react';
import { FlatList, Share, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { apiConfigured, openLink, query } from './api';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Actions, Body, Button, Card, Empty, Hero, IconButton, Label, Muted, Notice, OrbitArt, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Title, useAction } from './ui';

const availableSources = ['All sources', 'Hacker News', 'DEV Community', 'Heap Heap Hurray'];
const modes = [['for-you', 'For you'], ['latest', 'Latest'], ['trending', 'Trending']];

function useReaderFilters(route, defaultMode) {
  const { state, user } = useWorkspace();
  const focused = useIsFocused();
  const [mode, setMode] = useState(route.params?.mode ?? defaultMode);
  const [source, setSource] = useState(route.params?.source ?? 'All sources');
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState(route.params?.q ?? '');
  const [cursors, setCursors] = useState(['']);
  const personal = mode === 'saved' || mode === 'read';
  const result = useRemote(query('/articles', { mode: personal && !user ? 'latest' : mode, source: source === 'All sources' ? '' : source, q: submitted, cursor: cursors.at(-1), order: mode === 'read' ? 'activity' : '' }), { enabled: focused, interval: defaultMode === 'latest' && !personal && cursors.length === 1 ? 15 * 60000 : 0 });
  const articles = selectFeedArticles(state, result.data?.items ?? [], { mode, source, query: submitted, guest: !user });
  const feedResult = !user && personal && !result.data ? { ...result, data: { items: [], sources: [], cursor: null } } : result;
  return { mode, setMode: value => { setMode(value); setSource('All sources'); setSearch(''); setSubmitted(''); setCursors(['']); }, source, setSource: value => { setSource(value); setCursors(['']); }, search, setSearch,
    submit: () => { setSubmitted(search.trim()); setCursors(['']); }, submitted, articles, result: feedResult,
    next: () => { if (result.data?.cursor) setCursors([...cursors, result.data.cursor]); }, back: () => setCursors(cursors.slice(0, -1)), previous: cursors.length > 1 };
}

export function FeedScreen({ navigation, route }) {
  const f = useReaderFilters(route, 'latest');
  return <FeedView navigation={navigation} filters={f} sources={availableSources} options={articleOptions} openLink={openLink}/>;
}

export function EventsScreen({ navigation }) {
  const result = useRemote(query('/articles', { source: 'Heap Heap Hurray' }));
  const action = useAction();
  return <Page navigation={navigation} title="Events" refresh={result.refresh} refreshing={result.loading}>
    <Title subtitle="Community events from Heap Heap Hurray.">Upcoming events</Title>
    <Remote result={result}>{({ events }) => <>
      {events?.status === 'cached' && <Notice icon="history">Showing the last available event list.</Notice>}
      {events?.items.length ? events.items.map(event => <Row key={`${event.url}-${event.start}`} icon="plan" title={event.title}
        description={[new Date(event.start).toLocaleDateString(), event.location].filter(Boolean).join(' · ')} onPress={() => action.run(() => openLink(event.url))} />)
        : <Empty icon="plan" title="No upcoming events listed" />}
    </>}</Remote>
    <Button icon="external" variant="secondary" onPress={() => action.run(() => openLink('https://events.heapheaphurray.com/'))}>Full events hub</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function ReadingShelfScreen({ navigation }) {
  const { user, state } = useWorkspace();
  const isFocused = useIsFocused();
  const [view, setView] = useState('saved');
  const [pages, setPages] = useState(['']);
  const entries = Object.entries(state.articles).filter(([, item]) => item[view]);
  const missingStory = !user && entries.some(([, item]) => !item.story);
  const result = useRemote(user || (apiConfigured && missingStory) ? query('/articles', { mode: user ? view : 'latest', order: user && view === 'read' ? 'activity' : '', cursor: pages.at(-1) }) : null, { enabled: isFocused });
  const latest = new Map((result.data?.items ?? []).map(article => [article.id, article]));
  const readAt = id => state.events[`read:${id}`]?.at ?? '';
  const local = entries.map(([id, item]) => item.story ?? latest.get(id)).filter(Boolean);
  const stories = user ? [...latest.values()] : local;
  if (view === 'read') stories.sort((a, b) => readAt(b.id).localeCompare(readAt(a.id)));
  return <Page navigation={navigation} title="Reading" refresh={user ? result.refresh : undefined} refreshing={result.loading}>
    <Title subtitle={view === 'read' ? 'Stories you’ve marked as read.' : 'Return to a story without searching for it again.'}>Reading shelf</Title>
    <Segments items={[["saved", "Saved"], ["read", "Read"]]} value={view} onChange={value => { setView(value); setPages(['']); }} label="Reading shelf views" />
    {result.loading || result.error ? <Remote result={result}>{() => null}</Remote> : null}
    {stories.map(article => <Row key={article.id} icon={view === 'read' ? 'done' : 'save'} title={article.title}
      description={[view === 'read' && readAt(article.id) ? `Read ${new Date(readAt(article.id)).toLocaleDateString()}` : null, article.source, article.minutes ? `${article.minutes} min` : null].filter(Boolean).join(' · ')}
      onPress={() => navigation.navigate('Article', { article })} />)}
    {!stories.length && !result.loading && !result.error && <Empty icon="save" title={view === 'read' ? 'No stories marked as read' : 'No saved stories'} description="Open a story in Tech Feed or Reels to add it here." />}
    {(pages.length > 1 || result.data?.cursor) && <Actions>
      {pages.length > 1 && <Button variant="quiet" onPress={() => setPages(pages.slice(0, -1))}>Previous stories</Button>}
      {result.data?.cursor && <Button variant="secondary" onPress={() => setPages([...pages, result.data.cursor])}>More stories</Button>}
    </Actions>}
  </Page>;
}

export function ArticleScreen(props) {
  return <ArticleReader {...props}/>;
}

export function ReelsScreen({ navigation, route }) {
  const filters = useReaderFilters(route, 'trending');
  return <ReadingReels navigation={navigation} filters={filters}/>;
}
