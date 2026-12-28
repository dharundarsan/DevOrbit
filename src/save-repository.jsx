import { Dialog as MuiDialog, Alert, Box, Checkbox, Button as MuiButton, Typography, TextField, FormControlLabel, FormControl, FormLabel } from '@mui/material';
import { useApp, useSubmit } from './ui.jsx';
export default function SaveRepository({
  name,
  saved,
  pinned,
  collections,
  memberships,
  onClose
}) {
  const {
    act,
    state
  } = useApp();
  const save = useSubmit(async event => {
    const values = new FormData(event.currentTarget);
    const selected = values.getAll('collections');
    const newName = values.get('newCollection').trim();
    if (newName) selected.push(newName);
    const chosen = new Set(selected.map(label => label.toLowerCase()));
    const wasMember = new Set(memberships.map(label => label.toLowerCase()));
    const nextPinned = values.has('pinned');
    await act({
      type: 'repo',
      name,
      saved: true,
      note: String(values.get('note') || ''),
      addCollections: selected.filter(label => !wasMember.has(label.toLowerCase())),
      removeCollections: memberships.filter(label => !chosen.has(label.toLowerCase())),
      ...(nextPinned !== pinned && {
        pinned: nextPinned
      })
    }, {
      message: saved ? 'Saved repository updated.' : 'Repository saved.'
    });
    onClose();
  });
  return <MuiDialog open disablePortal onClose={save.pending ? undefined : onClose} slotProps={{
    paper: {
      className: "panel repo-save-dialog"
    }
  }} aria-labelledby="repo-save-title">
    <Typography component="h2" variant="inherit" id="repo-save-title">{saved ? 'Edit saved repository' : 'Save repository'}</Typography>
    <Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>{name}</Typography>
    <Box component="form" onSubmit={save.submit} sx={{
      display: "grid",
      gap: 1.75
    }}>
      {collections.length > 0 && <FormControl component="fieldset"><FormLabel component="legend">Collections</FormLabel>{collections.map(({
          name: label
        }) => <FormControlLabel control={<Checkbox size="small" name="collections" value={label} defaultChecked={memberships.includes(label)} />} label={<><Box component="span">{label}</Box></>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} key={label} />)}</FormControl>}
      <TextField multiline name="note" defaultValue={state.repoStudyNotes?.find(item => item.name.toLowerCase() === name.toLowerCase())?.note || ''} placeholder="Architecture notes and what to study next…" slotProps={{
        htmlInput: {
          "maxLength": 1000,
          "aria-label": "Study note"
        }
      }} label={"Study note"} fullWidth size="small" sx={{
        minWidth: 0
      }} />
      <TextField name="newCollection" placeholder="e.g. System design" slotProps={{
        htmlInput: {
          "maxLength": 60,
          "aria-label": "New collection name"
        }
      }} label={"New collection name"} fullWidth size="small" sx={{
        minWidth: 0
      }} />
      <FormControlLabel control={<Checkbox size="small" name="pinned" defaultChecked={pinned} />} label={<> Pin repository</>} sx={{
        m: 0,
        gap: 1,
        alignItems: "center"
      }} />
      {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}
      <Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}>
        <MuiButton variant="contained" type="submit" disabled={save.pending}>{save.pending ? 'Saving…' : 'Save repository'}</MuiButton>
        <MuiButton variant="outlined" type="button" disabled={save.pending} onClick={onClose}>Cancel</MuiButton>
      </Box>
    </Box>
  </MuiDialog>;
}
