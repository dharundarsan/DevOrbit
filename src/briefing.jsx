import { useBriefingSnapshot } from '../shared/use-briefing.js';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Chip, Link, Paper, Switch, FormControlLabel, TextField, Typography } from '@mui/material';
import { useApp, useRemote, useSubmit } from './ui.jsx';
import { briefingDefaults, selectBriefing } from '../shared/briefing.js';
import { articleOptions } from '../shared/feed.js';
import Story from './story.jsx';

const storage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };

export function BriefingSettings() {
  const { state, user, config, act } = useApp();
  const [options, setOptions] = useState(state.preferences.briefing ?? briefingDefaults);
  const [topics, setTopics] = useState(options.topics.join(', '));
  const available = Boolean(user && config?.briefingPush);
  const form = useSubmit(() => act({ type: 'briefing-preferences', ...options,
    topics: topics.split(',').map(t => t.trim()).filter(Boolean) }, { message: 'Briefing preferences saved.' }));
  return <Paper component="form" onSubmit={form.submit} variant="outlined" sx={{ p: 2.5, display: 'grid', gap: 2 }}>
    <Typography variant="h6">Daily Tech Briefing</Typography>
    <TextField label="Briefing topics" size="small" value={topics} onChange={e => setTopics(e.target.value)}
      helperText="Separate up to 12 topics with commas. Leave blank for all interests." />
    <FormControlLabel control={<Switch checked={options.enabled} disabled={!available && !options.enabled}
      onChange={e => setOptions({ ...options, enabled: e.target.checked })} />} label="Daily mobile notification" />
    <Typography variant="body2" color="text.secondary">{available
      ? 'Enable push on your phone. Delivery uses ' + state.preferences.timezone + ' and skips quiet hours and empty editions.'
      : 'Scheduled mobile delivery is unavailable. You can still read your briefing here.'}</Typography>
    {(options.enabled || available) && <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      {[['time','Delivery time'],['quietStart','Quiet from'],['quietEnd','Quiet until']].map(([key,label]) =>
        <TextField key={key} type="time" size="small" required label={label} value={options[key]}
          onChange={e => setOptions({ ...options, [key]: e.target.value })} />)}
    </Box>}
    {form.error && <Alert severity="error">{form.error}</Alert>}
    <Button type="submit" variant="outlined" disabled={form.pending}>Save briefing preferences</Button>
  </Paper>;
}

export default function Briefing() {
  const { state, simple, pending } = useApp();
  const remote = useRemote('/feed/briefing', { poll: 15 * 60000 });
  const snapshot = useBriefingSnapshot(remote, storage);
  const { stories, suggestion, day, timezone } = selectBriefing(snapshot?.items ?? [], state);
  const queue = stories.map(row => row.article).filter(item => item.contentType !== 'release');
  return <Box sx={{ maxWidth: 850, mx: 'auto', display: 'grid', gap: 2, overflowWrap: 'anywhere' }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
      <Button component={RouterLink} to="/app/feed">← Tech Feed</Button>
      <Button onClick={remote.refresh} disabled={remote.loading}>Refresh</Button>
    </Box>
    <Box><Typography component="h1" variant="h4">Daily Tech Briefing</Typography>
      <Typography color="text.secondary">{day} · {timezone} · Last 24 hours</Typography></Box>
    {remote.loading && <Typography role="status">Checking for updates…</Typography>}
    {remote.error && <Alert severity="error">{remote.error}</Alert>}
    {snapshot?.saved && <Alert severity="info">Offline · Showing saved headlines.</Alert>}
    {snapshot?.cached && <Alert severity="info">Some publishers are offline. Dates reflect the original posts.</Alert>}
    {!remote.loading && !remote.error && !stories.length && <Paper variant="outlined" sx={{ p: 3 }}>
      {remote.data?.unavailable ? 'Publishers are unavailable. Try refreshing later.' : 'No recent stories match your interests. Check back later or change your briefing topics in Settings.'}
    </Paper>}
    {stories.map(({ article, stamp, section, reason, older }, index) => {
      const release = article.contentType === 'release';
      const saved = state.articles[article.id]?.saved;
      return <Paper key={article.id} variant="outlined" component="article" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0,
        borderColor: index === 0 ? 'primary.main' : 'divider', display: 'grid', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Chip size="small" label={section} color={index ? 'default' : 'primary'} />
          <Typography variant="caption">{older && 'Earlier · '}{article.source} · {article.timestampKind === 'discussion' && 'Discussion · '}{stamp}</Typography>
        </Box>
        <Typography component="h2" variant={index ? 'h6' : 'h5'}>{article.title}</Typography>
        {reason && <Typography color="primary" variant="body2">{reason}</Typography>}
        {!article.brief && article.description && <Typography>{article.description}</Typography>}
        <Story article={article} state={state} />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {!release && <Button variant="contained" component={RouterLink} to={'/app/feed/' + article.id} state={{ article, queue, fromFeed: true }}>Read story</Button>}
          {!release && <Button disabled={pending} onClick={() => simple({ type: 'article', id: article.id,
            value: 'saved', enabled: !saved }, articleOptions(article))}>{saved ? 'Saved' : 'Save'}</Button>}
          <Link target="_blank" rel="noopener noreferrer" href={article.url}>{release ? 'View release' : 'Original source'} ↗</Link>
        </Box>
      </Paper>;
    })}
    {suggestion && <Box><Typography variant="h6">Learning focus</Typography><Typography>{suggestion}</Typography></Box>}
  </Box>;
}
