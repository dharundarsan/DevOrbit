import React, { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { ArrowLeft, Bookmark, Zap } from 'lucide-react-native';
import { articleBlocks, readerTakeaways, readerPracticeNote } from '../../shared/article-reader.js';
import { articleOptions, readMinutes, practiceNote } from '../../shared/feed.js';
import { useRemote, useWorkspace } from './state';
import { openLink } from './api';
import { Prose } from './ArticleReader';
import { Body, Button, Field, Notice, Segments, Sheet, useAction } from './ui';

export default function ReadingReels({ navigation, filters: f }) {
  const { state, act } = useWorkspace();
  const focused = useIsFocused();
  const action = useAction();
  const [position, setPosition] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [completed, setCompleted] = useState([]);
  const [size, setSize] = useState(14);
  const [controls, setControls] = useState(false);
  const [practice, setPractice] = useState(false);
  const [application, setApplication] = useState('');
  const [tradeoff, setTradeoff] = useState('');
  const [quotes, setQuotes] = useState([]);
  const index = Math.min(position, Math.max(0, f.articles.length - 1));
  const article = f.articles[index];
  const preview = useRemote(article ? '/articles/' + article.id + '/preview' : null, { enabled: focused });
  const blocks = articleBlocks(preview.data?.html, article?.url);
  const takeaway = article && readerTakeaways(article, blocks)[0];
  const record = state.articles[article?.id] || {};
  useEffect(() => { setPosition(0); }, [f.mode, f.source, f.submitted]);
  useEffect(() => { if (!focused) return; const timer = setInterval(() => { if (!AppState.currentState || AppState.currentState === 'active') setSeconds(value => value + 1); }, 1000); return () => clearInterval(timer); }, [focused]);
  const next = () => action.run(async () => {
    if (!record.read) await act({ type: 'article', id: article.id, value: 'read', enabled: true }, articleOptions(article));
    setCompleted(value => [...new Set([...value, article.id])]);
    if (index < f.articles.length - 1) setPosition(index + 1);
    else if (f.result.data?.cursor) { f.next(); setPosition(0); }
  });
  const control = (label, onPress, bright = false, icon = null) => <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={action.busy} onPress={onPress} style={[s.button, bright && s.bright]}>{icon}<Text style={[s.label, bright && { color: '#14003b' }]}>{label}</Text></Pressable>;
  return <SafeAreaView edges={['top','left','right']} style={s.screen}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back to feed" style={s.round} onPress={() => navigation.navigate('Feed')}><ArrowLeft color="#e7e0ed" size={18}/></Pressable>
      <View style={{ alignItems: 'center' }}><Text style={s.headerTitle}>Tech Reels</Text><Text style={s.mono}>{Math.floor(seconds / 60)}m session · {article ? index + 1 : 0} / {f.articles.length}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Reading controls" style={s.round} onPress={() => setControls(true)}><Text style={s.label}>Aa</Text></Pressable></View>
    <ScrollView contentContainerStyle={s.content} key={article?.id || 'empty'}>
      {!!action.error && <Notice error>{action.error}</Notice>}
      {!article ? <><Text style={s.body}>{f.result.loading ? 'Loading stories…' : 'No stories in this view.'}</Text>{f.result.error && <Notice error>{f.result.error}</Notice>}<Button onPress={f.result.refresh}>Refresh</Button></> : <>
        <View style={s.paper}>
          <View style={s.meta}><Text style={s.badge}>{article.source}</Text><Text style={s.mono}>{!article.minutes && '~'}{readMinutes(article)} min read</Text></View>
          <Text accessibilityRole="header" style={s.title}>{article.title}</Text>
          {blocks[0]?.type === 'paragraph' && <Prose blocks={blocks.slice(0,1)} fontSize={size} open={url => action.run(() => openLink(url))}/>}
          {takeaway && <View style={s.takeaway}><View style={s.meta}><Text style={s.caption}>KEY TAKEAWAY</Text><Pressable accessibilityRole="button" accessibilityLabel="Save quote" disabled={quotes.includes(article.id)} onPress={() => action.run(async () => { await act(practiceNote(article, takeaway)); setQuotes(value => [...value, article.id]); })}><Text style={s.caption}>{quotes.includes(article.id) ? 'Saved' : 'Save quote'}</Text></Pressable></View><Text style={s.body}>{takeaway}</Text></View>}
          <View style={{ gap: 16 }}>{preview.data?.fromDiscussion && <Text style={s.mono}>From the Hacker News discussion</Text>}{blocks.length ? <Prose blocks={blocks[0]?.type === 'paragraph' ? blocks.slice(1) : blocks} fontSize={size} open={url => action.run(() => openLink(url))}/> : <Text style={[s.body, { fontSize: size }]}>{preview.loading ? 'Loading article…' : article.description || 'Open the original to read this story.'}</Text>}
            {(preview.error || preview.data?.truncated) && <Text style={s.mono}>Available excerpt. Open the original for the full article.</Text>}</View>
          <View style={s.footer}>{control(record.saved ? 'Saved' : 'Save', () => action.run(() => act({ type: 'article', id: article.id, value: 'saved', enabled: !record.saved }, articleOptions(article))), false, <Bookmark size={13} color="#d0bcff"/>)}{control('Practice', () => setPractice(true), false, <Zap size={13} color="#d0bcff"/>)}{control(index === f.articles.length - 1 && completed.includes(article.id) ? 'Queue complete' : 'Mark read & Next →', next, true)}</View>
        </View>
        {f.articles[index + 1] && <Pressable accessibilityRole="button" accessibilityLabel="Next story" style={s.upnext} onPress={() => setPosition(index + 1)}><Text style={s.mono}>Up next · {readMinutes(f.articles[index + 1])} min</Text><Text style={s.headerTitle}>{f.articles[index + 1].title} →</Text></Pressable>}
      </>}
    </ScrollView>
    {controls && <Sheet title="Reading controls" onClose={() => setControls(false)}><Body>{completed.length} stories read this session</Body><Segments label="Text size" items={[[14,'Small'],[16,'Medium'],[19,'Large']]} value={size} onChange={setSize}/><Segments label="Reel views" items={[["for-you","For you"],["latest","Latest"],["trending","Trending"],["saved","Saved"]]} value={f.mode} onChange={value => { f.setMode(value); setControls(false); }}/>{article && <Button onPress={() => action.run(() => openLink(article.url))}>Open original</Button>}</Sheet>}
    {practice && article && <Sheet title="Practice this · 2 min" onClose={() => setPractice(false)}><Body>{article.title}</Body><Field label="How would you apply this idea?" multiline value={application} onChangeText={setApplication} maxLength={4500}/><Field label="What trade-off would you test?" multiline value={tradeoff} onChangeText={setTradeoff} maxLength={4500}/>{!!action.error && <Notice error>{action.error}</Notice>}<Button busy={action.busy} disabled={!application.trim() || !tradeoff.trim()} onPress={() => action.run(async () => { await act(readerPracticeNote(article, application, tradeoff)); setPractice(false); setApplication(''); setTradeoff(''); })}>Save to Vault</Button></Sheet>}
  </SafeAreaView>;
}
const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:'#15121b'},header:{height:65,paddingHorizontal:16,borderBottomWidth:1,borderColor:'#494454',flexDirection:'row',alignItems:'center',justifyContent:'space-between'},round:{width:40,height:40,borderRadius:20,borderWidth:1,borderColor:'#494454',alignItems:'center',justifyContent:'center'},headerTitle:{fontFamily:'GeistSemiBold',fontSize:14,lineHeight:21,color:'#e7e0ed'},mono:{fontFamily:'SpaceMono',fontSize:10,lineHeight:16,color:'#d0bcff'},content:{padding:16,gap:16,paddingBottom:40},paper:{padding:20,borderWidth:1,borderColor:'#494454',borderRadius:16,backgroundColor:'#1d1a23',gap:20},meta:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},badge:{fontFamily:'GeistMedium',fontSize:10,lineHeight:14,color:'#d0bcff',backgroundColor:'#513e7f',paddingHorizontal:8,paddingVertical:2,borderRadius:8},title:{fontFamily:'SpaceGroteskBold',fontSize:23,lineHeight:29,color:'#e7e0ed'},takeaway:{padding:14,borderWidth:1,borderColor:'#6f6187',borderRadius:12,backgroundColor:'#211e27',gap:8},caption:{fontFamily:'GeistMedium',fontSize:10,lineHeight:14,color:'#d0bcff'},body:{fontFamily:'Geist',fontSize:14,lineHeight:22,color:'#e7e0ed'},footer:{flexDirection:'row',flexWrap:'wrap',gap:8,paddingTop:16,borderTopWidth:1,borderColor:'#494454'},button:{borderWidth:1,borderColor:'#494454',backgroundColor:'#211e27',borderRadius:8,padding:8,flexDirection:'row',alignItems:'center',gap:4},bright:{backgroundColor:'#d0bcff',borderColor:'#d0bcff',marginLeft:'auto'},label:{fontFamily:'GeistMedium',fontSize:10,lineHeight:16,color:'#d0bcff'},upnext:{padding:16,borderWidth:1,borderColor:'#494454',borderRadius:12,backgroundColor:'#211e27',gap:6},
});
