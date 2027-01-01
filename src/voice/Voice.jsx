import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  SvgIcon,
  LinearProgress,
  TextField,
} from '@mui/material';
import { languages, installed, mb, removePack, size } from './models.js';
import { recorder } from './recorder.js';
import './voice.css';

const subscribers = new Set();
const subscribe = (fn) => {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
};
let owner = null;
function lock(id) {
  owner = id;
  subscribers.forEach((fn) => fn());
}
export const useRecording = () => useSyncExternalStore(subscribe, () => !!owner);
export const Mic = () => (
  <SvgIcon aria-hidden="true">
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4"
    />
  </SvgIcon>
);
export const clock = (seconds) =>
  [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((n) => String(n).padStart(2, '0')).join(':');
function preference() {
  try {
    const code = localStorage.getItem('voice-language');
    if (Object.hasOwn(languages, code)) return code;
  } catch {}
  return 'en';
}
export function Voice({
  value = '',
  onChange,
  limit = 10000,
  disabled = false,
  label = 'Dictate',
  onDuration,
  stopLabel = 'Stop',
  language,
  onLanguage,
}) {
  const [code, setCode] = useState(language || preference);
  const [levels, setLevels] = useState(() => Array(18).fill(0));
  const [packs, setPacks] = useState([]);
  const [status, setStatus] = useState({});
  const [undo, setUndo] = useState(null);
  const [overflow, setOverflow] = useState('');
  const [manage, setManage] = useState(false);
  const run = useRef(null);
  const latest = useRef();
  const live = useRef(null);
  const locked = useRecording();
  const { phase, text, error, seconds = 0, total, loaded } = status;
  const selected = language || code;
  const [name, pack] = languages[selected];
  const needed = [pack, 'vad'].filter((k) => !packs.includes(k)).reduce((n, k) => n + size(k), 0);
  const active = ['listening', 'paused', 'processing'].includes(phase);
  const supported = !!(
    navigator.mediaDevices?.getUserMedia &&
    window.AudioWorkletNode &&
    window.caches &&
    window.DecompressionStream &&
    window.WebAssembly
  );
  latest.current = { value, onChange, onDuration };
  function reset() {
    run.current?.dispose();
    run.current = null;
    if (owner === run) lock(null);
  }
  function cancel() {
    if (status.text && !window.confirm('Discard unsaved dictation?')) return;
    reset();
    setStatus({});
  }
  useEffect(() => {
    function leave() {
      if (owner === run) {
        reset();
        setStatus((s) => ({ ...s, phase: 'done', error: 'Voice input interrupted. Review the text below.' }));
      }
    }
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      reset();
    };
  }, []);
  useEffect(() => {
    if (live.current) live.current.scrollTop = live.current.scrollHeight;
  }, [text]);
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() =>
      live.current?.parentElement.scrollIntoView({ block: 'nearest' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [active]);
  function update(change) {
    if (change.level != null) setLevels((old) => [...old.slice(1), change.level]);
    if (change.phase === 'done') {
      reset();
      const current = latest.current;
      if (change.text) {
        current.onDuration?.(change.seconds);
        const before = current.value;
        const next = before + (before && !/\s$/.test(before) ? ' ' : '') + change.text;
        if (next.length > limit) setOverflow(change.text);
        else {
          setUndo({ before, next });
          current.onChange(next);
        }
      }
      setStatus({ error: change.error });
    } else setStatus((s) => ({ ...s, ...change }));
  }
  async function open(choose = false) {
    if (owner) return;
    if (!supported)
      return setStatus({ error: 'Voice input is unavailable in this browser. Continue typing.' });
    lock(run);
    setManage(false);
    setStatus({ phase: 'setup' });
    try {
      const saved = await installed();
      if (owner !== run) return;
      setPacks(saved);
      if (!choose && saved.includes(pack) && saved.includes('vad')) download();
    } catch {
      update({ phase: 'done', error: 'Browser storage unavailable. Continue typing.' });
    }
  }
  function download() {
    try {
      localStorage.setItem('voice-language', selected);
    } catch {}
    setCode(selected);
    setLevels(Array(18).fill(0));
    run.current = recorder(selected, update);
    run.current.load();
  }
  const paused = phase === 'paused';
  return (
    <div className="voice">
      {active ? (
        <div className="voice-live" data-empty={!value}>
          <div className="voice-copy" dir="auto" ref={live}>
            {text || 'Speak naturally…'}
          </div>
          <div className="voice-row">
            <strong role="status" className={phase === 'listening' ? 'v-record' : ''}>
              {paused ? 'Paused' : phase === 'processing' ? 'Processing…' : 'Listening'}
            </strong>
            <code>{clock(seconds)}</code>
            <div className="voice-wave" aria-hidden="true">
              {levels.map((n, i) => (
                <i key={i} style={{ height: paused ? 3 : 3 + 22 * n }} />
              ))}
            </div>
            <span>{selected.toUpperCase()}</span>
            {phase !== 'processing' && (
              <>
                <Button onClick={() => run.current.pause(!paused)}>{paused ? 'Resume' : 'Pause'}</Button>
                <Button variant="contained" onClick={() => run.current.stop()}>
                  {stopLabel}
                </Button>
              </>
            )}
            <Button onClick={cancel}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="voice-row">
          <Button disabled={disabled || locked || !!overflow} onClick={() => open()} startIcon={<Mic />}>
            {label}
          </Button>
          <button
            className="voice-lang"
            type="button"
            disabled={disabled || locked}
            onClick={() => open(true)}
            aria-label={'Speaking language: ' + name}
          >
            {name} ▾
          </button>
          {undo?.next === value && (
            <Button
              disabled={locked || disabled}
              onClick={() => {
                onChange(undo.before);
                setUndo(null);
              }}
            >
              Undo dictation
            </Button>
          )}
        </div>
      )}
      {error && (
        <Alert severity="warning" onClose={() => setStatus({})}>
          {error}
        </Alert>
      )}
      {phase === 'done' && text && (
        <TextField
          multiline
          fullWidth
          label="Interrupted transcript"
          value={text}
          slotProps={{ input: { readOnly: true } }}
        />
      )}
      {overflow && (
        <div>
          <p>
            Character limit reached. Your original text is unchanged. Copy or edit this transcript before
            adding it.
          </p>
          <TextField
            fullWidth
            multiline
            value={overflow}
            onChange={(e) => setOverflow(e.target.value)}
            label="Remaining transcript"
          />
          <Button
            disabled={value.length + overflow.length + 1 > limit}
            onClick={() => {
              onChange((value ? value + ' ' : '') + overflow);
              setOverflow('');
            }}
          >
            Add text
          </Button>
          <Button onClick={() => setOverflow('')}>Dismiss</Button>
        </div>
      )}
      <Dialog
        open={!!phase && !active && phase !== 'done'}
        onClose={cancel}
        fullWidth
        maxWidth="xs"
        aria-labelledby="voice-title"
      >
        <DialogTitle id="voice-title">
          {phase === 'setup'
            ? 'Enable voice input'
            : phase === 'ready' || phase === 'permission'
              ? 'Allow microphone access'
              : 'Preparing voice input'}
        </DialogTitle>
        <DialogContent className="voice-panel">
          <p>Speech recognition runs on this device. Your audio stays here.</p>
          {phase === 'setup' && (
            <>
              <label>
                Speaking language
                <select
                  value={selected}
                  onChange={(e) => {
                    setCode(e.target.value);
                    onLanguage?.(e.target.value);
                  }}
                >
                  {Object.entries(languages).map(([key, [title, k]]) => (
                    <option key={key} value={key}>
                      {title} · {packs.includes(k) ? 'Downloaded' : mb(size(k))}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {needed
                  ? mb(needed) + ' to download for recognition and voice detection.'
                  : 'Language ready on this browser.'}{' '}
                Reused across DevOrbit.
              </p>
              {!!packs.length && (
                <Button onClick={() => setManage(!manage)}>
                  Manage downloaded languages · {mb(packs.reduce((n, k) => n + size(k), 0))}
                </Button>
              )}
              {manage &&
                packs
                  .filter((k) => k !== 'vad')
                  .map((k) => (
                    <div className="voice-row" key={k}>
                      {Object.keys(languages)
                        .filter((c) => languages[c][1] === k)
                        .join(', ')
                        .toUpperCase()}{' '}
                      · {mb(size(k))}
                      <Button
                        onClick={async () => {
                          try {
                            await removePack(k);
                            setPacks(await installed());
                          } catch {
                            update({ phase: 'done', error: 'Could not remove this pack.' });
                          }
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
            </>
          )}
          {['loading', 'preparing'].includes(phase) && (
            <div role="status">
              {phase === 'preparing'
                ? 'Loading speech engine…'
                : total
                  ? mb(loaded) + ' of ' + mb(total)
                  : 'Checking downloaded files…'}
              <LinearProgress
                variant={total ? 'determinate' : 'indeterminate'}
                value={total ? (100 * loaded) / total : 0}
              />
            </div>
          )}
          {phase === 'ready' && (
            <>
              <p>
                Start speaking in {name}. You can pause or stop at any time. Review the text before
                submitting.
              </p>
              <Button
                onClick={() => {
                  run.current.dispose();
                  setStatus({ phase: 'setup' });
                  installed()
                    .then(setPacks)
                    .catch(() => setPacks([]));
                }}
              >
                Change language
              </Button>
            </>
          )}
          {phase === 'permission' && <p>Allow microphone access in your browser to continue.</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel}>Cancel</Button>
          {phase === 'setup' && (
            <Button variant="contained" onClick={download}>
              {needed ? 'Download & enable' : 'Continue'}
            </Button>
          )}
          {phase === 'ready' && (
            <Button variant="contained" onClick={() => run.current.start()}>
              Start speaking
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </div>
  );
}
