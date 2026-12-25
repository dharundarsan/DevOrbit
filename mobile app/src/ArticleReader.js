import ContextualAI from './ContextualAI';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { ArrowLeft, Bookmark, CircleCheck, ExternalLink, Lightbulb, Zap } from 'lucide-react-native';
import { articleBlocks, readerPracticeNote, readerTakeaways } from '../../shared/article-reader.js';
import { articleOptions, readMinutes, storyDate } from '../../shared/feed.js';
import { openLink } from './api';
import { useRemote, useWorkspace } from './state';
import { Body, Button, Field, Notice, Sheet, useAction } from './ui';

const ink = '#e7e0ed';
const muted = '#cbc3d7';
const primary = '#d0bcff';

function Action({ icon: Glyph, label, children, onPress, selected, disabled, primary: bright }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label || children} accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, children ? styles.flex : styles.round, bright && styles.primary, selected && styles.selected, pressed && { opacity: 0.7 }]}>
    <Glyph size={16} color={bright ? '#14003b' : Glyph === CircleCheck ? '#4ade80' : selected ? primary : ink}/>
    {!!children && <Text style={[styles.buttonText, bright && { color: '#14003b' }]}>{children}</Text>}
  </Pressable>;
}

function Inline({ runs, open }) {
  return runs?.map((run, index) => run.text !== undefined ? run.text : <Text key={index}
    accessibilityRole={run.type === 'a' && run.url ? 'link' : undefined}
    onPress={run.type === 'a' && run.url ? () => open(run.url) : undefined}
    style={run.type === 'code' ? styles.inlineCode : run.type === 'strong' ? styles.strong : run.type === 'em' ? styles.italic : run.type === 'a' && run.url ? styles.link : undefined}>
    <Inline runs={run.children} open={open}/></Text>);
}

export function Prose({ blocks, open, fontSize, onSelect, selection }) {
  const lead = blocks.findIndex(block => block.type === 'paragraph');
  return blocks.map((block, index) => {
    if (block.type === 'code') return <Pressable key={index} onPress={()=>onSelect?.(block.text.slice(0,3000))} style={[styles.code,selection===block.text&&{borderColor:primary}]}>
      <Text style={styles.codeLabel}>{block.language || 'Code example'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator><Text selectable style={styles.pre}>{block.text}</Text></ScrollView>
    </Pressable>;
    return <Text key={index} selectable onPress={()=>onSelect?.(block.text.slice(0,3000))} accessibilityRole={block.type === 'heading' ? 'header' : undefined}
      style={[styles.body,selection===block.text&&{backgroundColor:'#d0bcff22',borderLeftWidth:2,borderColor:primary,paddingLeft:10}, index === lead && styles.lead, fontSize && { fontSize, lineHeight: fontSize * 1.6 }, block.type === 'heading' && styles.heading,
        block.type === 'quote' && styles.quote, block.type === 'list' && styles.list]}>
      {block.type === 'list' && '• '}<Inline runs={block.runs} open={open}/>
    </Text>;
  });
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
  const takeaways = readerTakeaways(article, blocks);
  const [selection,setSelection]=useState('');
  useEffect(()=>setSelection(''),[article.id]);
  const [practicing, setPracticing] = useState(false);
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const mark = value => action.run(() => act({ type: 'article', id: article.id, value, enabled: !record[value] }, articleOptions(article)));
  const original = () => action.run(async () => {
    const url = user ? (await api('/articles/' + encodeURIComponent(article.id) + '/open?format=json')).url : article.url;
    await openLink(url);
  });
  const open = url => action.run(() => openLink(url));
  const back = () => navigation.goBack();
  return <SafeAreaView edges={['top','left','right']} style={styles.screen}>
    <View style={styles.header}>
      <Action icon={ArrowLeft} label="Back to Tech Feed" onPress={back}/>
      <Text style={styles.time}>{!article.minutes && '~'}{readMinutes(article)} min read</Text>
      <View style={styles.tools}>
        <Action icon={Bookmark} label={record.saved ? 'Remove bookmark' : 'Save to Vault'} selected={Boolean(record.saved)} disabled={action.busy} onPress={() => mark('saved')}/>
        <Action icon={ExternalLink} label="Open original article" disabled={action.busy} onPress={original}/>
      </View>
    </View>
    <ScrollView ref={scroll} contentContainerStyle={styles.content}>
      <View style={styles.metadata}>
        <View style={styles.metaRow}><Text style={[styles.source, article.source === 'Hacker News' && { color: '#fbbf24' }]}>{article.source}</Text><Text style={styles.small}>{storyDate(article)}</Text></View>
        <Text accessibilityRole="header" style={styles.title} textBreakStrategy="balanced">{article.title}</Text>
        <Text style={styles.small}>{[article.author && 'By ' + article.author, article.topics?.join(', ')].filter(Boolean).join(' • ')}</Text>
      </View>
      <View style={[styles.callout,{padding:10}]}><Text style={styles.small}>Tap a paragraph or code snippet to ask DevOrbit AI</Text></View>
      <View style={styles.prose}>
        {preview.data?.fromDiscussion && <Text style={styles.small}>From the Hacker News discussion. Open the original for the linked article.</Text>}
        {preview.loading && !blocks.length ? <ActivityIndicator accessibilityLabel="Loading article" color={primary}/> : blocks.length ? <Prose blocks={blocks} open={open} onSelect={setSelection} selection={selection}/> : <Text selectable style={styles.lead}>{article.description || 'Read this story on the original publisher’s site.'}</Text>}
        {preview.data?.truncated && <Text style={styles.small}>You’re reading an excerpt. Continue on the original site for the full article.</Text>}
        {(preview.error || !preview.loading && !blocks.length) && <View style={styles.prose}>
          <Text style={styles.small}>The article body isn’t available here. Open the original to continue reading.</Text>
          {preview.error && <Button variant="quiet" onPress={preview.refresh}>Retry preview</Button>}
        </View>}
      </View>
      {!!action.error && !practicing && <Notice error>{action.error}</Notice>}
    </ScrollView>
    <SafeAreaView edges={['bottom']} style={styles.dockSafe}>
      <View style={styles.dock}>
        <Action icon={CircleCheck} selected={Boolean(record.read)} disabled={action.busy} onPress={() => mark('read')}>{record.read ? 'Read' : 'Mark read'}</Action>
        <Action icon={Zap} primary onPress={() => setPracticing(true)}>Practice this</Action>
      </View>
    </SafeAreaView>
    <ContextualAI key={article.id} article={article} selection={selection} onClear={()=>setSelection('')} navigation={navigation}/>
    {practicing && <Sheet title="Practice this · 2 min" onClose={() => setPracticing(false)}>
      <Body>{article.title}</Body>
      <Field label="How would you apply this idea in a project?" multiline maxLength={4500} value={application} onChangeText={setApplication}/>
      <Field label="What trade-off or edge case would you test?" multiline maxLength={4500} value={tradeoff} onChangeText={setTradeoff}/>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Button busy={action.busy} disabled={!application.trim() || !tradeoff.trim()} onPress={() => action.run(async () => {
        await act(readerPracticeNote(article, application, tradeoff));
        setPracticing(false); setApplication(''); setTradeoff('');
      })}>Save to Vault</Button>
    </Sheet>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#15121b' },
  header: { height: 65, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderColor: '#494454' },
  tools: { flexDirection: 'row', gap: 8 },
  time: { fontFamily: 'SpaceMono', fontSize: 12, lineHeight: 16, color: muted },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, backgroundColor: '#211e27', borderWidth: 1, borderColor: '#494454', borderRadius: 8, paddingHorizontal: 10 },
  flex: { flex: 1 },
  round: { width: 40, height: 40, borderRadius: 20, flexShrink: 0, backgroundColor: '#1d1a23', paddingHorizontal: 0 },
  primary: { backgroundColor: '#a078ff', borderColor: '#a078ff' },
  selected: { backgroundColor: '#513e7f', borderColor: '#6f6187' },
  buttonText: { color: ink, fontFamily: 'GeistMedium', fontSize: 12, lineHeight: 16 },
  content: { paddingHorizontal: 16, paddingVertical: 20, gap: 20, paddingBottom: 96 },
  metadata: { gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderColor: '#494454' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  source: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, backgroundColor: '#2c2832', color: primary, fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  small: { color: muted, fontFamily: 'Geist', fontSize: 12, lineHeight: 16 },
  title: { color: ink, fontFamily: 'SpaceGroteskBold', fontSize: 28, lineHeight: 34, letterSpacing: -0.25 },
  callout: { padding: 16, gap: 6, borderRadius: 12, borderWidth: 1, borderColor: '#6f6187', backgroundColor: '#211e27' },
  calloutHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  calloutLabel: { color: primary, fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 14, letterSpacing: 1 },
  prose: { gap: 16 },
  body: { color: muted, fontFamily: 'Geist', fontSize: 14, lineHeight: 20 },
  lead: { color: ink, fontFamily: 'Geist', fontSize: 16, lineHeight: 24 },
  heading: { color: ink, fontFamily: 'SpaceGrotesk', fontSize: 22, lineHeight: 28, paddingTop: 8 },
  quote: { paddingLeft: 16, borderLeftWidth: 3, borderColor: '#513e7f' },
  list: { paddingLeft: 8 },
  inlineCode: { fontFamily: 'SpaceMono', fontSize: 12, color: primary, backgroundColor: '#211e27' },
  strong: { color: ink, fontFamily: 'GeistSemiBold' },
  italic: { fontStyle: 'italic' },
  link: { color: primary, textDecorationLine: 'underline' },
  code: { backgroundColor: '#0f0d15', borderColor: '#494454', borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 },
  codeLabel: { color: muted, fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  pre: { color: ink, fontFamily: 'SpaceMono', fontSize: 11, lineHeight: 18 },
  dockSafe: { backgroundColor: '#0f0d15' },
  dock: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderColor: '#494454' },
});
