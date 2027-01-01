import StoryContext from './StoryContext';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { feedModes, feedSummary, displayFeed, readingLabel, storyDate, studyCard, practiceNote } from '../../shared/feed.js';
import { feedFacets, filterLabels } from '../../shared/feed-taxonomy.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { destination } from './workspace-links';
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
      <Copy kind="label" tone="secondary">{[article.source, readingLabel(article)].filter(Boolean).join(' · ')}</Copy>
      {!!(match || article.topics?.[0]) && <Badge>{match ? 'Matched · ' + match : article.topics[0]}</Badge>}
      {record.read && <Copy kind="label" tone="success">Read</Copy>}
    </View>
    <Tap style={{ alignItems: 'stretch', gap: 8 }} onPress={read} accessibilityLabel={article.title}>
      <Copy heading kind="title">{article.title}</Copy>
      {!article.brief && !!article.description && <Copy numberOfLines={3} tone="secondary">{article.description}</Copy>}
      <Copy kind="small" tone="secondary">{[article.categories?.[0], article.contentType, article.source !== 'React' && article.author, storyDate(article), article.sources?.length > 1 && article.sources.join(' + ')].filter(Boolean).join(' · ')}</Copy>
    </Tap>
    <StoryContext article={article} state={state} navigation={navigation} />
    {trending && article.popularity != null && <Copy kind="mono" tone="accent">{article.popularity} {article.source === 'Hacker News' ? 'points' : 'reactions'}</Copy>}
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
  const { state, user, act } = useWorkspace();
  const action = useAction();
  const [filter, showFilter] = useState(false);
  const [tuning, setTuning] = useState(false);
  const preferenceKey = 'feed-topics:' + (user?.id || 'guest');
  const [preferences, setPreferences] = useState({ key: '', topics: [] });
  const localTopics = preferences.key === preferenceKey ? preferences.topics : [];
  const choices = state.preferences.feed ?? { topics: user ? [] : localTopics, sources: [], muted: [] };
  const weights = choices.topics;
  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(preferenceKey).then(value => {
      const topics = JSON.parse(value || '[]');
      if (current) setPreferences({ key: preferenceKey, topics: Array.isArray(topics) ? topics.filter(topic => typeof topic === 'string') : [] });
    }).catch(() => { if (current) setPreferences({ key: preferenceKey, topics: [] }); });
    return () => { current = false; };
  }, [preferenceKey]);
  const updateChoices = patch => action.run(async () => {
    const values = { ...choices, ...patch };
    await act({ type: 'feed-preferences', ...values });
    if (!user) await AsyncStorage.setItem(preferenceKey, JSON.stringify(values.topics));
    f.reset();
    if (user) f.result.refresh();
  });
  const toggle = (key, value) => updateChoices({ [key]: choices[key].includes(value)
    ? choices[key].filter(item => item !== value) : [...choices[key], value] });
  const [sprint, setSprint] = useState(false);
  const list = useRef(null);
  const tabs = useRef(null);
  const summary = feedSummary(state, f.articles);
  const personalized = f.mode === 'for-you';
  const { rows: ordered, more } = displayFeed(f.articles, state, f.mode, f.result.data, choices, f.page);
  const facets = f.result.data?.facets ?? feedFacets(f.articles);
  const selected = [f.source !== 'All sources' && f.source, ...Object.values(f.filters)].filter(Boolean);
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
      <Action compact primary onPress={() => destination(navigation, 'Reels', { mode: f.mode, source: f.source, q: f.submitted })}>Reels</Action>
    </>}>
    <ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {feedModes.map(([id, label]) => {
        const selected = id === f.mode;
        const count = id === 'saved' ? summary.saved : id === 'read' ? summary.read : null;
        return <Action compact key={id} primary={selected} accessibilityState={{ selected }} accessibilityLabel={label}
          onPress={() => switchTab(id)}>{selected && count !== null ? label + ' (' + count + ')' : label}</Action>;
      })}
    </ScrollView>
    <View style={s.wrap}>
      <Action compact onPress={() => navigation.navigate('Briefing')}>Daily Tech Briefing</Action>
      <Action compact primary={filter} onPress={() => showFilter(!filter)}>Filters</Action>
      {selected.map((name, index) => <Badge key={index}>{name}</Badge>)}
      {!!selected.length && <Action compact onPress={f.clear}>Clear filters</Action>}
    </View>
    {filter && <Surface>
      <SearchField placeholder="Search stories or topics" value={f.search} onChangeText={f.setSearch} onSubmitEditing={f.submit} />
      <Select label="Source" value={f.source} items={sources} onChange={f.setSource} />
      {Object.entries(filterLabels).map(([key, label]) => <Select key={key} label={label}
        items={['', ...(facets[key] ?? [])]} format={value => value || 'All · ' + label}
        value={f.filters[key] ?? ''} onChange={value => f.setFilter(key, value)} />)}
      <View style={s.wrap}>
        <Action primary onPress={() => { f.submit(); showFilter(false); }}>Apply filters</Action>
        <Action onPress={f.clear}>Reset</Action>
      </View>
      <View style={s.wrap}>
        <Action compact onPress={() => navigation.navigate('ReadingShelf')}>Reading shelf</Action>
        <Action compact onPress={() => navigation.navigate('Events')}>Community events</Action>
      </View>
      {f.result.data?.sources?.map(item => <Copy key={item.name} kind="small" tone="secondary">{item.name} · {item.rateLimited ? 'rate limited · ' : ''}{item.status}{item.updatedAt && ' · ' + new Date(item.updatedAt).toLocaleString()}</Copy>)}
    </Surface>}
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Remote result={f.result}>{data => <>
      {data.restarted && <Notice>Feed changed. Showing the first page.</Notice>}
      {data.sources?.some(item => item.status !== 'live') && <Notice>Some publishers are unavailable. Showing available stories and cached updates.</Notice>}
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
          onPress={() => toggle('topics', topic)}>{topic}</Action>)}</View>}
      {personalized && tuning && <Surface>
        {user && !state.preferences.feed && !!localTopics.length && <Action onPress={() => updateChoices({ topics: localTopics.slice(0, 50) })}>Import device topics</Action>}
        <Select label="Prioritize publishers" value="" items={sources.slice(1)}
          format={value => value ? (choices.sources.includes(value) ? '✓ ' : '') + value : choices.sources.join(', ') || 'Choose publishers'}
          onChange={name => toggle('sources', name)} />
        <Select label="Mute topics" value="" items={[...new Set([...choices.muted, ...(facets.tag || [])])]}
          format={value => value ? (choices.muted.includes(value) ? '✓ ' : '') + value : choices.muted.join(', ') || 'Choose topics'}
          onChange={name => toggle('muted', name)} />
      </Surface>}
      {f.mode === 'saved' && !sprint && <View style={s.row}>
        <Copy kind="label" style={s.grow}>{summary.saved} saved{summary.timed > 0 && ' · ' + summary.minutes + ' min for ' + summary.timed + ' timed reads'}</Copy>
        <Action compact disabled={!ordered.length} onPress={() => setSprint(true)}>Sprint</Action>
      </View>}
      {sprint && <Timer onStop={() => setSprint(false)} />}
      {ordered.map(({ article, match }, index) => <FeedStory key={article.id} article={article} navigation={navigation}
        options={options} action={action} mode={f.mode} match={match} rank={index + 1} />)}
      {!ordered.length && <Empty icon="feed" title="Nothing here yet" description="Change filters or save a story to revisit it." />}
      {f.page > 0 && <Action onPress={() => f.setPage(f.page - 1)}>Previous articles</Action>}
      {more && <Action onPress={() => f.setPage(f.page + 1)}>More articles</Action>}
      {f.previous && <Action onPress={f.back}>Previous articles</Action>}
      {!more && data.cursor && <Action onPress={f.next}>More articles</Action>}
    </>}</Remote>
  </DesignPage>;
}
