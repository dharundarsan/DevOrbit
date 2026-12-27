import { Dialog as MuiDialog, Alert, Box, Checkbox, FormControl, FormLabel, InputBase, Button as MuiButton, Typography } from '@mui/material';
import { useApp, useSubmit } from './ui.jsx';

export default function SaveRepository({ name, saved, pinned, collections, memberships, onClose }) {
  const { act, state } = useApp();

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
    onClose();
  });

  return <MuiDialog open disablePortal onClose={save.pending ? undefined : onClose} slotProps={{ paper: { className: "panel repo-save-dialog" } }} aria-labelledby="repo-save-title">
    <Typography component="h2" variant="inherit" id="repo-save-title">{saved ? 'Edit saved repository' : 'Save repository'}</Typography>
    <Typography component="p" variant="inherit" className="muted">{name}</Typography>
    <Box component="form" className="form-stack" onSubmit={save.submit}>
      {collections.length > 0 && <Box component="fieldset"><Box component="legend">Collections</Box>{collections.map(({ name: label }) =>
        <FormLabel component="label" className="checkbox-field" key={label}><Checkbox size="small" name="collections" value={label} defaultChecked={memberships.includes(label)} /><Box component="span">{label}</Box></FormLabel>
      )}</Box>}
      <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Study note"}</Typography><InputBase multiline name="note" defaultValue={state.repoStudyNotes?.find(item=>item.name.toLowerCase()===name.toLowerCase())?.note||''} placeholder="Architecture notes and what to study next…" slotProps={{ input: { "maxLength": 1000 } }} /></FormControl>
      <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"New collection name"}</Typography><InputBase name="newCollection" placeholder="e.g. System design" slotProps={{ input: { "maxLength": 60 } }} /></FormControl>
      <FormLabel component="label" className="checkbox-field"><Checkbox size="small" name="pinned" defaultChecked={pinned} /> Pin repository</FormLabel>
      {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}
      <Box className="row">
        <MuiButton variant="contained" className="button primary" type="submit" disabled={save.pending}>{save.pending ? 'Saving…' : 'Save repository'}</MuiButton>
        <MuiButton variant="outlined" className="button" type="button" disabled={save.pending} onClick={onClose}>Cancel</MuiButton>
      </Box>
    </Box>
  </MuiDialog>;
}
