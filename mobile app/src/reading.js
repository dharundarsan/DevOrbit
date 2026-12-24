import React, { useRef, useState } from 'react';
import { FlatList, Share, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { apiConfigured, openLink, query } from './api';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Actions, Body, Button, Card, Empty, Hero, IconButton, Label, Muted, Notice, OrbitArt, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Title, useAction } from './ui';

const availableSources = ['All sources', 'Hacker News', 'DEV Community', 'Heap Heap Hurray'];
const modes = [['for-you', 'For you'], ['latest', 'Latest'], ['trending', 'Trending']];
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

function textPreview(html) {
  return String(html ?? '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>|<br\s*\/?>/gi, '\n\n').replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, code) => {
      if (!code.startsWith('#')) return entities[code.toLowerCase()] ?? original;
      const hex = code[1]?.toLowerCase() === 'x';
      const value = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      return value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : original;
    }).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function useReaderFilters(route, defaultMode) {
  const { state } = useWorkspace();
  const focused = useIsFocused();
  const [mode, setMode] = useState(route.params?.mode ?? defaultMode);
  const [source, setSource] = useState(route.params?.source ?? 'All sources');
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState(route.params?.q ?? '');
  const [cursors, setCursors] = useState(['']);
  const result = useRemote(query('/articles', { mode, source: source === 'All sources' ? '' : source, q: submitted, cursor: cursors.at(-1) }), { enabled: focused, interval: defaultMode === 'latest' && cursors.length === 1 ? 15 * 60000 : 0 });
  const articles = (result.data?.items ?? []).filter(article => !state.articles[article.id]?.hidden);
  return { mode, setMode: value => { setMode(value); setCursors(['']); }, source, setSource: value => { setSource(value); setCursors(['']); }, search, setSearch,
    submit: () => { setSubmitted(search.trim()); setCursors(['']); }, submitted, articles, result,
    next: () => { if (result.data?.cursor) setCursors([...cursors, result.data.cursor]); }, back: () => setCursors(cursors.slice(0, -1)), previous: cursors.length > 1 };
}

export function FeedScreen({ navigation, route }) {
  const f = useReaderFilters(route, 'latest');
  return <Page navigation={navigation} title="Tech Feed" trailing={<IconButton name="watch" label="Open Tech Reels" onPress={() => navigation.navigate('Reels', { mode: f.mode, source: f.source, q: f.submitted })} />}
    refresh={f.result.refresh} refreshing={f.result.loading}>
    <Title subtitle="Engineering stories from curated sources.">Tech Feed</Title>
    <Segments items={modes} value={f.mode} onChange={f.setMode} label="Reading views" />
    <SearchField placeholder="Search stories or topics" value={f.search} onChangeText={f.setSearch} onSubmitEditing={f.submit} />
    <Actions><Button variant="secondary" icon="search" onPress={f.submit}>Search</Button><Button variant="quiet" icon="watch" onPress={() => navigation.navigate('Reels', { mode: f.mode, source: f.source, q: f.submitted })}>Open Reels</Button></Actions>
    <Select label="Source" value={f.source} items={availableSources} onChange={f.setSource} />
    <Actions><Button variant="secondary" icon="save" onPress={() => navigation.navigate('ReadingShelf')}>Reading shelf</Button>
      <Button variant="quiet" icon="plan" onPress={() => navigation.navigate('Events')}>Community events</Button></Actions>
    <Remote result={f.result}>{data => <>
      {!!data.sources?.length && <Actions>{data.sources.map(source => <Pill key={source.name}>{`${source.name} · ${source.status}`}</Pill>)}</Actions>}
      {data.sources?.filter(item => item.updatedAt && (f.source === 'All sources' || item.name === f.source)).map(item =>
        <Muted key={item.name}>{item.name} · Last synced {new Date(item.updatedAt).toLocaleString()}</Muted>)}
      {f.articles.length ? f.articles.map((article, i) => i === 0 ? <Hero key={article.id} label={[article.source, article.timestamp && new Date(article.timestamp).toLocaleDateString()].filter(Boolean).join(' · ')} title={article.title} icon="feed" description={article.description?.slice(0, 136)}>
        <Button icon="arrow" onPress={() => navigation.navigate('Article', { article })}>Read story</Button></Hero>
        : <Row key={article.id} icon="feed" title={article.title} description={[article.source, article.timestamp && new Date(article.timestamp).toLocaleDateString(), article.minutes && `${article.minutes} min`].filter(Boolean).join(' · ')}
          onPress={() => navigation.navigate('Article', { article })} />) : <Empty icon="feed" title="Nothing to show here" description="Change the filters or save a story to revisit it." />}
      <Actions>{f.previous && <Button variant="quiet" onPress={f.back}>Previous articles</Button>}{data.cursor && <Button variant="secondary" onPress={f.next}>More articles</Button>}</Actions>
    </>}</Remote>
  </Page>;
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

const articleOptions = article => ({ articleTitle: article.title, articleURL: article.url,
  story: { id: article.id, title: article.title, source: article.source, description: article.description, url: article.url, author: article.author, minutes: article.minutes, topics: article.topics } });

function StoryControls({ article, action, onHide }) {
  const { state, user, act, api } = useWorkspace();
  const record = state.articles[article.id] ?? {};
  const update = value => action.run(async () => {
    await act({ type: 'article', id: article.id, value, enabled: !record[value] }, articleOptions(article));
    if (value === 'hidden' && !record.hidden) onHide?.();
  });
  const source = () => action.run(async () => {
    const url = user ? (await api(`/articles/${encodeURIComponent(article.id)}/open?format=json`)).url : article.url;
    await openLink(url);
  });
  return <Actions>
    <Button variant="secondary" icon="save" onPress={() => update('saved')}>{record.saved ? 'Saved' : 'Save'}</Button>
    <Button variant="secondary" icon="heart" onPress={() => update('liked')}>{record.liked ? 'Liked' : 'Like'}</Button>
    <Button variant="secondary" icon="check" onPress={() => update('read')}>{record.read ? 'Marked read' : 'Mark read'}</Button>
    <Button variant="quiet" icon="share" onPress={() => action.run(() => Share.share({ title: article.title, message: `${article.title}\n${article.url}`, url: article.url }))}>Share</Button>
    <Button variant="quiet" icon="hide" onPress={() => update('hidden')}>{record.hidden ? 'Restore' : 'Hide'}</Button>
    <Button variant="quiet" icon="external" onPress={source}>Original source</Button>
  </Actions>;
}

export function ArticleScreen({ navigation, route }) {
  const { color } = useTheme();
  const { article } = route.params;
  const focused = useIsFocused();
  const preview = useRemote(`/articles/${encodeURIComponent(article.id)}/preview`, { enabled: focused });
  const action = useAction();
  return <Page navigation={navigation} title="Reader">
    <View style={[readingStyles.art, { backgroundColor: color.art, borderColor: color.heroBorder }]}><OrbitArt icon="feed" size={150} /></View>
    <Title compact label={article.source} subtitle={[article.author, article.minutes && `${article.minutes} min read`].filter(Boolean).join(' · ')}>{article.title}</Title>
    {!!article.topics?.length && <Actions>{article.topics.slice(0, 8).map(topic => <Pill key={topic}>{topic}</Pill>)}</Actions>}
    <Card><Body selectable>{textPreview(preview.data?.html) || article.description || 'Open the original source to read the full story.'}</Body></Card>
    {preview.error && <Muted>Live preview is unavailable. The original source is still available.</Muted>}
    <StoryControls article={article} action={action} onHide={() => navigation.goBack()} />
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function ReelsScreen({ navigation, route }) {
  const { color } = useTheme();
  const f = useReaderFilters(route, 'trending');
  const { state, act } = useWorkspace();
  const [height, setHeight] = useState(0);
  const [position, setPosition] = useState(0);
  const pager = useRef(null);
  const action = useAction();
  const current = Math.min(position, Math.max(0, f.articles.length - 1));
  const artHeight = Math.min(140, Math.max(64, height * 0.24));
  const next = offset => {
    const index = Math.max(0, Math.min(current + offset, f.articles.length - 1));
    pager.current?.scrollToOffset({ offset: index * height, animated: true });
    setPosition(index);
  };
  return <Page navigation={navigation} title="Tech Reels" scroll={false}
    trailing={<IconButton name="filter" label="Browse feed filters" onPress={() => navigation.navigate('Feed')} />}
    dock={f.articles.length ? <Actions>
      <Button variant="secondary" disabled={current === 0} onPress={() => next(-1)}>Previous</Button>
      <Button disabled={current >= f.articles.length - 1 && !f.result.data?.cursor} icon="down" onPress={() => {
        if (current < f.articles.length - 1) next(1);
        else { f.next(); setPosition(0); pager.current?.scrollToOffset({ offset: 0, animated: false }); }
      }}>Next story</Button>
    </Actions> : undefined}>
    <View style={{ flex: 1, paddingHorizontal: 17, gap: 8 }}>
      <Remote result={f.result}>{() => !f.articles.length ? <Empty icon="watch" title="No stories in this view" description="Open the feed and adjust your filters." /> : null}</Remote>
      {action.error && <Notice error>{action.error}</Notice>}
      {!!f.articles.length && <View style={{ flex: 1 }} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
        {height > 0 && <FlatList ref={pager} data={f.articles} keyExtractor={item => item.id} pagingEnabled decelerationRate="fast"
          showsVerticalScrollIndicator={false} getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onMomentumScrollEnd={event => setPosition(Math.round(event.nativeEvent.contentOffset.y / height))}
          renderItem={({ item: article, index }) => <View style={[readingStyles.reel, { height }]}>
            <Label>{`${article.source} · ${index + 1} of ${f.articles.length}`}</Label>
            <View style={[readingStyles.reelArt, { height: artHeight, backgroundColor: color.reel, borderColor: color.edge }]}><OrbitArt size={artHeight * 1.22} icon="feed" /></View>
            <Title compact numberOfLines={3}>{article.title}</Title>
            {article.description && <Muted numberOfLines={height < 465 ? 2 : 4}>{article.description}</Muted>}
            <Progress value={(index + 1) * 100 / f.articles.length} label="Story position" />
            <Actions><Button icon="arrow" onPress={() => navigation.navigate('Article', { article })}>Read story</Button>
              <IconButton name="save" label={state.articles[article.id]?.saved ? 'Remove bookmark' : 'Bookmark story'} selected={Boolean(state.articles[article.id]?.saved)}
                onPress={() => action.run(() => act({ type: 'article', id: article.id, value: 'saved', enabled: !state.articles[article.id]?.saved }, articleOptions(article)))} />
              <IconButton name="share" label="Share story" onPress={() => action.run(() => Share.share({ title: article.title, message: `${article.title}\n${article.url}` }))} /></Actions>
          </View>} />}
      </View>}
    </View>
  </Page>;
}

const readingStyles = StyleSheet.create({
  art: { height: 136, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  reel: { gap: 11, paddingHorizontal: 10, paddingTop: 11, justifyContent: 'center' },
  reelArt: { borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1 },
});
