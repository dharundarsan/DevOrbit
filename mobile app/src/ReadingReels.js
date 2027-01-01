import * as Clipboard from 'expo-clipboard';
import StoryContext from './StoryContext';
import { reelContext, muteTopic, visibleReels } from '../../shared/briefing.js';
import { studyCard, storyDate } from '../../shared/feed.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Modal, ScrollView, Share, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { articleBlocks, readerTakeaways, readerPracticeNote } from '../../shared/article-reader.js';
import { articleOptions, feedModes, readingLabel, readMinutes, practiceNote } from '../../shared/feed.js';
import { useRemote, useWorkspace } from './state';
import { openLink } from './api';
import { Prose } from './ArticleReader';
import { StitchTheme, useTheme } from './theme';
import { Action, Badge, Copy, Surface, Tap, radius, layout as s, useColors } from './native-design';
import { DesignPage, Field, Icon, IconButton, Notice, Segments, Sheet, useAction } from './ui';

const sizes = [14, 16, 19];
const toolStyle = [s.grow, { paddingHorizontal: 5, borderRadius: radius.md }];

function SessionClock() {
  const focused = useIsFocused();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => {
      if (!AppState.currentState || AppState.currentState === 'active') setSeconds(value => value + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [focused]);
  const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  return <View style={s.row}><Copy kind="mono" tone="accent">Session {time}</Copy><Icon name="settings" size={14} /></View>;
}

function ReadingQueue({ current, remaining, excerpt, onClose, onChoose, more, openOriginal }) {
  const action = useAction();
  const minutes = remaining.reduce((sum, item) => sum + readMinutes(item), 0);
  const { reduceMotion, systemReduced } = useTheme();
  return <Modal animationType={reduceMotion || systemReduced ? 'none' : 'slide'} onRequestClose={onClose}>
    <DesignPage navigation={{ canGoBack: () => true, goBack: onClose }} title="Reading queue" contentStyle={s.page}>
      <Copy kind="mono" tone="accent">{remaining.length} remaining{minutes ? ' · ' + minutes + ' min' : ''}</Copy>
      <Surface featured={excerpt}>
        <Copy kind="label" tone="accent">{excerpt ? 'Excerpt-only story' : 'Currently reading'}</Copy>
        <Copy kind="title">{current.title}</Copy>
        {excerpt && <Copy tone="secondary">Only part of this story is available here. Open the original for the full text, diagrams and examples.</Copy>}
        <Action icon="external" onPress={() => action.run(openOriginal)}>Open original source</Action>
        {!!action.error && <Notice error>{action.error}</Notice>}
      </Surface>
      <Copy heading kind="title">Up next in queue</Copy>
      {!remaining.length && <Copy tone="secondary">{more ? 'Finish this story to load more.' : 'No more stories in this queue.'}</Copy>}
      {remaining.map((item, i) => <Surface key={item.id}>
        <Tap accessibilityLabel={'Read ' + item.title} style={s.row} onPress={() => onChoose(item)}>
          <View style={s.grow}>
            <Copy kind="label" tone="secondary">{item.number} · {item.source}{item.minutes ? ' · ' + readingLabel(item) : ''}{item.truncated ? ' · Excerpt' : ''}</Copy>
            <Copy kind="title">{item.title}</Copy>
          </View>
          <Icon name={i ? 'next' : 'watch'} />
        </Tap>
      </Surface>)}
    </DesignPage>
  </Modal>;
}

export default function ReadingReels({ navigation, filters: f }) {
  const { state, act, user, api } = useWorkspace();
  const focused = useIsFocused();
  const c = useColors();
  const action = useAction();
  const [current, setCurrent] = useState(null);
  const [completed, setCompleted] = useState([]);
  const [size, setSize] = useState(16);
  const [panel, setPanel] = useState('');
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const [quotes, setQuotes] = useState([]);
  const [requested, requestPreview] = useState('');
  const touch = useRef(null);
  const scroll = useRef(0);
  const articles = visibleReels(f.articles, state, f.mode);
  const index = Math.max(0, articles.findIndex(item => item.id === current));
  const article = articles[index];
  const preview = useRemote(article && requested === article.id ? '/articles/' + encodeURIComponent(article.id) + '/preview' : null, { enabled: focused });
  const blocks = useMemo(() => articleBlocks(preview.data?.html, article?.url), [preview.data?.html, article?.url]);
  const context = article && reelContext(article, state);
  const takeaway = context?.takeaway || (blocks.length ? readerTakeaways(article, blocks)[0] : '');
  const card = article && studyCard(article);
  const added = card && state.cards.some(row => row.front === card.item.front);
  const record = state.articles[article?.id] || {};
  const excerpt = !!(preview.error || preview.data?.truncated || preview.data?.fromDiscussion || (!preview.loading && !blocks.length));
  // Keep skipped stories available after the end of the current page.
  const numbered = articles.map((item, i) => ({ ...item, number: i + 1 }));
  const remaining = [...numbered.slice(index + 1), ...numbered.slice(0, index)]
    .filter(item => !completed.includes(item.id));
  // Guest saved/read sets already include all locally stored stories.
  const more = f.hasMore || !!f.result.data?.cursor && !(!user && ['saved', 'read'].includes(f.mode) && articles.length);
  const finished = article && completed.includes(article.id) && !remaining.length && !more;
  const close = () => setPanel('');
  const choose = item => {
    close();
    setCurrent(item.id);
  };
  useEffect(() => {
    requestPreview('');
    scroll.current = 0;
    setApplication('');
    setTradeoff('');
    action.setError('');
    close();
  }, [article?.id]);
  const skip = () => {
    if (remaining.length) choose(remaining[0]);
    else if (more) { setCurrent(null); f.next(); }
  };
  const next = () => action.run(async () => {
    if (!record.read) await act({ type: 'article', id: article.id, value: 'read', enabled: true }, articleOptions(article));
    setCompleted(value => [...new Set([...value, article.id])]);
    if (remaining.length) choose(remaining[0]);
    else if (more) { setCurrent(null); f.next(); }
  });
  const openOriginal = async () => {
    const url = user ? (await api('/articles/' + encodeURIComponent(article.id) + '/open?format=json')).url : article.url;
    await openLink(url);
  };
  const copyLink = Platform.OS === 'web' && !globalThis.navigator?.share;
  const original = () => action.run(openOriginal);
  const saveQuote = () => action.run(async () => {
    await act(practiceNote(article, takeaway));
    setQuotes(value => [...value, article.id]);
  });
  const toggleBookmark = () => action.run(() => act({
    type: 'article', id: article.id, value: 'saved', enabled: !record.saved,
  }, articleOptions(article)));
  const savedQuote = quotes.includes(article?.id) || (!!takeaway && state.notes.some(note =>
    note.url === article.url && note.body === takeaway && note.tag === 'Tech Feed'));
  const bodyStyle = { fontSize: size, lineHeight: size * 1.6 };
  const back = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Feed');

  return <StitchTheme><SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={[s.row, { padding: 8, borderBottomWidth: 1, borderColor: c.edge }]}>
      <IconButton name="back" label="Back" onPress={back} />
      <Tap accessibilityHint="Opens reading controls" style={[s.grow, { alignItems: 'flex-start' }]} onPress={() => setPanel('controls')}>
        <Copy heading kind="title">Tech Reels · {article ? index + 1 : 0} / {articles.length}</Copy>
        <SessionClock />
      </Tap>
      <Tap accessibilityLabel="A− Decrease text size" disabled={size === sizes[0]} onPress={() => setSize(sizes[sizes.indexOf(size) - 1])}>
        <Copy kind="action">A−</Copy>
      </Tap>
      <Tap accessibilityLabel="A+ Increase text size" disabled={size === sizes.at(-1)} onPress={() => setSize(sizes[sizes.indexOf(size) + 1])}>
        <Copy kind="title">A+</Copy>
      </Tap>
    </View>
    <ScrollView scrollEventThrottle={16} onScroll={event => { scroll.current = event.nativeEvent.contentOffset.y; }}
      onTouchStart={event => { touch.current = { y: event.nativeEvent.pageY, x: event.nativeEvent.pageX, scroll: scroll.current }; }}
      onTouchEnd={event => {
        const start = touch.current;
        if (!start || Math.abs(scroll.current - start.scroll) > 8 || Math.abs(start.x - event.nativeEvent.pageX) > 60) return;
        if (start.y - event.nativeEvent.pageY > 90) skip();
        if (event.nativeEvent.pageY - start.y > 90 && index > 0) choose(articles[index - 1]);
      }} key={article?.id || 'empty'} contentContainerStyle={[s.page, { gap: 16 }]}>
      {!article ? <>
        <Copy heading kind="headline">{f.result.loading ? 'Loading stories…' : 'No stories in this view.'}</Copy>
        {!!f.result.error && <Notice error>{f.result.error}</Notice>}
        <Action onPress={f.result.refresh}>Refresh</Action>
        <Action onPress={() => setPanel('controls')}>Change view</Action>
        {more && <Action onPress={f.next}>More stories</Action>}
      </> : <>
        <View style={s.row}>
          <View style={[s.wrap, s.grow]}>
            <Badge>{article.source}</Badge>
            <Copy kind="small" tone="secondary">{article.minutes ? readingLabel(article) + ' read' : ''}</Copy>
          </View>
          <IconButton name="save" selected={!!record.saved} label={record.saved ? 'Remove bookmark' : 'Save article'} onPress={toggleBookmark} />
        </View>
        <Copy heading kind="display">{article.title}</Copy>
        <Copy kind="small" tone="secondary">{[article.categories?.[0], storyDate(article), ...(article.topics || []).slice(0, 3)].filter(Boolean).join(' · ')}</Copy>
        <StoryContext article={article} navigation={navigation} state={state} />
        {!!context.impact && (!!context.brief || !context.plan) && <Copy>Why it matters · {context.impact}</Copy>}
        {!!takeaway && !context.brief && <Surface style={{ backgroundColor: c.raised }}>
          <Copy kind="caption" tone="accent">KEY TAKEAWAY</Copy>
          <Copy selectable style={bodyStyle}>{takeaway}</Copy>
        </Surface>}
        {requested !== article.id ? <Action compact onPress={() => requestPreview(article.id)}>Load excerpt</Action> : <>
        {preview.data?.fromDiscussion && <Copy tone="secondary">From the Hacker News discussion</Copy>}
        {preview.loading && !blocks.length ? <Copy>Loading article…</Copy> : blocks.length ?
          <Prose blocks={blocks[0]?.type === 'paragraph' && blocks[0].text === takeaway ? blocks.slice(1) : blocks} colors={c} fontSize={size} open={url => action.run(() => openLink(url))} /> :
          article.description !== takeaway && <Copy selectable style={bodyStyle}>{article.description || 'Open the original to read this story.'}</Copy>}
        {excerpt && <Copy tone="secondary">Available excerpt. Open the original for the full article.</Copy>}
        {!!preview.error && <Action compact onPress={preview.refresh}>Retry preview</Action>}
        </>}
        <View style={s.wrap}>
          <Action compact onPress={() => action.run(() => act({ type: 'article', id: article.id, value: 'liked', enabled: !record.liked }, articleOptions(article)))}>{record.liked ? 'Liked' : 'Like'}</Action>
          <Action compact onPress={() => action.run(() => copyLink ? Clipboard.setStringAsync(article.url) : Share.share({ message: article.title + ' ' + article.url }))}>{copyLink ? 'Copy link' : 'Share'}</Action>
          <Action compact onPress={() => navigation.navigate('Article', { article, ask: true })}>Ask AI</Action>
          <Action compact disabled={action.busy || added} onPress={() => action.run(() => act(card))}>{added ? 'In Smart Revision' : 'Add to Smart Revision'}</Action>
          {!!context.topic && !['saved','read'].includes(f.mode) && <Action compact onPress={() => action.run(() => act(muteTopic(state, context.topic)))}>Mute {context.topic}</Action>}
          <Action compact disabled={!remaining.length && !more} onPress={skip}>Skip</Action>
        </View>
        <Action icon="external" onPress={original}>Open original source</Action>
        <Action icon="book" onPress={() => navigation.navigate('Article', { article })}>Open Article Reader</Action>
        {!!remaining.length && <Surface>
          <Tap accessibilityLabel="Next story" style={{ alignItems: 'stretch' }} onPress={() => choose(remaining[0])}>
            <Copy kind="label" tone="accent">Up next{remaining[0].minutes ? ' · ' + readingLabel(remaining[0]) : ''}</Copy>
            <Copy kind="title">{remaining[0].title}</Copy>
          </Tap>
        </Surface>}
      </>}
    </ScrollView>
    {article && <View style={[s.stack, { backgroundColor: c.panel, borderTopWidth: 1, borderColor: c.edge, padding: 10 }]}>
      {!!action.error && panel !== 'practice' && <Notice error>{action.error}</Notice>}
      <View style={s.row}>
        <Action compact style={toolStyle} disabled={action.busy || !takeaway || savedQuote || (context.brief && context.brief.sourceArticleIds[0] !== article.id)} onPress={saveQuote}>
          {savedQuote ? 'Quote saved' : 'Save quote'}
        </Action>
        <Action compact style={toolStyle} accessibilityLabel="Save reel to Vault" onPress={() => navigation.navigate('Note', { draft: {
          title: article.title.slice(0, 120), body: (article.description || (!context.brief && takeaway) || article.url).slice(0, 10000),
          tag: article.topics?.[0]?.slice(0, 70) || 'Tech Feed', url: article.url,
        } })}>Save to Vault</Action>
        <Action compact style={toolStyle} onPress={() => setPanel('practice')}>Practice 2m</Action>
      </View>
      <View style={s.row}>
        <Action compact disabled={action.busy} onPress={() => setPanel('queue')}>Queue ({remaining.length})</Action>
        {finished ? <Action primary style={s.grow} onPress={back}>Queue complete</Action> :
          <Action primary style={s.grow} disabled={action.busy} onPress={next}>{record.read ? 'Next' : 'Mark read & Next'}</Action>}
      </View>
    </View>}
    {article && panel === 'queue' && <ReadingQueue current={article} remaining={remaining} excerpt={excerpt}
      onClose={close} onChoose={choose} more={more} openOriginal={openOriginal} />}
    {panel === 'controls' && <Sheet title="Reading controls" onClose={close}>
      <Copy>{completed.length} {completed.length === 1 ? 'story' : 'stories'} read this session</Copy>
      <Segments label="Text size" items={[[14, 'Small'], [16, 'Medium'], [19, 'Large']]} value={size} onChange={setSize} />
      <Copy kind="title">Reel views</Copy>
      <View style={s.wrap}>{feedModes.map(([mode, label]) => <Action key={mode} compact primary={mode === f.mode}
        accessibilityState={{ selected: mode === f.mode }} onPress={() => {
          if (mode !== f.mode) { setCurrent(null); setCompleted([]); f.setMode(mode); }
          close();
        }}>{label}</Action>)}</View>
      {article && <Action onPress={original}>Open original</Action>}
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    {panel === 'practice' && article && <Sheet title="Practice this · 2 min" onClose={close}>
      <Copy kind="title">{article.title}</Copy>
      <Field label="How would you apply this idea?" multiline value={application} onChangeText={setApplication} maxLength={4500} />
      <Field label="What trade-off would you test?" multiline value={tradeoff} onChangeText={setTradeoff} maxLength={4500} />
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy || !application.trim() || !tradeoff.trim()} onPress={() => action.run(async () => {
        await act(readerPracticeNote(article, application, tradeoff));
        close(); setApplication(''); setTradeoff('');
      })}>Save to Vault</Action>
    </Sheet>}
  </SafeAreaView></StitchTheme>;
}
