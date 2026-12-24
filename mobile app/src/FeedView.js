import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExternalLink, Bookmark, BookmarkPlus, Brain, Film, Orbit, Search, Zap } from 'lucide-react-native';
import { feedModes, feedSummary, rankFeed, readMinutes, storyDate, studyCard, practiceNote } from '../../shared/feed.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWorkspace } from './state';
import { Actions, Body, Button, Empty, Field, Sheet, Notice, Remote, SearchField, Select, useAction } from './ui';

const ink = '#e7e0ed';
const muted = '#cbc3d7';
const lavender = '#d0bcff';
const secondaryInk = '#c3adf7';

function Control({ children, onPress, label, style, textStyle, tint = lavender, icon: Glyph, size = 16, selected, disabled }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label || children}
    accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, style, { opacity: pressed || disabled ? 0.65 : 1 }]}>
    {Glyph && <Glyph size={size} color={tint} />}
    {!!children && <Text style={[styles.label, textStyle, { color: tint }]}>{children}</Text>}
  </Pressable>;
}

function FeedStory({ article, mode, rank, match, navigation, options, action, openLink }) {
  const { state, act } = useWorkspace();
  const record = state.articles[article.id] || {};
  const history = mode === 'read';
  const saved = mode === 'saved';
  const trending = mode === 'trending';
  const card = studyCard(article);
  const [practicing, setPracticing] = useState(false);
  const [answer, setAnswer] = useState('');
  const added = state.cards.some(item => item.front === card.item.front);
  const badge = history ? 'Read' : match ? 'Matched: ' + match : article.source;
  const subtitle = history ? [article.source, storyDate(article)] : saved ? [article.author, storyDate(article), article.topics?.[0]]
    : [mode === 'for-you' || trending ? article.source : '', article.description || article.author];
  const mark = value => act({ type: 'article', id: article.id, value, enabled: !record[value] }, options(article));
  const read = () => navigation.navigate('Article', { article });
  return <View style={styles.card}>
    <View style={styles.line}>
      {trending ? <><Text style={[styles.badge, rank === 1 && styles.bright]}>#{rank}</Text>
        <Text style={[styles.small, styles.flex]}>{article.popularity ?? 0} {article.source === 'Hacker News' ? 'points' : 'reactions'}</Text></>
        : <Text numberOfLines={1} style={[styles.badge, match && styles.chosen, match && { color: secondaryInk }, article.source === 'Hacker News' && !match && { color: '#fbbf24' }, history && styles.read]}>{badge}</Text>}
      <Text style={styles.mono}>{!article.minutes && '~'}{readMinutes(article)} min</Text>
    </View>
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Article', { article })}>
      <Text style={styles.headline} textBreakStrategy="balanced">{article.title}</Text>
      <Text numberOfLines={saved || history ? 1 : 2} style={[styles.small, { marginTop: 4 }]}>{subtitle.filter(Boolean).join(' • ')}</Text>
    </Pressable>
    <View style={styles.footer}>
      {!history && <Control label={record.saved ? 'Remove bookmark' : 'Save article'} icon={record.saved ? Bookmark : BookmarkPlus}
        style={[styles.square, record.saved && styles.chosen]} tint={record.saved ? secondaryInk : muted} disabled={action.busy} onPress={() => action.run(() => mark('saved'))} />}
      <Control icon={history ? Brain : Zap} size={14} textStyle={styles.actionLabel} disabled={history && added || action.busy} onPress={() => {
        if (!history) return setPracticing(true);
        action.run(() => act(card));
      }}>
        {history && added ? 'Added' : history ? '+ Revision' : 'Practice'}
      </Control>
      <Pressable accessibilityRole="button" accessibilityLabel={(history ? 'Re-open article: ' : 'Read article: ') + article.title} onPress={read} disabled={action.busy}
        style={[styles.button, styles.open, saved && styles.bright, history && styles.reopen]}>
        <Text style={[styles.actionLabel, { color: saved ? '#3c0091' : history ? ink : secondaryInk }]}>{history ? 'Re-open' : 'Read'}</Text>
        <ExternalLink size={13} color={saved ? '#3c0091' : history ? ink : secondaryInk} />
      </Pressable>
    </View>
    {practicing && <Sheet title="Practice this idea" onClose={() => setPracticing(false)}>
      <Body style={{ fontFamily: 'SpaceGrotesk', fontSize: 18 }}>{article.title}</Body>
      <Body>Take two minutes to describe how you could apply this idea in a project. Include one trade-off.</Body>
      <Field label="Your approach" multiline value={answer} onChangeText={setAnswer} maxLength={10000} />
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Button busy={action.busy} disabled={!answer.trim()} onPress={() => action.run(async () => {
        await act(practiceNote(article, answer));
        setPracticing(false);
        setAnswer('');
      })}>Save to Vault</Button>
    </Sheet>}
  </View>;
}

function Timer({ onStop }) {
  const [end] = useState(() => Date.now() + 600000);
  const [left, setLeft] = useState(600);
  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [end]);
  return <View style={styles.summary}><Text style={styles.small}>{left ? 'Reading sprint ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Sprint complete'}</Text>
    <Control onPress={onStop}>End sprint</Control></View>;
}

export default function MobileFeed({ navigation, filters: f, sources, options, openLink }) {
  const { state, user } = useWorkspace();
  const action = useAction();
  const [filter, showFilter] = useState(false);
  const [tuning, setTuning] = useState(false);
  const preferenceKey = 'feed-topics:' + (user?.id || 'guest');
  const [preferences, setPreferences] = useState({ key: '', topics: [] });
  const weights = preferences.key === preferenceKey ? preferences.topics : [];
  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(preferenceKey).then(value => {
      const topics = JSON.parse(value || '[]');
      if (current) setPreferences({ key: preferenceKey, topics: Array.isArray(topics) ? topics.filter(topic => typeof topic === 'string') : [] });
    }).catch(() => { if (current) setPreferences({ key: preferenceKey, topics: [] }); });
    return () => { current = false; };
  }, [preferenceKey]);
  const changeWeight = topic => action.run(async () => {
    const topics = weights.includes(topic) ? weights.filter(name => name !== topic) : [...weights, topic];
    await AsyncStorage.setItem(preferenceKey, JSON.stringify(topics));
    setPreferences({ key: preferenceKey, topics });
  });
  const [sprint, setSprint] = useState(false);
  const list = useRef(null);
  const tabs = useRef(null);
  const summary = feedSummary(state, f.articles);
  const personalized = f.mode === 'for-you';
  const ordered = rankFeed(f.articles, personalized ? summary.interests : [], personalized ? weights : []);
  const switchTab = mode => {
    f.setMode(mode);
    list.current?.scrollTo({ y: 0 });
    if (mode === 'read' || mode === 'saved') tabs.current?.scrollToEnd();
    if (mode === 'for-you') tabs.current?.scrollTo({ x: 0 });
  };
  const latest = f.result.data?.sources?.map(source => source.updatedAt).filter(Boolean).sort().at(-1);
  return <SafeAreaView edges={['top','left','right']} style={styles.screen}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.logo} onPress={() => navigation.goBack()}><Orbit size={19} color="#14003b"/></Pressable>
      <Text style={[styles.flex, styles.title]}>Tech Feed</Text>
      <Control label="Search feed" style={styles.search} icon={Search} tint={muted} onPress={() => showFilter(!filter)}/>
      <Control icon={Film} style={[styles.chosen, styles.reels]} onPress={() => navigation.navigate('Reels', { mode: f.mode, source: f.source, q: f.submitted })}>Reels</Control>
    </View>
    <ScrollView ref={list} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={f.result.loading} onRefresh={f.result.refresh} tintColor={lavender}/>}>
      <View><ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {feedModes.map(([id, label]) => {
          const selected = id === f.mode;
          const count = id === 'saved' ? summary.saved : id === 'read' ? summary.read : null;
          return <Control key={id} selected={selected} label={label} style={[styles.tab, selected && styles.chosen]}
            tint={selected ? secondaryInk : muted} onPress={() => switchTab(id)}>
            {selected && count !== null ? label + ' (' + count + ')' : label}
          </Control>;
        })}
      </ScrollView></View>
      {filter && <View style={styles.card}>
        <SearchField placeholder="Search stories or topics" value={f.search} onChangeText={f.setSearch} onSubmitEditing={f.submit}/>
        <Select label="Source" value={f.source} items={sources} onChange={f.setSource}/>
        <Button onPress={f.submit}>Search</Button>
        <Control onPress={() => navigation.navigate('ReadingShelf')}>Reading shelf</Control>
        <Control onPress={() => navigation.navigate('Events')}>Community events</Control>
        {f.result.data?.sources?.map(item => <Text key={item.name} style={styles.small}>{item.name} · {item.status}</Text>)}
      </View>}
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Remote result={f.result}>{data => <>
        {f.mode === 'latest' && <View style={styles.summary}><Text style={styles.small}>Daily reading: {summary.today} of 3 done</Text>
          <Control style={styles.link} tint="#4ade80" onPress={f.result.refresh}>{latest ? 'Synced ' + Math.max(0, Math.floor((Date.now() - Date.parse(latest)) / 60000)) + 'm ago' : 'Refresh'}</Control></View>}
        {personalized && <View style={styles.summary}><Text style={styles.small}>Ranked by your active plans</Text><Control style={styles.link} onPress={() => setTuning(!tuning)}>Tune</Control></View>}
        {personalized && tuning && <View style={styles.wrap}>{[...new Set([...weights, ...summary.interests, ...summary.topics.map(([topic]) => topic)])].map(topic =>
          <Control key={topic} selected={weights.includes(topic)} style={weights.includes(topic) && styles.chosen}
            onPress={() => changeWeight(topic)}>{topic}</Control>)}</View>}
        {f.mode === 'saved' && !sprint && <View style={styles.summary}><Text style={styles.small}>{summary.saved} saved reads • ~{summary.minutes} min total</Text>
          <Control style={styles.link} disabled={!ordered.length} onPress={() => setSprint(true)}>Sprint</Control></View>}
        {sprint && <Timer onStop={() => setSprint(false)}/>}
        {ordered.map(({ article, match }, i) => <FeedStory key={article.id} article={article} navigation={navigation} options={options} openLink={openLink}
          action={action} mode={f.mode} match={match} rank={i+1}/>)}
        {!ordered.length && <Empty icon="feed" title="Nothing here yet" description="Change filters or save a story to revisit it."/>}
        <Actions>{f.previous && <Button onPress={f.back}>Previous articles</Button>}{data.cursor && <Button onPress={f.next}>More articles</Button>}</Actions>
      </>}</Remote>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#15121b' },
  header: { height: 65, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: '#494454' },
  title: { color: ink, fontFamily: 'SpaceGroteskBold', fontSize: 22, lineHeight: 28 },
  flex: { flex: 1 },
  logo: { backgroundColor: '#a078ff', width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  content: { padding: 16, gap: 12, paddingBottom: 42 },
  tabs: { gap: 8, paddingBottom: 8 },
  tab: { borderRadius: 22, paddingHorizontal: 14, height: 34, backgroundColor: '#1d1a23', borderWidth: 1, borderColor: '#494454' },
  label: { fontFamily: 'GeistMedium', fontSize: 12, lineHeight: 16 },
  actionLabel: { fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 14 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#211e27', borderRadius: 8, height: 36, gap: 6, paddingHorizontal: 12 },
  square: { width: 36, paddingHorizontal: 0 },
  search: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1d1a23', borderWidth: 1, borderColor: '#494454' },
  reels: { height: 40, paddingHorizontal: 14, borderRadius: 22 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#211e27', paddingHorizontal: 14, minHeight: 38, borderRadius: 12, borderWidth: 1, borderColor: '#6e6185', marginBottom: 4, flexWrap: 'wrap' },
  link: { paddingHorizontal: 0, backgroundColor: 'transparent' },
  card: { backgroundColor: '#1d1a23', borderRadius: 12, borderWidth: 1, borderColor: '#494454', padding: 16, gap: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  badge: { maxWidth: '76%', fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 14, color: lavender, backgroundColor: '#2c2832', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  chosen: { backgroundColor: '#513e7f', borderColor: '#513e7f' },
  bright: { backgroundColor: lavender, color: '#3c0091' },
  read: { backgroundColor: '#14532d', color: '#bbf7d0' },
  small: { fontFamily: 'Geist', fontSize: 12, lineHeight: 16, color: muted },
  mono: { fontFamily: 'SpaceMono', fontSize: 12, lineHeight: 16, color: muted },
  headline: { fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24, color: ink },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: '#494454', flexWrap: 'wrap' },
  open: { marginLeft: 'auto', backgroundColor: '#513e7f', minWidth: 72 },
  reopen: { backgroundColor: '#2c2832', borderWidth: 1, borderColor: '#494454' },
  wrap: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
