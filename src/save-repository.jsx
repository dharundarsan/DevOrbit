import {useEffect,useRef} from 'react';
import {Button,Field,ErrorBox,useApp,useSubmit} from './ui.jsx';

export default function SaveRepository({ name, saved, pinned, collections, memberships, onClose }) {
  const { act, state } = useApp();
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  const save = useSubmit(async event => {
    const values = new FormData(event.currentTarget);
    const selected = values.getAll('collections');
    const newName = values.get('newCollection').trim();
    if (newName) selected.push(newName);
    const chosen = new Set(selected.map(label => label.toLowerCase()));
    const wasMember = new Set(memberships.map(label => label.toLowerCase()));
    const nextPinned = values.has('pinned');
    await act({
      type: 'repo', name, saved: true, note:String(values.get('note')||''),
      addCollections: selected.filter(label => !wasMember.has(label.toLowerCase())),
      removeCollections: memberships.filter(label => !chosen.has(label.toLowerCase())),
      ...(nextPinned !== pinned && { pinned: nextPinned }),
    }, { message: saved ? 'Saved repository updated.' : 'Repository saved.' });
    dialog.current?.close();
  });

  return <dialog ref={dialog} className="panel repo-save-dialog" aria-labelledby="repo-save-title" onClose={onClose}
    onCancel={event => { if (save.pending) event.preventDefault(); }}>
    <h2 id="repo-save-title">{saved ? 'Edit saved repository' : 'Save repository'}</h2>
    <p className="muted">{name}</p>
    <form className="form-stack" onSubmit={save.submit}>
      {collections.length > 0 && <fieldset><legend>Collections</legend>{collections.map(({ name: label }) =>
        <label className="checkbox-field" key={label}><input type="checkbox" name="collections" value={label} defaultChecked={memberships.includes(label)} /><span>{label}</span></label>
      )}</fieldset>}
      <Field label="Study note"><textarea name="note" maxLength={1000} defaultValue={state.repoStudyNotes?.find(item=>item.name.toLowerCase()===name.toLowerCase())?.note||''} placeholder="Architecture notes and what to study next…" /></Field>
      <Field label="New collection name"><input name="newCollection" maxLength={60} placeholder="e.g. System design" /></Field>
      <label className="checkbox-field"><input type="checkbox" name="pinned" defaultChecked={pinned} /> Pin repository</label>
      <ErrorBox error={save.error} />
      <div className="row">
        <Button kind="primary" disabled={save.pending}>{save.pending ? 'Saving…' : 'Save repository'}</Button>
        <Button type="button" disabled={save.pending} onClick={() => dialog.current.close()}>Cancel</Button>
      </div>
    </form>
  </dialog>;
}
