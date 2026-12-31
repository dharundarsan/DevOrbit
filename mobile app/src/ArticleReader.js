import StoryContext from './StoryContext';
import ContextualAI from './ContextualAI';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { articleBlocks, readerPracticeNote } from '../../shared/article-reader.js';
import { articleOptions, readingLabel, storyDate } from '../../shared/feed.js';
import { aiNote } from '../../shared/contextual-ai.js';
import { openLink } from './api';
import { useRemote, useWorkspace } from './state';
import { Body, Button, Field, IconButton, Notice, Progress, Sheet, useAction } from './ui';
import { Action, Badge, Copy, Surface, layout as s, useColors } from './native-design';
import { StitchTheme } from './theme';

function Inline({ runs, open, colors }) {
  return runs?.map((run, index) => {
    if (run.text !== undefined) return run.text;
    const link = run.type === 'a' && run.url;
    return <Text key={index} accessibilityRole={link ? 'link' : undefined}
      onPress={link ? event => { event.stopPropagation(); open(run.url); } : undefined}
      style={link ? { color: colors.accent, textDecorationLine: 'underline' }
        : run.type === 'code' ? { fontFamily: 'SpaceMono', fontSize: 13, color: colors.accent, backgroundColor: colors.raised }
        : run.type === 'strong' ? { fontFamily: 'GeistSemiBold' } : run.type === 'em' ? { fontStyle: 'italic' } : undefined}>
      <Inline runs={run.children} open={open} colors={colors} /></Text>;
  });
}

export function Prose({ blocks, open, fontSize = 16, onSelect, selection, colors }) {
  return blocks.map((block, index) => {
    const select = onSelect ? () => onSelect(block.text) : undefined;
    const selected = selection && selection === block.text;
    if (block.type === 'code') return <Pressable key={index} onPress={select} accessibilityRole={select ? 'button' : undefined}
      style={[s.card, { backgroundColor: colors.panel, borderWidth: 1, borderColor: selected ? colors.accent : colors.edge }]}>
      <Text style={{ fontFamily: 'SpaceMono', color: colors.accent, fontSize: 12 }}>{block.language || 'Code example'}</Text>
      <ScrollView horizontal><Text selectable style={{ color: colors.text, fontFamily: 'SpaceMono', fontSize: 13, lineHeight: 21 }}>{block.text}</Text></ScrollView>
    </Pressable>;
    const heading = block.type === 'heading';
    return <Text key={index} selectable onPress={select} accessibilityRole={heading ? 'header' : undefined}
      style={[{ color: colors.text, fontFamily: heading ? 'SpaceGrotesk' : 'Geist', fontSize: heading ? 22 : fontSize,
        lineHeight: heading ? 29 : fontSize * 1.6 }, (selected || block.type === 'quote') && {
          paddingLeft: 12, borderLeftWidth: 3, borderColor: colors.accent }, !!selected && { backgroundColor: colors.accentSoft }]}>
      {block.type === 'list' && '• '}<Inline runs={block.runs} open={open} colors={colors} />
    </Text>;
  });
}

export const positionKey = (account, id) => 'reader-position:' + (account || 'guest') + ':' + id;

function usePosition(key, ready, scroll, completed) {
  const [percent, setPercent] = useState(0);
  const [height, setHeight] = useState(0);
  const [content, setContent] = useState(0);
  const restored = useRef(false);
  const current = useRef(null);
  useEffect(() => {
    if (completed || !ready || !height || content <= height || restored.current) return;
    let cancelled = false;
    AsyncStorage.getItem(key).then(value => {
      if (cancelled || restored.current) return;
      restored.current = true;
      const ratio = Number(value);
      if (ratio > 0 && ratio <= 1) scroll.current?.scrollTo({ y: ratio * (content - height), animated: false });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [ready, key, height, content, scroll, completed]);
  useEffect(() => {
    const persist = () => {
      if (current.current !== null) AsyncStorage.setItem(key, String(current.current)).catch(() => {});
    };
    const listener = AppState.addEventListener('change', status => { if (status !== 'active') persist(); });
    return () => { listener.remove(); persist(); };
  }, [key]);
  return { percent, props: {
    onLayout: event => setHeight(event.nativeEvent.layout.height),
    onContentSizeChange: (_, value) => setContent(value),
    scrollEventThrottle: 100,
    onScroll: ({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) => {
      const range = contentSize.height - layoutMeasurement.height;
      if (!ready || range <= 0 || (!restored.current && contentOffset.y <= 0)) return;
      restored.current = true;
      current.current = Math.max(0, Math.min(1, contentOffset.y / range));
      setPercent(Math.round(100 * current.current));
    },
  } };
}

export default function ArticleReader({ navigation, route }) {
  const initial = route.params.article;
  const focused = useIsFocused();
  const preview = useRemote('/articles/' + encodeURIComponent(initial.id) + '/preview', { enabled: focused });
  const article = preview.data?.article || initial;
  const { state, act, user, api } = useWorkspace();
  const action = useAction();
  const scroll = useRef(null);
  const record = state.articles[article.id] || {};
  const blocks = useMemo(() => articleBlocks(preview.data?.html, article.url), [preview.data?.html, article.url]);

  const [selection,setSelection]=useState('');

  const [practicing, setPracticing] = useState(false);
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const mark = value => action.run(() => act({ type: 'article', id: article.id, value, enabled: !record[value] }, articleOptions(article)));
  const original = () => action.run(async () => {
    const url = user ? (await api('/articles/' + encodeURIComponent(article.id) + '/open?format=json')).url : article.url;
    await openLink(url);
  });
  const open = url => action.run(() => openLink(url));

  const c = useColors();
  const [panel, setPanel] = useState('');
  const [message, setMessage] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const position = usePosition(positionKey(user?.id, article.id), !!blocks.length, scroll, record.read);
  const percent = record.read ? 100 : Math.min(99, position.percent);
  const select = text => { setSelection(text); setPanel('actions'); setMessage(''); };
  const context = selection.slice(0, 3000);
  const close = () => setPanel('');
  const practice = () => { close(); setExcerpt(context); setPracticing(true); };
  const draft = quote => {
    close();
    navigation.navigate('Note', { draft: {
      title: article.title.slice(0, 120), url: article.url, tag: article.topics?.[0]?.slice(0, 70) || 'Article',
      body: quote ? '“' + context + '”\n\n— ' + (article.author || article.source) : context,
    } });
  };
  const highlight = () => action.run(async () => {
    await act(aiNote(article, context, '', ''));
    close();
    setMessage('Highlight saved to Vault.');
  });
  const copy = () => action.run(async () => {
    if (!await Clipboard.setStringAsync(selection)) throw new Error('Could not copy. Select the passage and use Copy.');
    close();
    setMessage('Copied text.');
  });
  return <StitchTheme><SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
    <View style={[s.row, { paddingHorizontal: 8, paddingVertical: 6 }]}>
      <IconButton name="back" label="Back to Tech Feed" onPress={() => navigation.goBack()} />
      <View style={s.grow}>
        <Copy numberOfLines={1} kind="action">{article.source}</Copy>
        <Copy kind="small" tone="secondary">{percent}% read{article.minutes ? ' · ' + readingLabel(article) : ''}</Copy>
      </View>
      <IconButton name="save" label={record.saved ? 'Remove bookmark' : 'Save article'} selected={!!record.saved}
        onPress={() => mark('saved')} />
      <IconButton name="external" label="Open original article" onPress={original} />
    </View>
    <Progress label="Reading progress" value={percent} />
    <ScrollView ref={scroll} {...position.props} contentContainerStyle={[s.page, { gap: 18 }]}>
      <View style={s.stack}>
        <View style={s.wrap}>
          {!!article.topics?.length && <Badge>{article.topics.join(' · ')}</Badge>}
          <Copy kind="small" tone="secondary">{storyDate(article)}</Copy>
        </View>
        <Copy heading kind="display">{article.title}</Copy>
        {!!article.author && <Copy tone="secondary">By {article.author}</Copy>}
      </View>
      {route.params.ask && <Notice>{blocks.length || preview.loading ? 'Tap a paragraph or code snippet to ask AI about it.' : 'No readable passage is available for AI. Open the original for details.'}</Notice>}
      <StoryContext article={preview.data?.article || { ...article, brief: undefined }} state={state} navigation={navigation} reader />
      {preview.data?.fromDiscussion && <Copy tone="secondary">From the Hacker News discussion. Open the original for the linked article.</Copy>}
      {preview.loading && !blocks.length ? <ActivityIndicator accessibilityLabel="Loading article" color={c.accent} /> :
        blocks.length ? <Prose blocks={blocks} colors={c} open={open} selection={selection} onSelect={select} /> :
        <Copy selectable onPress={article.description ? () => select(article.description) : undefined}>{article.description || 'Read this story on the original publisher’s site.'}</Copy>}
      {preview.data?.truncated && <Copy tone="secondary">You’re reading an excerpt. Continue on the original site for the full article.</Copy>}
      {(preview.error || !preview.loading && !blocks.length) && <Surface>
        <Copy>The article body isn’t available here. Open the original to continue reading.</Copy>
        {preview.error && <Action onPress={preview.refresh}>Retry preview</Action>}
      </Surface>}
      <Action onPress={original}>Continue on original site</Action>
    </ScrollView>
    <View style={[s.stack, { padding: 10, borderTopWidth: 1, borderColor: c.edge, backgroundColor: c.lowest }]}>
      {!!message && <Copy accessibilityLiveRegion="polite" tone="success">{message}</Copy>}
      {!!action.error && !practicing && !panel && <Notice error>{action.error}</Notice>}
      <View style={s.wrap}>
        <Action compact icon="mentor" onPress={() => setPanel('ai')}>Ask AI</Action>
        <Copy kind="small" style={s.grow} tone="secondary">{selection ? 'Passage selected' : 'Tap a passage to highlight or quote it.'}</Copy>
        {!!selection && <Action compact onPress={() => select(selection)}>Actions</Action>}
      </View>
      <View style={s.wrap}>
        <Action compact primary={!!record.read} disabled={action.busy} onPress={() => mark('read')}>{record.read ? 'Read' : 'Mark read'}</Action>
        <Action compact onPress={() => navigation.navigate('Vault')}>Vault</Action>
        <Action compact primary style={{ flexGrow: 1 }} accessibilityLabel="Practice this" onPress={practice}>Practice</Action>
      </View>
    </View>
    {panel === 'actions' && <Sheet title="Selected passage" onClose={close}>
      <Surface><Copy numberOfLines={5} selectable>{selection}</Copy></Surface>
      {selection.length > 3000 && <Copy>Actions use the first 3,000 characters. Copy includes the full passage.</Copy>}
      <Action primary icon="mentor" onPress={() => setPanel('ai')}>Explain with AI</Action>
      <View style={s.wrap}>
        <Action compact disabled={action.busy} onPress={highlight}>Save highlight</Action>
        <Action compact onPress={() => draft(false)}>Create note</Action>
        <Action compact onPress={() => draft(true)}>Quote</Action>
        <Action compact onPress={practice}>Practice</Action>
        <Action compact onPress={copy}>Copy text</Action>
        <Action compact onPress={() => { setSelection(''); close(); }}>Clear</Action>
      </View>
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    <ContextualAI key={article.id} article={article} selection={context} onClear={() => setSelection('')}
      navigation={navigation} open={panel === 'ai'} onClose={close} />
    {practicing && <Sheet title="Practice this · 2 min" onClose={() => setPracticing(false)}>
      <Body>{article.title}</Body>
      {!!excerpt && <Copy tone="secondary" numberOfLines={4}>{excerpt}</Copy>}
      <Field label="How would you apply this idea in a project?" multiline maxLength={4500} value={application} onChangeText={setApplication}/>
      <Field label="What trade-off or edge case would you test?" multiline maxLength={4500} value={tradeoff} onChangeText={setTradeoff}/>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Button busy={action.busy} disabled={!application.trim() || !tradeoff.trim()} onPress={() => action.run(async () => {
        const note = readerPracticeNote(article, application, tradeoff);
        if (excerpt) note.item.body += '\n\nSelected passage\n' + excerpt.slice(0, 9980 - note.item.body.length);
        await act(note);
        setPracticing(false); setApplication(''); setTradeoff('');
      })}>Save to Vault</Button>
    </Sheet>}

  </SafeAreaView></StitchTheme>;
}
