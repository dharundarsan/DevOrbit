import React,{useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,Pressable,Modal,ScrollView,KeyboardAvoidingView,Platform,AppState} from 'react-native';
import {Sparkles,X,ArrowUp,Lock} from 'lucide-react-native';
import {useWorkspace,useRemote} from './state';
import {CreditBalance} from './AICredits';
import {aiNote,aiCard} from '../../shared/contextual-ai.js';
const ink='#e7e0ed',muted='#cbc3d7',primary='#d0bcff';
const text={fontFamily:'Geist',fontSize:12,lineHeight:17,color:ink};
const box={padding:12,borderWidth:1,borderColor:'#494454',borderRadius:8,backgroundColor:'#211e27',gap:8};
export default function ContextualAI({article,selection,onClear,navigation}){
 const {user,api,act}=useWorkspace(),access=useRemote('/article-ai/access');
 const [open,setOpen]=useState(false),[question,setQuestion]=useState(''),[messages,setMessages]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const controller=useRef(null),scope=useRef(0);
 useEffect(()=>{if(open)access.refresh();},[open,user?.id]);
 useEffect(()=>{const listener=AppState.addEventListener('change',status=>{if(status==='active'&&open)access.refresh();});return()=>listener.remove();},[open]);
 useEffect(()=>{controller.current?.abort();scope.current++;setMessages([]);setQuestion('');setBusy(false);setError('');},[selection,article.id]);
 useEffect(()=>()=>{controller.current?.abort();scope.current++;},[]);
 const button=(label,press,bright=false,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{disabled}} onPress={press} style={{paddingVertical:7,paddingHorizontal:10,backgroundColor:bright?primary:'#211e27',borderWidth:1,borderColor:'#494454',borderRadius:8,opacity:disabled?.5:1,alignItems:'center'}}><Text style={[text,{fontSize:11,color:bright?'#3c0091':ink}]}>{label}</Text></Pressable>;
 const ask=async(mode='ask',prompt=question)=>{
  setOpen(true);setError('');
  if(!access.data?.pro||busy)return;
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
 const close=()=>{controller.current?.abort();setBusy(false);setOpen(false);};
 const highlight=async()=>{try{await act(aiNote(article,selection,'',''));setError('Highlight saved to Vault.');}catch(e){setError(e.message);}setOpen(true);};
 return <>
 {!open&&<View style={{position:'absolute',right:12,bottom:150,zIndex:20}}>{button('✧ Ask AI',()=>setOpen(true),true)}</View>}
 {!!selection&&!open&&<View style={{position:'absolute',bottom:106,left:16,right:16,zIndex:25,flexDirection:'row',gap:4,padding:4,borderRadius:12,borderWidth:1,borderColor:'#958ea0',backgroundColor:'#37333d'}}>{button(access.data?.pro?'Ask AI':'Ask AI · PRO',()=>setOpen(true),true)}{access.data?.pro?<>{button('Explain',()=>ask('explain','Explain the selected passage with a simple example.'))}{button('Quiz',()=>ask('quiz','Quiz me on this passage.'))}</>:button('Save highlight',highlight)}</View>}
 <Modal visible={open} transparent animationType="slide" onRequestClose={close}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end',backgroundColor:'#0f0d1555'}}>
 <Pressable accessibilityRole="button" accessibilityLabel="Dismiss AI panel" onPress={close} style={{flex:1}}/>
 <View accessibilityViewIsModal style={{maxHeight:'72%',backgroundColor:'#1d1a23',borderWidth:1,borderColor:'#6f6187',borderTopLeftRadius:16,borderTopRightRadius:16,padding:16,gap:16,paddingBottom:28}}>
 <View style={{width:48,height:4,alignSelf:'center',backgroundColor:'#494454',borderRadius:8}}/>
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}>{access.data?.pro?<Sparkles size={16} color={primary}/>:<Lock size={16} color={primary}/>}<Text accessibilityRole="header" style={{fontFamily:'SpaceGrotesk',fontSize:16,color:ink,flex:1}}>{access.data?.pro?'Ask on selection':'Unlock Contextual AI'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close AI panel" onPress={close}><X size={18} color={muted}/></Pressable></View>
 <CreditBalance credits={access.data?.credits}/>
 {button('Refresh credits',access.refresh)}
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16}}>
 {access.loading&&!access.data?<Text style={text}>Checking Pro access…</Text>:access.error?<Text style={text}>{access.error}</Text>:<><View style={box}><View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={[text,{color:primary,fontSize:11}]}>Selected passage</Text>{selection&&button('Clear',()=>{onClear();scope.current++;controller.current?.abort();})}</View><Text selectable style={[text,{borderLeftWidth:2,borderColor:primary,paddingLeft:10}]}>{selection||'Tap any paragraph or code snippet to choose context.'}</Text></View>
 {!access.data?.pro?<><Text style={text}>Ask context-locked questions, turn explanations into revision flashcards, and save article Q&amp;A to your Knowledge Vault.</Text><Text style={text}>Contextual AI requires a Pro account with available credits. Contact your administrator for access.</Text>{!user&&button('Sign in',()=>navigation.navigate('SignIn'))}</>:<>
 {!access.data.configured&&<Text style={text}>Cloudflare AI is not configured on this server.</Text>}
 {messages.map(m=><View key={m.id} style={{gap:12}}><Text style={[text,{alignSelf:'flex-end',padding:12,borderRadius:12,backgroundColor:'#513e7f',color:'#c3adf7',maxWidth:'90%'}]}>{m.question}</Text><View style={box}><Text style={[text,{color:primary,fontSize:11}]}>✧ DevOrbit AI · {m.block?'Grounded in passage '+m.block:'Grounded in selection'}</Text><Text selectable style={text}>{m.answer}</Text><View style={{flexDirection:'row',gap:8}}>{button(m.noteId?'Saved to Vault':'Save to Vault',()=>save(m),false,!!m.noteId)}{button(m.cardId?'In Smart Revision':'Turn into drill',()=>save(m,true),false,!!m.cardId)}</View></View></View>)}
 {busy?<View style={box}><Text accessibilityRole="alert" style={text}>Generating response…</Text>{button('Stop',()=>{controller.current?.abort();setBusy(false);})}</View>:<View style={{flexDirection:'row',gap:8}}>{button('Explain simply',()=>ask('explain','Explain this passage in simple terms.'),false,!selection||!access.data.configured||!(access.data.credits?.remaining>0))}{button('Quiz me',()=>ask('quiz','Quiz me on this passage.'),false,!selection||!access.data.configured||!(access.data.credits?.remaining>0))}</View>}
 </>}
 </>}
 {!!error&&<Text accessibilityRole="alert" style={[text,{color:'#ffb4ab'}]}>{error}</Text>}
 </ScrollView>
 {access.data?.pro&&<View style={{flexDirection:'row',gap:8}}><TextInput accessibilityLabel="Ask about the selected passage" placeholder={messages.length?'Ask a follow-up…':'Ask about the selected passage…'} placeholderTextColor="#958ea0" value={question} onChangeText={setQuestion} maxLength={1000} onSubmitEditing={()=>ask()} style={[box,text,{flex:1,paddingVertical:8}]}/>{button('↑',()=>ask(),true,busy||!selection||!question.trim()||!access.data.configured||!(access.data.credits?.remaining>0))}</View>}
 </View></KeyboardAvoidingView></Modal>
 </>;
}
