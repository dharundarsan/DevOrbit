import { Alert, Box, Button as MuiButton, Paper, Typography } from '@mui/material';
import { useApp, useRemote } from './ui.jsx';

export default function AICredits(){
 const {user}=useApp(),access=useRemote(user?'/article-ai/access':null);
 if(!user)return null;
 return <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">AI credits</Typography></Box>{access.loading&&!access.data?<Typography component="p" variant="inherit" role="status">Loading AI credits…</Typography>:<><Typography component="p" variant="inherit">{access.data?.pro?'Pro account':'Free account · AI requires Pro access'}</Typography><Box className="ca-credit-balance" aria-label="AI credits"><Typography component="strong" variant="inherit">{access.data?.credits?.remaining??0} credits remaining</Typography><Box component="span">Total: {access.data?.credits?.total??0} · Used: {access.data?.credits?.used??0}</Box><Typography component="small" variant="inherit">1 credit per successful response · Resets {access.data?.credits?.resetAt?new Date(access.data.credits.resetAt).toLocaleDateString():'monthly'}</Typography></Box></>}<MuiButton variant="outlined" className="button" type="submit" onClick={access.refresh}>Refresh credits</MuiButton>{access.error ? <Alert severity="error" className="error">{access.error}</Alert> : null}</Paper>;
}
