import { Box, Button, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useState } from 'react';
import { storyDetails, coverageLabel, sourceCredit } from '../shared/story.js';
import { storyDate } from '../shared/feed.js';

function Credit({ article }) {
  const credit = sourceCredit(article);
  if (!credit) return null;
  return <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
    <Link href={article.url} target="_blank" rel="noopener noreferrer">{credit.label}</Link>
    {credit.license && <> · <Link href={credit.license} target="_blank" rel="noopener noreferrer">CC BY 4.0</Link></>}
  </Typography>;
}

export default function Story({ article, state, reader = false }) {
  const [open, setOpen] = useState(false);
  const { related, brief, match } = storyDetails(article, state);
  if (!related.length && !brief && !match) return <Credit article={article} />;
  const expanded = reader || open;
  return <Box component="section" aria-label="Story context" sx={{ display: 'grid', gap: 1, my: 1.5, minWidth: 0, overflowWrap: 'anywhere' }}>
    <Credit article={article} />
    {match && <Typography variant="body2" color="primary">{match}</Typography>}
    {brief && <Box sx={{ p: 1.5, borderLeft: 3, borderColor: 'primary.main', bgcolor: 'action.hover', borderRadius: 1 }}>
      <Typography variant="caption" color="text.secondary">AI-selected excerpt · {brief.publisher}</Typography>
      <Typography variant="body2" component="div">{brief.summary}</Typography>
      {reader && <>
        <Typography variant="caption">{[brief.category, ...brief.tags].join(' · ')}</Typography>
        <Typography variant="subtitle2" sx={{ mt: 1 }}>Why it matters</Typography>
        <Typography variant="body2" component="div">{brief.developerImpact}</Typography>
        <Typography variant="subtitle2" sx={{ mt: 1 }}>Try this</Typography>
        <Typography variant="body2" component="div">{brief.learningSuggestion}</Typography>
        <Typography variant="caption" color="text.secondary">Selected with {brief.provider} · Check the original for context.</Typography>
      </>}
    </Box>}
    {!!related.length && (reader ? <Typography variant="subtitle2">Related coverage</Typography> :
      <Button size="small" sx={{ justifySelf: 'start' }} aria-expanded={open}
        onClick={() => setOpen(!open)}>Related coverage ({related.length})</Button>)}
    {expanded && related.map(row => <Box key={row.id} sx={{ display: 'grid', gap: 0.25 }}>
      <Typography variant="caption" color="text.secondary">{coverageLabel(row)} · {storyDate(row)}</Typography>
      <Link component={RouterLink} to={'/app/feed/' + row.id} state={{ article: row, fromFeed: true }}>{row.title}</Link>
      <Credit article={row} />
    </Box>)}
  </Box>;
}
