import { Credit } from './StoryContext';
import { destination } from './workspace-links';
import ReadingReels from './ReadingReels';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Action, Badge, Copy, Surface, layout as s } from './native-design';
import ArticleReader, { positionKey } from './ArticleReader';
import FeedView from './FeedView';
import { articleOptions, selectFeedArticles, displayFeed } from '../../shared/feed.js';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { apiConfigured, openLink, query } from './api';
import { useRemote, useWorkspace } from './state';
import { Button, DesignPage, Empty, Notice, Page, Progress, Remote, Row, SearchField, Segments, Title, useAction } from './ui';

const availableSources = ['All sources', 'Hacker News', 'DEV Community', 'Heap Heap Hurray'];

function useReaderFilters(route, defaultMode) {
  const { state, user } = useWorkspace();
  const focused = useIsFocused();
  const [mode, setMode] = useState(route.params?.mode ?? defaultMode);
  const [source, setSource] = useState(route.params?.source ?? 'All sources');
  const [search, setSearch] = useState(route.params?.q ?? '');
  const [submitted, setSubmitted] = useState(route.params?.q ?? '');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(0);
  const [cursors, setCursors] = useState(['']);
  const personal = mode === 'saved' || mode === 'read';
  const reset = () => { setPage(0); setCursors(['']); };
  const result = useRemote(query('/articles', { ...filters, coverage: 'grouped',
    pagination: !user && mode === 'for-you' ? 'pool' : 'stable', mode: personal && !user ? 'latest' : mode, source: source === 'All sources' ? '' : source, q: submitted, cursor: cursors.at(-1), order: mode === 'read' ? 'activity' : '' }), { enabled: focused, interval: defaultMode === 'latest' && !personal && cursors.length === 1 ? 15 * 60000 : 0 });
  const articles = selectFeedArticles(state, result.data?.items ?? [], { mode, source, query: submitted, guest: !user, filters });
  const feedResult = !user && personal && !result.data ? { ...result, data: { items: [], sources: [], cursor: null } } : result;
  return { mode, filters, page, setPage, reset,
    setFilter: (key, value) => { setFilters({ ...filters, [key]: value }); reset(); },
    clear: () => { setFilters({}); setSearch(''); setSubmitted(''); setSource('All sources'); reset(); },
    setMode: value => { setMode(value); setFilters({}); setSource('All sources'); setSearch(''); setSubmitted(''); reset(); }, source, setSource: value => { setSource(value); reset(); }, search, setSearch,
    submit: () => { setSubmitted(search.trim()); reset(); }, submitted, articles, result: feedResult,
    next: () => { if (result.data?.cursor) setCursors([...cursors, result.data.cursor]); }, back: () => setCursors(cursors.slice(0, -1)), previous: cursors.length > 1 };
}

export function FeedScreen({ navigation, route }) {
  const f = useReaderFilters(route, 'latest');
  return <FeedView navigation={navigation} filters={f} sources={f.result.data?.sources?.length ? ['All sources', ...f.result.data.sources.map(s => s.name)] : availableSources} options={articleOptions}/>;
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
  const [search, setSearch] = useState('');
  const [positions, setPositions] = useState({});
  const ids = stories.map(article => article.id).join(',');
  useEffect(() => {
    let active = true;
    if (isFocused && ids) {
      const keys = ids.split(',').map(id => positionKey(user?.id, id));
      AsyncStorage.multiGet(keys).then(rows => {
        if (active) setPositions(Object.fromEntries(rows));
      }).catch(() => { if (active) setPositions({}); });
    }
    return () => { active = false; };
  }, [ids, user?.id, isFocused]);
  const filtered = stories.filter(article => [article.title, article.source, article.author, ...(article.topics || [])]
    .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <DesignPage navigation={navigation} title="Reading shelf" contentStyle={s.page}
    refresh={user ? result.refresh : undefined} refreshing={result.loading}>
    <Segments items={[['saved', 'Saved'], ['read', 'Read']]} value={view}
      onChange={value => { setView(value); setPages(['']); setSearch(''); }} label="Reading shelf views" />
    <SearchField placeholder="Search this page" value={search} onChangeText={setSearch} />
    {result.loading || result.error ? <Remote result={result}>{() => null}</Remote> : null}
    {filtered.map(article => {
      const read = state.articles[article.id]?.read;
      const percent = read ? 100 : Math.min(99, Math.round(100 * (Number(positions[positionKey(user?.id, article.id)]) || 0)));
      return <Surface key={article.id}>
        <View style={s.wrap}>
          <Badge>{read ? 'Completed' : percent ? percent + '% read' : 'Unread'}</Badge>
          <Copy kind="small" tone="secondary">{[article.source, article.minutes && article.minutes + ' min'].filter(Boolean).join(' · ')}</Copy>
        </View>
        <Copy kind="title">{article.title}</Copy>
        <Credit article={article} />
        {!!readAt(article.id) && <Copy kind="small">Read {new Date(readAt(article.id)).toLocaleDateString()}</Copy>}
        {percent > 0 && <Progress value={percent} />}
        <Action primary={!read} onPress={() => navigation.navigate('Article', { article })}>
          {read ? 'Re-read' : percent ? 'Resume' : 'Read article'}
        </Action>
      </Surface>;
    })}
    {!filtered.length && !result.loading && !result.error && <>
      <Empty icon="save" title={search ? 'No matching stories' : view === 'read' ? 'No stories marked as read' : 'No saved stories'}
        description={search ? 'Try another title or source.' : 'Open a story in Tech Feed or Reels to add it here.'} />
      <Action primary onPress={() => navigation.navigate('Feed')}>Explore Tech Feed</Action>
      <Action onPress={() => destination(navigation, 'Reels')}>Browse Reading Reels</Action>
    </>}
    {pages.length > 1 && <Action onPress={() => setPages(pages.slice(0, -1))}>Previous stories</Action>}
    {result.data?.cursor && <Action onPress={() => setPages([...pages, result.data.cursor])}>More stories</Action>}
  </DesignPage>;
}

export function ArticleScreen(props) {
  return <ArticleReader {...props}/>;
}

export function ReelsScreen({ navigation, route }) {
  // A feed handoff starts its own queue. Returning to an unchanged tab keeps the current reel.
  const { mode, source, q } = route.params ?? {};
  return <ReelsQueue key={JSON.stringify([mode, source, q])} navigation={navigation} route={route} />;
}

function ReelsQueue({ navigation, route }) {
  const filters = useReaderFilters(route, 'trending');
  const { state } = useWorkspace();
  const { rows, more } = displayFeed(filters.articles, state, filters.mode, filters.result.data, state.preferences.feed ?? {}, filters.page);
  return <ReadingReels navigation={navigation} filters={{ ...filters,
    articles: rows.map(row => row.article), hasMore: more,
    next: more ? () => filters.setPage(filters.page + 1) : filters.next
  }} />;
}
