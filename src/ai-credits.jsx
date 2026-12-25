import {useApp,useRemote,Panel,SectionTitle,Button,ErrorBox} from './ui.jsx';
export function CreditBalance({credits}){
 return <div className="ca-credit-balance" aria-label="AI credits"><strong>{credits?.remaining??0} credits remaining</strong><span>Total: {credits?.total??0} · Used: {credits?.used??0}</span><small>1 credit per successful response · Resets {credits?.resetAt?new Date(credits.resetAt).toLocaleDateString():'monthly'}</small></div>;
}
export default function AICredits(){
 const {user}=useApp(),access=useRemote(user?'/article-ai/access':null);
 if(!user)return null;
 return <Panel><SectionTitle>AI credits</SectionTitle>{access.loading&&!access.data?<p role="status">Loading AI credits…</p>:<><p>{access.data?.pro?'Pro account':'Free account · AI requires Pro access'}</p><CreditBalance credits={access.data?.credits}/></>}<Button onClick={access.refresh}>Refresh credits</Button><ErrorBox error={access.error}/></Panel>;
}
