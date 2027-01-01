import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, FormControlLabel, Alert } from '@mui/material';
import { api, useApp } from '../ui.jsx';
import { useRecording } from './Voice.jsx';

// Only reviewed text is passed to the existing authenticated Mentor endpoint.
export function ReviewAI({ label, prompt, onResult, mode = 'Revision assistant', description }) {
  const { user, config } = useApp();
  const [approved, setApproved] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const recording = useRecording();
  const request = useRef();
  useEffect(() => {
    setApproved(null);
    setBusy(false);
    setError('');
    return () => request.current?.abort();
  }, [prompt, user?.id]);
  if (!user || !config?.mentor)
    return (
      <small>
        {label} requires a signed-in account with Cloudflare AI available. You can continue without AI.
      </small>
    );
  if (prompt.length > 6000)
    return <small>Shorten the text by {prompt.length - 6000} characters to use AI.</small>;
  async function submit() {
    if (busy || recording || approved !== prompt) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await api('/mentor', {
        method: 'POST',
        signal: controller.signal,
        data: { mode, prompt, consent: true },
      });
      if (controller.signal.aborted) return;
      if (!result.answer?.trim()) throw Error('No response. Try again.');
      onResult(result.answer.trim());
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="voice-ai">
      <FormControlLabel
        disabled={busy || recording}
        control={
          <Checkbox
            checked={approved === prompt}
            onChange={(e) => setApproved(e.target.checked ? prompt : null)}
          />
        }
        label={'Send ' + description + ' to Cloudflare Workers AI'}
      />
      <Button variant="outlined" disabled={approved !== prompt || recording || busy} onClick={submit}>
        {busy ? 'Working…' : label}
      </Button>
      {error && <Alert severity="warning">{error} Your text is still available.</Alert>}
    </div>
  );
}
