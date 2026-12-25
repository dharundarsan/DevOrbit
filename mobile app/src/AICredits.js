import React from 'react';
import {Text,View} from 'react-native';
import {useWorkspace,useRemote} from './state';
import {Card,Section,Body,Button,Notice} from './ui';
export function CreditBalance({credits}){
 return <View accessibilityLabel="AI credits" style={{padding:12,borderRadius:8,borderWidth:1,borderColor:'#494454',backgroundColor:'#211e27',gap:4}}><Text style={{fontFamily:'Geist',fontSize:13,color:'#d0bcff'}}>{credits?.remaining??0} credits remaining</Text><Text style={{fontFamily:'Geist',fontSize:12,color:'#e7e0ed'}}>Total: {credits?.total??0} · Used: {credits?.used??0}</Text><Text style={{fontFamily:'Geist',fontSize:11,color:'#cbc3d7'}}>1 credit per successful response · Resets {credits?.resetAt?new Date(credits.resetAt).toLocaleDateString():'monthly'}</Text></View>;
}
export default function AICredits(){
 const {user}=useWorkspace(),remote=useRemote(user?'/article-ai/access':null);
 if(!user)return null;
 return <Card><Section title="AI credits"/><Body>{remote.loading&&!remote.data?'Loading AI credits…':remote.data?.pro?'Pro account':'Free account · AI requires Pro access'}</Body><CreditBalance credits={remote.data?.credits}/><Button variant="secondary" onPress={remote.refresh}>Refresh credits</Button>{remote.error&&<Notice error>{remote.error}</Notice>}</Card>;
}
