import { createTheme } from '@mui/material/styles';

const fontFamily = 'Geist, "Segoe UI", system-ui, sans-serif';

function workspaceTheme(mode, colors) {
  const light = mode === 'light';
  const button = {
    minHeight: 35,
    padding: '7px 11px',
    fontSize: 12,
    lineHeight: 1.35,
    fontWeight: 650,
    borderRadius: 7,
    gap: 7,
    width: 'fit-content',
  };
  const input = {
    minHeight: 38,
    padding: '8px 10px',
    border: '1px solid ' + (light ? '#91869f' : '#3d374a'),
    borderRadius: 7,
    backgroundColor: light ? '#fdfbff' : '#14131c',
    color: colors.text,
    fontWeight: 450,
    maxWidth: '100%',
    boxSizing: 'border-box',
    '&:focus-visible': { outline: '2px solid ' + colors.accent, outlineOffset: 2 },
    '&::placeholder': { color: colors.muted, opacity: 1 },
  };
  return createTheme({
    palette: {
      mode,
      primary: { main: colors.accent },
      background: { default: colors.background, paper: colors.panel },
      text: { primary: colors.text, secondary: colors.muted },
      divider: colors.border,
    },
    shape: { borderRadius: 8 },
    typography: { fontFamily, button: { textTransform: 'none' } },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true, size: 'small' },
        styleOverrides: {
          root: {
            minWidth: 0,
            gap: 6,
            '&.button': button,
            '&.button.MuiButton-outlined': {
              backgroundColor: light ? '#f0edf7' : '#22212c',
              borderColor: colors.border,
              color: colors.text,
              '&:hover': { backgroundColor: light ? '#e6daf8' : '#302b40' },
            },
            '&.button.MuiButton-contained': {
              backgroundColor: light ? '#6337a9' : '#b89efb',
              color: light ? '#fff' : '#1c1330',
              '&:hover': { backgroundColor: light ? '#522b92' : '#d0bcff' },
            },
            '&.button.MuiButton-text': { color: colors.accent },
            '&.button.danger': { color: 'var(--red)' },
          },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            '&.Mui-focusVisible': { outline: '2px solid ' + colors.accent, outlineOffset: 3 },
          },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: {
            color: 'inherit',
            font: 'inherit',
            flex: '1 1 auto',
            minWidth: 0,
            '&[hidden]': { display: 'none' },
          },
          input: {
            font: 'inherit',
            '&:not([type=hidden]):not(.MuiNativeSelect-select)': input,
            '&[type=file]': { width: '100%', fontSize: 12 },
            '&.MuiInputBase-inputMultiline': { minHeight: 88 },
            '.search-field &': { backgroundColor: 'transparent', paddingInline: 0, border: 0 },
          },
        },
      },
      MuiNativeSelect: {
        styleOverrides: {
          select: { ...input, cursor: 'pointer', paddingRight: 30, '&:focus': { borderRadius: 7 } },
        },
      },
      MuiFormLabel: { styleOverrides: { root: { color: 'inherit', font: 'inherit' } } },
      MuiFormControl: { styleOverrides: { root: { color: 'inherit', minWidth: 0 } } },
      MuiIcon: {
        defaultProps: { baseClassName: 'material-symbols-outlined' },
        styleOverrides: { root: { fontFamily: 'Material Symbols Outlined', fontStyle: 'normal', fontWeight: 400, letterSpacing: 'normal', textTransform: 'none', flexShrink: 0, verticalAlign: 'middle' } },
      },
      MuiIconButton: { defaultProps: { size: 'small' } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiAccordion: {
        defaultProps: { disableGutters: true, elevation: 0, square: true },
        styleOverrides: { root: { backgroundColor: 'transparent', '&::before': { display: 'none' } } },
      },
      MuiAccordionSummary: { styleOverrides: { root: { paddingInline: 0 }, content: { gap: 8, alignItems: 'center' } } },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            minWidth: 0,
            gap: 6,
            '&.button': button,
            '&.tab': { padding: '6px 11px', borderRadius: 6, fontSize: 12, fontWeight: 620 },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            font: 'inherit',
            '&.badge': {
              height: 'auto', maxWidth: '100%', fontSize: 11, fontWeight: 620, lineHeight: 1.4,
              paddingBlock: 3, border: '1px solid ' + colors.border,
              color: colors.muted, backgroundColor: light ? '#f0edf7' : '#24212e',
            },
          },
          label: { paddingInline: 8 },
        },
      },
    },
  });
}

export const workspaceThemes = {
  dark: workspaceTheme('dark', {
    accent: '#c0aaff', background: '#101016', panel: '#191922', text: '#f1eff8',
    muted: '#a5a2b6', border: '#2b2a37',
  }),
  light: workspaceTheme('light', {
    accent: '#6238a6', background: '#f7f6fb', panel: '#ffffff', text: '#211932',
    muted: '#60566f', border: '#ddd7e8',
  }),
};
