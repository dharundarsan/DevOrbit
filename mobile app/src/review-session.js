import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { addDays, localDay, reviewSchedule } from '../../shared/model.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { flashcardOverview, revisionInterval, revisionModes, revisionOverview, revisionProblem, revisionPrompt, revisionRatings, revisionSessionSize } from '../../shared/revision.js';
import { openLink } from './api';
import { useWorkspace } from './state';
import { DesignPage, Icon, Notice, Progress, Row, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';

export function reviewCounts(problems, cards) {
  return `${problems} problem${problems === 1 ? '' : 's'} · ${cards} flashcard${cards === 1 ? '' : 's'}`;
}

export function mixedEntries(data, all) {
  const first = data.round.entries;
  if (!all) return first;
  const seen = new Set(first.map(item => item.type + ':' + item.id));
  const rest = [];
  for (let i = 0; i < Math.max(data.problems.length, data.flashcards.length); i++) {
    for (const [type, item] of [['problem', data.problems[i]], ['card', data.flashcards[i]]]) {
      if (item && !seen.has(type + ':' + item.id)) rest.push({ type, id: item.id });
    }
  }
  return first.concat(rest);
}

function initialEntries(route, state, today) {
  const { entries, ids, cardIds = [] } = route.params ?? {};
  if (entries) return entries;
  if (route.name === 'ReviewSession') {
    const due = flashcardOverview(state.cards, today).due.map(card => card.id);
    return (ids ?? due).filter(id => due.includes(id)).map(id => ({ type: 'card', id }));
  }
  const problems = ids ?? revisionOverview(state, today).due.slice(0, revisionSessionSize).map(item => item.id);
  return [...problems.map(id => ({ type: 'problem', id })), ...cardIds.map(id => ({ type: 'card', id }))];
}

function Summary({ navigation, results, started, today, close }) {
  const { state } = useWorkspace();
  const [elapsed] = useState(() => Math.floor((Date.now() - started) / 1000));
  const remaining = dailyRevision(state, today);
  const problems = results.filter(item => item.type === 'problem').length;
  const good = results.filter(item => ['Good', 'Easy'].includes(item.rating)).length;
  const upcoming = new Map();
  const scheduled = [...revisionOverview(state, today).queue, ...flashcardOverview(state.cards, today).cards];
  for (const item of scheduled) if (item.due > today) upcoming.set(item.due, (upcoming.get(item.due) ?? 0) + 1);
  return <DesignPage title="Revision summary" navigation={navigation} contentStyle={s.page}>
    <Surface featured>
      <Icon name="done" size={34} />
      <Copy heading kind="display">{results.length ? 'Session complete' : 'No reviews due'}</Copy>
      <Copy>{reviewCounts(problems, results.length - problems)}</Copy>
      <Copy kind="mono" tone="secondary">Session time · {Math.floor(elapsed / 60)}m {elapsed % 60}s</Copy>
      {!!results.length && <Copy kind="title" tone="success">{Math.round(100 * good / results.length)}% Good or Easy</Copy>}
    </Surface>
    {remaining.total > 0 && <Surface>
      <Copy heading kind="title">{remaining.total} remaining in queue</Copy>
      <Copy>{reviewCounts(remaining.problems.length, remaining.flashcards.length)}</Copy>
      <Action primary onPress={() => navigation.replace('MixedQueue')}>Resume</Action>
    </Surface>}
    {!!upcoming.size && <Surface>
      <Copy heading kind="title">Upcoming reviews</Copy>
      {[...upcoming.keys()].sort().slice(0, 3).map(date => <Copy key={date}>
        {date === addDays(today, 1) ? 'Tomorrow' : date} · {upcoming.get(date)} due
      </Copy>)}
    </Surface>}
    <Action primary={!remaining.total} onPress={close}>Back to revision</Action>
  </DesignPage>;
}

export function ReviewSessionScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const today = localDay(useWorkspaceClock(), state.preferences.timezone);
  const [entries] = useState(() => initialEntries(route, state, today));
  const [started] = useState(Date.now);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState([]);
  const [mode, setMode] = useState(revisionModes[0]);
  const [revealed, setRevealed] = useState(false);
  const request = useRef(null);
  const action = useAction();
  const c = useColors();
  const close = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('ReviewHome');
  const entry = entries[index];
  if (!entry) return <Summary {...{ navigation, results, started, today, close }} />;
  const card = entry.type === 'card';
  const item = (card ? state.cards : state.revision?.items)?.find(row => row.id === entry.id);
  const ready = item && (card || item.status === 'queued') && item.due <= today;
  const saved = results.find(row => row.index === index);
  const prompt = !item ? null : card ? { question: item.front, answer: item.back } : revisionPrompt(item, mode);
  const linked = card && state.notes.find(note => note.id === item?.noteId);
  const external = !card && mode === 'Re-solve';
  const next = () => {
    setIndex(index + 1); setMode(revisionModes[0]); setRevealed(false);
    request.current = null; action.setError('');
  };
  const rate = rating => action.run(async () => {
    request.current ??= { type: card ? 'review' : 'revision-rate', id: item.id, rating,
      requestId: randomUUID(), ...(!card && { mode }) };
    const { state: updated } = await act(request.current);
    const due = (card ? updated.cards : updated.revision.items).find(row => row.id === item.id).due;
    setResults(rows => [...rows, { index, type: entry.type, rating, due }]);
  });
  const title = (card ? 'Card ' : 'Problem ') + (index + 1) + ' of ' + entries.length;
  const upcoming = entries[index + 1];
  return <DesignPage key={index} navigation={navigation} title={title} contentStyle={s.page}
    dock={ready && !saved && !revealed && !external &&
      <Action primary icon="watch" onPress={() => setRevealed(true)}>{card ? 'Reveal answer' : 'Reveal explanation'}</Action>}>
    <Progress value={(index + Number(!!saved)) * 100 / entries.length} label="Review progress" />
    {saved ? <Surface featured>
      <Icon name="done" size={32} />
      <Copy heading kind="headline">Review saved</Copy>
      <Copy>{saved.rating} · Next due {saved.due}</Copy>
      <Action primary icon="arrow" onPress={next}>{upcoming ? upcoming.type === 'card' ? 'Next card' : 'Next problem'
        : card ? 'Finish review' : 'Finish revision'}</Action>
    </Surface> : !ready ? <Surface>
      <Copy heading kind="title">This item is no longer due</Copy><Action onPress={next}>Continue</Action>
    </Surface> : <>
      {!card && <>
        <Copy heading kind="headline">{item.title}</Copy>
        <View style={s.wrap}>{revisionModes.map(label => <Action compact key={label} primary={label === mode}
          disabled={action.busy || !!request.current} onPress={() => { setMode(label); setRevealed(false); }}>{label}</Action>)}</View>
      </>}
      <Surface>
        <View style={s.wrap}><Badge>{item.topic || 'General'}</Badge></View>
        <Copy kind="mono" tone="accent">RECALL QUESTION</Copy>
        <Copy heading={card} kind="headline" selectable>{prompt.question}</Copy>
        {!revealed && !external && <Copy tone="secondary">Think through your answer before revealing the solution.</Copy>}
      </Surface>
      {external && <Action icon="external" onPress={() => action.run(() => openLink(state.practice[item.id]?.reflection?.url || revisionProblem(item.id).url))}>
        Open problem
      </Action>}
      {revealed && <Surface style={{ borderColor: c.success }}>
        <Copy kind="mono" tone="success">ANSWER & EXPLANATION</Copy>
        <Copy selectable>{prompt.answer}</Copy>
        {!!linked?.example && <Copy selectable kind="mono" style={{ backgroundColor: c.panel, padding: 12 }}>{linked.example}</Copy>}
        {linked && <Row icon="pen" title="Open linked note" description={linked.title} onPress={() => navigation.navigate('Note', { id: linked.id })} />}
        {!card && <Action onPress={() => setRevealed(false)}>Hide explanation</Action>}
      </Surface>}
      {(revealed || external) && <View style={s.stack}>
        <Copy heading kind="title">Confidence rating</Copy>
        <Copy kind="small" tone="secondary">Choose a rating to save your next review date.</Copy>
        <View style={s.wrap}>{revisionRatings.map(rating => {
          const due = card ? reviewSchedule(item.stage, rating, today).due : addDays(today, revisionInterval(rating, item.history));
          const tone = { Again: 'danger', Hard: 'text', Good: 'accent', Easy: 'success' }[rating];
          return <Tap key={rating} accessibilityLabel={rating} accessibilityHint={'Schedule for ' + due}
            disabled={action.busy || !!request.current && request.current.rating !== rating}
            style={{ flexBasis: '45%', flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: c.edge, backgroundColor: c.panel, padding: 10 }}
            onPress={() => rate(rating)}>
            <Copy kind="action" tone={tone}>{rating}</Copy>
            <Copy kind="small" tone="secondary">{due === addDays(today, 1) ? 'Tomorrow' : due}</Copy>
          </Tap>;
        })}</View>
      </View>}
      {action.error && <Notice error>{action.error}</Notice>}
    </>}
  </DesignPage>;
}
