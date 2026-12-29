import React from 'react';
import { Copy, Surface } from './native-design';
import {useWorkspace,useRemote} from './state';
import {Card,Section,Body,Button,Notice} from './ui';
export function CreditBalance({credits}){
 return <Surface accessibilityLabel="AI credits">
   <Copy kind="action" tone="accent">{credits?.remaining ?? 0} credits remaining</Copy>
   <Copy kind="small">Total {credits?.total ?? 0} · Used {credits?.used ?? 0}</Copy>
   <Copy kind="small" tone="secondary">1 credit per successful response · Resets {credits?.resetAt ? new Date(credits.resetAt).toLocaleDateString() : 'monthly'}</Copy>
 </Surface>;
}
export default function AICredits(){
 const {user}=useWorkspace(),remote=useRemote(user?'/article-ai/access':null);
 if(!user)return null;
 return <Card><Section title="AI credits"/><Body>{remote.loading&&!remote.data?'Loading AI credits…':remote.data?.pro?'Pro account':'Free account · AI requires Pro access'}</Body><CreditBalance credits={remote.data?.credits}/><Button variant="secondary" onPress={remote.refresh}>Refresh credits</Button>{remote.error&&<Notice error>{remote.error}</Notice>}</Card>;
}
