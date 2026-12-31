import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { Action, Copy, Surface, layout as s, useColors } from './native-design';
import { Button, DesignPage, Icon, IconButton, Notice, Row, Sheet, ThemeSwitch, useAction } from './ui';
import { disableRevisionPush, enableRevisionPush, useRevisionPushStatus } from './revision-push';
import { useWorkspace } from './state';

export function DiscardSheet({ onClose, onDiscard, children }) {
  return <Sheet title="Unsaved changes" onClose={onClose}>
    <View style={s.row}><Icon name="pen" /><Copy style={s.grow}>{children}</Copy></View>
    <Action primary onPress={onClose}>Keep editing</Action>
    <Button variant="danger" onPress={onDiscard}>Discard changes</Button>
  </Sheet>;
}

// A saved form must render once without the navigation guard before leaving.
export function useEditorExit(navigation, value, label, busy) {
  const initial = useRef(JSON.stringify(value));
  const [pending, setPending] = useState(null);
  const [exit, setExit] = useState(null);
  const dirty = initial.current !== JSON.stringify(value);
  usePreventRemove(!exit && (dirty || busy), ({ data }) => {
    if (!busy) setPending(data.action);
  });
  useEffect(() => { if (exit) exit(); }, [exit]);
  return {
    finish: (next = () => navigation.goBack()) => setExit(() => next),
    prompt: pending && <DiscardSheet onClose={() => setPending(null)} onDiscard={() => {
      setPending(null);
      navigation.dispatch(pending);
    }}>Leaving now will discard your edits to {label}.</DiscardSheet>,
  };
}

export function PushControl({ asSwitch = false, disabled = false }) {
  const { user, accountId, api } = useWorkspace();
  const owner = accountId ?? user?.id;
  const [enabled, setEnabled] = useRevisionPushStatus(owner);
  const [asking, setAsking] = useState(false);
  const [status, setStatus] = useState('');
  const action = useAction();
  const busy = disabled || action.busy;
  const change = next => action.run(async () => {
    setStatus('');
    await (next ? enableRevisionPush : disableRevisionPush)(api, owner);
    setEnabled(next);
    setAsking(false);
    setStatus(next ? 'Push enabled on this device.' : 'Push disabled on this device.');
  });
  function toggle() {
    setStatus('');
    action.setError('');
    if (enabled) change(false);
    else setAsking(true);
  }
  if (!owner) return <Notice icon="lock">Sign in to enable background push.</Notice>;
  return <>
    {asking ? <Surface>
      <Icon name="bell" size={28} />
      <Copy heading kind="headline">Enable study reminders?</Copy>
      <Copy tone="secondary">Allow DevOrbit to send enabled study, revision and briefing reminders to this device. You can turn them off in Settings.</Copy>
      <Action primary disabled={busy} onPress={() => change(true)}>{action.busy ? 'Enabling…' : 'Allow'}</Action>
      {Platform.OS !== 'web' && !!action.error && <Action disabled={busy} onPress={() => action.run(() => Linking.openSettings())}>Open device settings</Action>}
      <Action disabled={busy} onPress={() => { setAsking(false); action.setError(''); }}>Not now</Action>
    </Surface> : asSwitch ? <Row icon="bell" title="Mobile push" description="Study and revision reminders on this device"
      trailing={<ThemeSwitch accessibilityLabel="Mobile learning push" value={enabled} disabled={busy} onValueChange={toggle} />} />
      : <Action disabled={busy} onPress={toggle}>{enabled ? 'Disable push on this device' : 'Enable push on this device'}</Action>}
    {!!status && <Notice icon="done">{status}</Notice>}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </>;
}

export function SyncStatus({ children }) {
  const color = useColors();
  return <View style={s.row} accessibilityLiveRegion="polite">
    <ActivityIndicator color={color.accent} accessibilityLabel="Syncing" />
    <Copy style={s.grow} tone="secondary">{children}</Copy>
  </View>;
}

export function ExpiredSession() {
  const { accountId, refreshAccount, restartSignIn } = useWorkspace();
  const action = useAction();
  return <DesignPage title="DevOrbit" contentStyle={[s.page, { flexGrow: 1, justifyContent: 'center' }]}>
    <Surface>
      <Icon name="lock" size={36} />
      <Copy heading kind="headline">Your session expired</Copy>
      <Copy tone="secondary">Sign in again to access your account. Your saved progress stays in your account.</Copy>
      {!!accountId && <Copy>Retry first to keep open edits. Signing in again closes the current workspace.</Copy>}
      {!!action.error && <Notice error>{action.error}</Notice>}
      {!!accountId && <Action icon="repeat" disabled={action.busy} onPress={() => action.run(refreshAccount)}>Retry session</Action>}
      <Action primary disabled={action.busy} onPress={() => action.run(restartSignIn)}>Sign in again</Action>
    </Surface>
  </DesignPage>;
}

export function FeedbackBar() {
  const { feedback, setFeedback, act } = useWorkspace();
  const undo = useAction();
  const color = useColors();
  useEffect(() => {
    if (!feedback || undo.busy) return;
    const timer = setTimeout(() => setFeedback(null), feedback.undo ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [feedback, setFeedback, undo.busy]);
  if (!feedback) return null;
  return <Surface style={[s.row, { position: 'absolute', left: 16, right: 16, bottom: 96, paddingVertical: 4, borderColor: color.accent }]}>
    <Icon name="done" tint={color.success} />
    <Copy accessibilityLiveRegion="polite" style={s.grow}>{feedback.message}</Copy>
    {!!feedback.undo && <Action compact disabled={undo.busy} onPress={() => undo.run(async () => {
      try {
        await act(feedback.undo);
        setFeedback(current => current === feedback ? { message: 'Bookmark change undone' } : current);
      } catch {
        setFeedback(current => current === feedback ? { ...feedback, message: 'Couldn’t undo. Try again.' } : current);
      }
    })}>Undo</Action>}
    <IconButton name="close" label="Dismiss feedback" onPress={() => setFeedback(null)} />
  </Surface>;
}
