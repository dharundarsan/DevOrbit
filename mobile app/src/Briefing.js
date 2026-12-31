import storage from '@react-native-async-storage/async-storage';
import { useBriefingSnapshot } from '../../shared/use-briefing.js';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRemote, useWorkspace } from './state';
import { briefingDefaults, selectBriefing } from '../../shared/briefing.js';
import { articleOptions } from '../../shared/feed.js';
import { Action, Badge, Copy, Surface, layout as s } from './native-design';
import { DesignPage, Field, Notice, Remote, ThemeSwitch, useAction } from './ui';
import { PushControl } from './SystemStates';
import { openLink } from './api';
import StoryContext from './StoryContext';

export function BriefingSettings() {
  const { state, config, act, user } = useWorkspace();
  const action = useAction();
  const [options, setOptions] = useState(state.preferences.briefing ?? briefingDefaults);
  const [topics, setTopics] = useState(options.topics.join(', '));
  const [saved, setSaved] = useState(false);
  const available = !!user && !!config?.briefingPush;
  function update(key, value) { setSaved(false); setOptions({ ...options, [key]: value }); }
  return <Surface>
    <Copy heading kind="title">Daily Tech Briefing</Copy>
    <Field label="Briefing topics" placeholder="React, .NET, AI" value={topics} onChangeText={text => { setTopics(text); setSaved(false); }} />
    <Copy kind="small" tone="secondary">Separate up to 12 topics with commas. Leave blank for all interests.</Copy>
    <View style={s.row}>
      <Copy style={s.grow}>Daily mobile notification</Copy>
      <ThemeSwitch accessibilityLabel="Daily mobile notification" value={options.enabled} disabled={!available && !options.enabled}
        onValueChange={value => update('enabled', value)} />
    </View>
    {!available && <Copy tone="secondary">Scheduled mobile delivery is unavailable. Your in-app briefing still works.</Copy>}
    {options.enabled && <>
      <Copy kind="small" tone="secondary">Use 24-hour time in {state.preferences.timezone}. Quiet hours and empty editions are skipped.</Copy>
      {[['time','Delivery time'],['quietStart','Quiet from'],['quietEnd','Quiet until']].map(([key,label]) =>
        <Field key={key} label={label} value={options[key]} maxLength={5} placeholder="HH:MM" onChangeText={value => update(key, value)} />)}
      {available && <PushControl disabled={action.busy} />}
    </>}
    <Action disabled={action.busy} onPress={() => action.run(async () => {
      await act({ type: 'briefing-preferences', ...options, topics: topics.split(',').map(t => t.trim()).filter(Boolean) });
      setSaved(true);
    })}>Save briefing preferences</Action>
    {saved && <Copy tone="success">Briefing preferences saved.</Copy>}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </Surface>;
}

export function BriefingScreen({ navigation }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const remote = useRemote('/feed/briefing', { enabled: useIsFocused(), interval: 15 * 60000 });
  const snapshot = useBriefingSnapshot(remote, storage);
  const { stories, suggestion, day, timezone } = selectBriefing(snapshot?.items ?? [], state);
  return <DesignPage title="Daily Tech Briefing" navigation={navigation} refresh={remote.refresh} refreshing={remote.loading} contentStyle={s.page}>
    <Copy tone="secondary">{day} · {timezone} · Last 24 hours</Copy>
    <Remote result={{ ...remote, data: snapshot }}>{data => <>
      {!!data.saved && <Notice>Offline · Showing saved headlines.</Notice>}
      {!!data.cached && <Notice>Some publishers are offline. Dates reflect the original posts.</Notice>}
      {!stories.length && <Copy>{data.unavailable ? 'Publishers are unavailable. Try refreshing later.' : 'No recent stories match your interests. Check back later or change your briefing topics in Settings.'}</Copy>}
      {stories.map(({ article, section, reason, stamp, older }, index) => {
        const release = article.contentType === 'release';
        const saved = state.articles[article.id]?.saved;
        return <Surface key={article.id} featured={!index}>
          <View style={s.wrap}><Badge>{section}</Badge><Copy kind="small" tone="secondary">{older && 'Earlier · '}{article.source} · {article.timestampKind === 'discussion' && 'Discussion · '}{stamp}</Copy></View>
          <Copy heading kind={index ? 'title' : 'headline'}>{article.title}</Copy>
          {!!reason && <Copy tone="accent">{reason}</Copy>}
          {!article.brief && !!article.description && <Copy>{article.description}</Copy>}
          <StoryContext article={article} navigation={navigation} state={state} />
          <View style={s.wrap}>
            {!release && <Action primary compact onPress={() => navigation.navigate('Article', { article })}>Read story</Action>}
            {!release && <Action compact disabled={action.busy} onPress={() => action.run(() => act({
              type: 'article', id: article.id, value: 'saved', enabled: !saved }, articleOptions(article)))}>{saved ? 'Saved' : 'Save'}</Action>}
            <Action compact onPress={() => action.run(() => openLink(article.url))}>{release ? 'View release' : 'Original source'}</Action>
          </View>
        </Surface>;
      })}
      {!!suggestion && <Surface><Copy kind="title">Learning focus</Copy><Copy>{suggestion}</Copy></Surface>}
    </>}</Remote>
    {!!action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}
