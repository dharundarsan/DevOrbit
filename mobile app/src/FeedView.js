import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { feedModes, feedSummary, rankFeed, readMinutes, storyDate, studyCard, practiceNote } from '../../shared/feed.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWorkspace } from './state';
import { Action, Badge, Copy, Surface, Tap, layout as s } from './native-design';
import { Body, Button, DesignPage, Empty, Field, IconButton, Progress, Sheet, Notice, Remote, SearchField, Select, useAction } from './ui';

function FeedStory({ article, mode, rank, match, navigation, options, action }) {
  const { state, act } = useWorkspace();
  const record = state.articles[article.id] || {};
  const history = mode === 'read';
  const saved = mode === 'saved';
  const trending = mode === 'trending';
  const card = studyCard(article);
  const [practicing, setPracticing] = useState(false);
  const [answer, setAnswer] = useState('');
  const added = state.cards.some(item => item.front === card.item.front);

  const mark = () => act({ type: 'article', id: article.id, value: 'saved', enabled: !record.saved }, options(article));
  const read = () => navigation.navigate('Article', { article });
  return <Surface>
    <View style={s.wrap}>
      {trending && <Badge>#{rank}</Badge>}
      <Copy kind="label" tone="secondary">{article.source} · {!article.minutes && '~'}{readMinutes(article)} min</Copy>
      {!!(match || article.topics?.[0]) && <Badge>{match ? 'Matched · ' + match : article.topics[0]}</Badge>}
      {record.read && <Copy kind="label" tone="success">Read</Copy>}
    </View>
    <Tap style={{ alignItems: 'stretch', gap: 8 }} onPress={read} accessibilityLabel={article.title}>
      <Copy heading kind="title">{article.title}</Copy>
      {!!article.description && <Copy numberOfLines={3} tone="secondary">{article.description}</Copy>}
      {(saved || history || !!article.author) && <Copy kind="small" tone="secondary">{[article.author, storyDate(article)].filter(Boolean).join(' · ')}</Copy>}
    </Tap>
    {trending && <Copy kind="mono" tone="accent">{article.popularity ?? 0} {article.source === 'Hacker News' ? 'points' : 'reactions'}</Copy>}
    <View style={s.wrap}>
      <Action compact accessibilityLabel={record.saved ? 'Remove bookmark' : 'Save article'}
        accessibilityState={{ selected: !!record.saved }} disabled={action.busy} onPress={() => action.run(mark)}>
        {record.saved ? 'Saved' : 'Save'}
      </Action>
      <Action compact disabled={history && added || action.busy} onPress={() => {
        if (!history) return setPracticing(true);
        action.run(() => act(card));
      }}>{history && added ? 'Added' : history ? '+ Revision' : 'Practice'}</Action>
      <Action primary compact style={{ flexGrow: 1 }} accessibilityLabel={(history ? 'Re-open article: ' : 'Read article: ') + article.title}
        onPress={read}>{history ? 'Re-open' : 'Read'}</Action>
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
  </Surface>;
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

  return <Surface>
    <Copy>{left ? 'Reading sprint ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Sprint complete'}</Copy>
    <Action compact onPress={onStop}>End sprint</Action>
  </Surface>;
}

export default function MobileFeed({ navigation, filters: f, sources, options }) {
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
    setSprint(false);
    list.current?.scrollTo({ y: 0 });
    if (mode === 'read' || mode === 'saved') tabs.current?.scrollToEnd();
    if (mode === 'for-you') tabs.current?.scrollTo({ x: 0 });
  };
  const latest = f.result.data?.sources?.map(source => source.updatedAt).filter(Boolean).sort().at(-1);

  const percent = Math.min(100, Math.round(summary.today * 100 / 3));
  return <DesignPage title="Tech Feed" navigation={navigation} scrollRef={list} refresh={f.result.refresh}
    refreshing={f.result.loading} contentStyle={[s.page, { gap: 14 }]} trailing={<>
      <IconButton name="search" label="Search feed" selected={filter} onPress={() => showFilter(!filter)} />
      <Action compact primary onPress={() => navigation.navigate('Reels', { mode: f.mode, source: f.source, q: f.submitted })}>Reels</Action>
    </>}>
    <ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {feedModes.map(([id, label]) => {
        const selected = id === f.mode;
        const count = id === 'saved' ? summary.saved : id === 'read' ? summary.read : null;
        return <Action compact key={id} primary={selected} accessibilityState={{ selected }} accessibilityLabel={label}
          onPress={() => switchTab(id)}>{selected && count !== null ? label + ' (' + count + ')' : label}</Action>;
      })}
    </ScrollView>
    {filter && <Surface>
      <SearchField placeholder="Search stories or topics" value={f.search} onChangeText={f.setSearch} onSubmitEditing={f.submit} />
      <Select label="Source" value={f.source} items={sources} onChange={f.setSource} />
      <Action primary onPress={f.submit}>Search</Action>
      <View style={s.wrap}>
        <Action compact onPress={() => navigation.navigate('ReadingShelf')}>Reading shelf</Action>
        <Action compact onPress={() => navigation.navigate('Events')}>Community events</Action>
      </View>
      {f.result.data?.sources?.map(item => <Copy key={item.name} kind="small" tone="secondary">{item.name} · {item.status}</Copy>)}
    </Surface>}
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Remote result={f.result}>{data => <>
      {(personalized || f.mode === 'latest') && <Surface>
        <View style={s.row}>
          <Copy kind="action" style={s.grow}>Daily goal · {summary.today} / 3 articles</Copy>
          <Copy kind="mono" tone="accent">{percent}%</Copy>
        </View>
        <Progress label="Daily reading goal" value={percent} />
        <View style={s.row}>
          <Tap style={s.grow} accessibilityLabel="Refresh feed" onPress={f.result.refresh}>
            <Copy kind="small" tone="secondary">{latest ? 'Synced ' + Math.max(0, Math.floor((Date.now() - Date.parse(latest)) / 60000)) + 'm ago' : 'Refresh feed'}</Copy>
          </Tap>
          <Action compact onPress={() => navigation.navigate('ReadingShelf')}>Reading shelf</Action>
        </View>
      </Surface>}
      {personalized && <View style={s.row}>
        <Copy style={s.grow} kind="label">Ranked by your active plans</Copy>
        <Action compact primary={tuning} onPress={() => setTuning(!tuning)}>Tune</Action>
      </View>}
      {personalized && tuning && <View style={s.wrap}>{[...new Set([...weights, ...summary.interests, ...summary.topics.map(([topic]) => topic)])].map(topic =>
        <Action compact key={topic} primary={weights.includes(topic)} accessibilityState={{ selected: weights.includes(topic) }}
          onPress={() => changeWeight(topic)}>{topic}</Action>)}</View>}
      {f.mode === 'saved' && !sprint && <View style={s.row}>
        <Copy kind="label" style={s.grow}>{summary.saved} saved · ~{summary.minutes} min total</Copy>
        <Action compact disabled={!ordered.length} onPress={() => setSprint(true)}>Sprint</Action>
      </View>}
      {sprint && <Timer onStop={() => setSprint(false)} />}
      {ordered.map(({ article, match }, index) => <FeedStory key={article.id} article={article} navigation={navigation}
        options={options} action={action} mode={f.mode} match={match} rank={index + 1} />)}
      {!ordered.length && <Empty icon="feed" title="Nothing here yet" description="Change filters or save a story to revisit it." />}
      {f.previous && <Action onPress={f.back}>Previous articles</Action>}
      {data.cursor && <Action onPress={f.next}>More articles</Action>}
    </>}</Remote>
  </DesignPage>;
}
