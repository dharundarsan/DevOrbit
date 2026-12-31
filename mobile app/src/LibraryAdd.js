import { useEditorExit } from './SystemStates';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { DesignPage, Field, Select, Notice, Confirm, Row, useAction } from './ui';
import { Action, Copy, Surface, layout as s } from './native-design';
import { useWorkspace, useRemote } from './state';
import { apiConfigured, openLink } from './api';
import { safeURL } from '../../shared/model.js';
import { blankResource, resourceFormats, readingStatuses, resourceDraftItem, savedResourceImports, libraryResources } from '../../shared/learning-library.js';

export default function LibraryAdd({ navigation, route }) {
  const { state, user, act, pending, api } = useWorkspace();
  const id = route.params?.id;
  const resource = libraryResources(state).find(item => item.id === id);
  const repo = route.params?.repository;
  const [form, setForm] = useState(() => ({
    ...blankResource(), ...(repo && !id ? { title: repo.split('/')[1], author: repo.split('/')[0],
      type: 'Documentation', url: 'https://github.com/' + repo } : {}), ...resource, tags: resource?.tags?.join(', ') || '', chapters: resource?.chapters?.join(', ') || '',
  }));
  const [fetching, setFetching] = useState(false);
  const controller = useRef(null);
  const action = useAction();
  const editor = useEditorExit(navigation, form, form.title.trim() || 'this resource', action.busy);
  const { setError } = action;
  const remote = useRemote('/library/imports', { enabled: !!user && !id });
  const items = user ? remote.data?.items ?? [] : savedResourceImports(state);
  useEffect(() => () => controller.current?.abort(), []);
  const change = (key, value) => {
    if (key === 'url') {
      controller.current?.abort();
      setFetching(false);
    }
    setForm(current => ({ ...current, [key]: value }));
  };
  const save = () => action.run(async () => {
    if (!form.title.trim()) throw new Error('Enter a resource title.');
    if (form.url && !safeURL(form.url.trim())) throw new Error('Enter a valid HTTP or HTTPS link.');
    const bookmark = form.bookmark.trim();
    if (bookmark.endsWith('%') && !/^(100|[0-9]{1,2})%$/.test(bookmark)) throw new Error('Enter progress from 0% to 100%.');
    const item = { ...resourceDraftItem(form), bookmark, minutes: resource?.minutes ?? 0,
      chapters: resource?.chapters?.join(', ') === form.chapters ? resource.chapters : form.chapters.split(',').map(value => value.trim()).filter(Boolean) };
    await act({ type: 'resource', id, item });
    editor.finish();
  });
  const fetchDetails = async () => {
    if (!apiConfigured) return setError('Connect to the DevOrbit API to fetch details, or enter them yourself.');
    if (!safeURL(form.url.trim())) return setError('Enter a valid HTTP or HTTPS link.');
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setFetching(true);
    setError('');
    try {
      const data = await api('/library/metadata?url=' + encodeURIComponent(form.url.trim()), { signal: next.signal });
      if (!next.signal.aborted) setForm(current => {
        const updates = Object.entries(data).filter(([key, value]) =>
          ['title', 'author', 'type'].includes(key) && value && current[key] === form[key]);
        return { ...current, ...Object.fromEntries(updates) };
      });
    } catch (error) {
      if (!next.signal.aborted) setError(error.message);
    } finally {
      if (controller.current === next) setFetching(false);
    }
  };

  const field = (key, label, maxLength = 150, props) => <Field label={label} value={form[key] ?? ''}
    onChangeText={value => change(key, value)} maxLength={maxLength} {...props} />;
  return <DesignPage title={id ? 'Edit resource' : 'Add resource'} navigation={navigation} contentStyle={s.page}
    dock={<View style={s.stack}>
      {action.error && <Notice error>{action.error}</Notice>}
      <View style={s.wrap}>
        <Action disabled={action.busy} onPress={() => navigation.goBack()}>Cancel</Action>
        <Action primary style={{ flexGrow: 1 }} disabled={pending || action.busy || fetching} onPress={save}
          accessibilityLabel={id ? 'Save resource' : '+ Add to Learning Library'}>Save resource</Action>
      </View>
    </View>}>
    {editor.prompt}
    <View style={s.stack}>
      <Copy kind="label">Format</Copy>
      <View style={s.wrap}>{resourceFormats.map((format, index) => <Action key={format} compact
        accessibilityLabel={format} accessibilityState={{ selected: form.type === format }}
        primary={form.type === format} onPress={() => change('type', format)}>
        {['Book', 'Docs', 'Paper', 'Course'][index]}
      </Action>)}</View>
      {!resourceFormats.includes(form.type) && <Copy>Current format · {form.type}</Copy>}
    </View>
    <Surface>
      {field('title', 'Title')}
      {field('author', 'Author or source')}
      {field('url', 'Resource URL', 1000, { keyboardType: 'url', placeholder: 'https://' })}
      <View style={s.row}>
        <Copy kind="small" tone="secondary" style={s.grow}>Include https:// to fetch details or open the original.</Copy>
        <Action compact disabled={fetching || !form.url.trim()} onPress={fetchDetails}>{fetching ? 'Fetching…' : 'Fetch'}</Action>
      </View>
      <Select label="Reading status" items={Object.keys(readingStatuses)} value={form.status}
        format={key => readingStatuses[key]} onChange={value => change('status', value)} />
      {field('bookmark', 'Progress or bookmark', 150, { placeholder: '64% or Chapter 8' })}
      {field('length', 'Length', 100, { placeholder: '14 chapters' })}
      {field('tags', 'Topic tags', 1200, { placeholder: 'Storage, replication' })}
      {field('chapters', 'Chapters', 15200, { placeholder: 'Separate chapters with commas' })}
      {id && field('notes', 'Notes', 3000, { multiline: true })}
      {id && !!form.url && <Action icon="external" onPress={() => action.run(() => openLink(form.url))}>Open link</Action>}
    </Surface>
    {id && !id.startsWith('curated-') && <Confirm title="Delete resource" message="Remove this resource, its chapter entries and their synced Vault notes and revision cards?"
      onConfirm={async () => { await act({ type: 'resource-delete', id }); editor.finish(); }} />}
    {!id && <Surface>
      <Copy kind="title">Import from saved</Copy>
      {remote.loading && <Copy>Loading saved items…</Copy>}
      {!!remote.error && <><Notice error>{remote.error}</Notice><Action onPress={remote.refresh}>Retry</Action></>}
      {!remote.loading && !remote.error && !items.length && <Copy tone="secondary">Your saved Feed articles and GitHub repositories will appear here.</Copy>}
      {items.map(item => <Row key={item.id} title={'Import ' + item.title} description={[item.source, item.author].filter(Boolean).join(' · ')}
        onPress={() => {
          controller.current?.abort();
          setFetching(false);
          setForm({ ...blankResource(), chapters: '', title: item.title, author: item.author || '', url: item.url, type: item.type });
          setError('');
        }} />)}
    </Surface>}
  </DesignPage>;
}
