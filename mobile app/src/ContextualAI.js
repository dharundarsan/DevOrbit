import React, { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useWorkspace, useRemote } from './state';
import { CreditBalance } from './AICredits';
import { aiNote, aiCard } from '../../shared/contextual-ai.js';
import { Field, Notice, Sheet } from './ui';
import { Action, Copy, Surface, layout as s } from './native-design';

export default function ContextualAI({ article, selection, onClear, navigation, open, onClose }) {
 const {user,api,act}=useWorkspace(),access=useRemote('/article-ai/access', { enabled: open });
 const [question,setQuestion]=useState(''),[messages,setMessages]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const controller=useRef(null),scope=useRef(0);
 useEffect(()=>{if (!open) { controller.current?.abort(); setBusy(false); }},[open,user?.id]);
 useEffect(()=>{const listener=AppState.addEventListener('change',status=>{if(status==='active'&&open)access.refresh();});return()=>listener.remove();},[open]);
 useEffect(()=>{controller.current?.abort();scope.current++;setMessages([]);setQuestion('');setBusy(false);setError('');},[selection,article.id,user?.id]);
 useEffect(()=>()=>{controller.current?.abort();scope.current++;},[]);

 const ask=async(mode='ask',prompt=question)=>{
  setError('');
  if(!access.data?.pro||!access.data.configured||busy)return;
  if(!(access.data?.credits?.remaining>0)){setError('No AI credits remaining for this month.');return;}
  if(!selection){setError('Tap a paragraph or code snippet first.');return;}
  if(!prompt.trim())return;
  controller.current?.abort();const request=new AbortController();controller.current=request;const token=scope.current;setBusy(true);
  const last=messages.at(-1);
  try{const result=await api('/article-ai',{method:'POST',signal:request.signal,data:{articleId:article.id,selection,question:prompt,mode,...(last?{previous:{question:last.question.slice(0,400),answer:last.answer.slice(0,1000)}}:{})}});
   if(scope.current!==token||request.signal.aborted)return;
   setMessages(items=>[...items,{id:String(Date.now())+'-'+items.length,question:prompt,answer:result.answer,block:result.grounding.block}]);setQuestion('');
  }catch(e){if(!request.signal.aborted){setError(e.message);access.refresh();}}finally{access.refresh();if(scope.current===token)setBusy(false);}
 };
 const save=async(message,card=false)=>{try{const result=await act(card?aiCard(article,selection,message.question,message.answer):aiNote(article,selection,message.question,message.answer,'ai-'+article.id+'-'+message.id));setMessages(items=>items.map(m=>m.id===message.id?{...m,[card?'cardId':'noteId']:result.id}:m));}catch(e){setError(e.message);}};

  if (!open) return null;
  const pro = access.data?.pro;
  const disabled = busy || !selection || !access.data?.configured || !(access.data?.credits?.remaining > 0);
  return <Sheet title={pro ? 'Ask on selection' : 'Contextual AI'} onClose={onClose}>
    {access.loading && !access.data ? <Copy>Checking Pro access…</Copy> : access.error ? <Notice error>{access.error}</Notice> : <>
      <Surface>
        <Copy kind="label" tone="accent">Selected passage</Copy>
        <Copy selectable>{selection || 'Tap a paragraph or code snippet to choose context.'}</Copy>
        {!!selection && <Action compact onPress={() => { onClear(); onClose(); }}>Clear</Action>}
      </Surface>
      {!pro ? <>
        <Copy kind="title">Explain with AI (Pro)</Copy>
        <Copy>Ask about a passage, save explanations to your Vault and create revision flashcards.</Copy>
        <Copy tone="secondary">Contextual AI requires Pro access and available credits. Contact your administrator for access.</Copy>
        {!user && <Action primary onPress={() => { onClose(); navigation.navigate('SignIn'); }}>Sign in</Action>}
      </> : <>
        {!access.data.configured && <Notice>Cloudflare AI is not configured on this server.</Notice>}
        {messages.map(m => <Surface key={m.id}>
          <Copy kind="action">{m.question}</Copy>
          <Copy kind="label" tone="accent">{m.block ? 'Grounded in passage ' + m.block : 'Grounded in selection'}</Copy>
          <Copy selectable>{m.answer}</Copy>
          <View style={s.wrap}>
            <Action compact disabled={!!m.noteId} onPress={() => save(m)}>{m.noteId ? 'Saved to Vault' : 'Save to Vault'}</Action>
            <Action compact disabled={!!m.cardId} onPress={() => save(m, true)}>{m.cardId ? 'In Smart Revision' : 'Turn into drill'}</Action>
          </View>
        </Surface>)}
        {busy ? <>
          <Copy accessibilityRole="alert">Generating response…</Copy>
          <Action onPress={() => { controller.current?.abort(); setBusy(false); }}>Stop</Action>
        </> : <View style={s.wrap}>
          <Action compact disabled={disabled} onPress={() => ask('explain', 'Explain this passage in simple terms.')}>Explain simply</Action>
          <Action compact disabled={disabled} onPress={() => ask('quiz', 'Quiz me on this passage.')}>Quiz me</Action>
        </View>}
        <Field label="Ask about the selected passage" placeholder={messages.length ? 'Ask a follow-up…' : 'Ask a question…'}
          value={question} onChangeText={setQuestion} maxLength={1000} onSubmitEditing={() => ask()} />
        <Action primary disabled={disabled || !question.trim()} onPress={() => ask()}>Send question</Action>
      </>}
    </>}
    {!!error && <Notice error>{error}</Notice>}
    <CreditBalance credits={access.data?.credits} />
    <Action onPress={access.refresh}>Refresh credits</Action>
  </Sheet>;
}
