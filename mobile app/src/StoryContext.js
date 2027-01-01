import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Action, Copy, Surface, Tap } from './native-design';
import { storyDetails, coverageLabel, sourceCredit } from '../../shared/story.js';
import { storyDate } from '../../shared/feed.js';

export function Credit({ article }) {
  const credit = sourceCredit(article);
  if (!credit) return null;
  return <Copy kind="small" tone="secondary">{credit.label}
    {!!credit.license && <Copy kind="small" tone="accent" accessibilityRole="link"
      onPress={() => Linking.openURL(credit.license)}> · CC BY 4.0</Copy>}
  </Copy>;
}

export default function StoryContext({ article, state, navigation, reader = false }) {
  const [open, setOpen] = useState(false);
  const { related, brief, match } = storyDetails(article, state);
  if (!related.length && !brief && !match) return <Credit article={article} />;
  return <View style={{ gap: 8 }}>
    <Credit article={article} />
    {!!match && <Copy kind="small" tone="accent">{match}</Copy>}
    {!!brief && <Surface featured style={{ gap: 6 }}>
      <Copy kind="label" tone="accent">AI-selected excerpt · {brief.publisher}</Copy>
      <Copy>{brief.summary}</Copy>
      {reader && <>
        <Copy kind="small" tone="secondary">{[brief.category, ...brief.tags].join(' · ')}</Copy>
        <Copy kind="action">Why it matters</Copy>
        <Copy>{brief.developerImpact}</Copy>
        <Copy kind="action">Try this</Copy>
        <Copy>{brief.learningSuggestion}</Copy>
        <Copy kind="small" tone="secondary">Selected with {brief.provider} · Check the original for context.</Copy>
      </>}
    </Surface>}
    {!!related.length && (reader ? <Copy kind="action">Related coverage</Copy> :
      <Action compact accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>Related coverage ({related.length})</Action>)}
    {(open || reader) && related.map(row => <Tap key={row.id} accessibilityLabel={'Read coverage: ' + row.title}
      style={{ alignItems: 'stretch', gap: 4 }} onPress={() => navigation.push('Article', { article: row })}>
      <Copy kind="small" tone="secondary">{coverageLabel(row)} · {storyDate(row)}</Copy>
      <Copy kind="action" tone="accent">{row.title}</Copy>
      <Credit article={row} />
    </Tap>)}
  </View>;
}
