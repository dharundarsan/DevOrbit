import { createTheme } from '@mui/material/styles';
const fontFamily = 'Geist, "Segoe UI", system-ui, sans-serif';
function workspaceTheme(mode, colors) {
  const light = mode === 'light';
  return createTheme({
    motion: { reducedMotion: 'system' },
    transitions: {
      duration: {
        shortest: 60, shorter: 75, short: 90, standard: 100,
        complex: 120, enteringScreen: 110, leavingScreen: 80
      },
      getAutoHeightDuration: height => height ? 100 : 0
    },
    palette: {
      mode,
      primary: {
        main: colors.accent
      },
      background: {
        default: colors.background,
        paper: colors.panel
      },
      text: {
        primary: colors.text,
        secondary: colors.muted
      },
      divider: colors.border,
      success: {
        main: light ? '#18674e' : '#75dfb4'
      },
      info: {
        main: light ? '#28588c' : '#91bdff'
      },
      warning: {
        main: light ? '#805114' : '#f1be7e'
      },
      error: {
        main: light ? '#a02f4c' : '#f69cae'
      },
      workspace: {
        sidebar: light ? '#ffffff' : '#0f0d15',
        subtle: light ? '#f0edf7' : '#20202c',
        accentBackground: light ? '#ede5fa' : '#302441',
        accentBorder: light ? '#d2bfea' : '#46355d'
      }
    },
    shape: {
      borderRadius: 8
    },
    typography: {
      fontFamily,
      htmlFontSize: 14,
      fontSize: 14,
      body1: {
        fontSize: 14,
        lineHeight: 1.5
      },
      button: {
        textTransform: 'none'
      }
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': {
            colorScheme: mode,
            fontSize: 14,
            '--bg': colors.background,
            '--sidebar': light ? '#fff' : '#0f0d15',
            '--panel': colors.panel,
            '--panel2': light ? '#f0edf7' : '#20202c',
            '--text': colors.text,
            '--muted': colors.muted,
            '--border': colors.border,
            '--accent': colors.accent,
            '--accent-solid': light ? '#6337a9' : '#b59afa',
            '--accent-bg': light ? '#ede5fa' : '#302441',
            '--accent-border': light ? '#d2bfea' : '#46355d',
            '--accent-hover': light ? '#e6daf8' : '#352849',
            '--green': light ? '#18674e' : '#75dfb4',
            '--blue': light ? '#28588c' : '#91bdff',
            '--amber': light ? '#805114' : '#f1be7e',
            '--red': light ? '#a02f4c' : '#f69cae',
            '--field': light ? '#fdfbff' : '#14131c',
            '--control-border': light ? '#91869f' : '#3d374a',
            '--shadow': light ? '#29194326' : '#0006',
            '--nav-width': '240px'
          },
          body: {
            minWidth: 320
          },
          '@keyframes theme-reveal': {
            from: { clipPath: 'circle(0px at var(--theme-origin))' },
            to: { clipPath: 'circle(var(--theme-radius) at var(--theme-origin))' }
          },
          ':root[data-theme-reveal] *': { transition: 'none !important' },
          ':root[data-theme-reveal]::view-transition-old(root), :root[data-theme-reveal]::view-transition-new(root)': {
            animation: 'none',
            mixBlendMode: 'normal'
          },
          '@media (prefers-reduced-motion: no-preference)': {
            ':root[data-theme-reveal]::view-transition-new(root)': {
              animation: 'theme-reveal 260ms cubic-bezier(0.22, 0.7, 0.35, 1) both'
            }
          },
          '@media (max-width: 1250px)': {
            ':root': {
              '--nav-width': '210px'
            }
          }
        }
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            backgroundImage: 'none'
          }
        }
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            backgroundImage: 'none'
          }
        }
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 7,
            '&.Mui-selected': {
              backgroundColor: light ? '#ede5fa' : '#302441',
              color: colors.accent
            }
          }
        }
      },
      MuiAlert: {
        styleOverrides: {
          message: {
            minWidth: 0
          }
        }
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
          size: "small"
        },
        styleOverrides: {
          root: {
            minWidth: 32,
            minHeight: 34,
            gap: 6,
            "@media(max-width:800px)": {
              minHeight: 44,
              minWidth: 44
            }
          }
        }
      },
      MuiButtonBase: {
        defaultProps: { disableTouchRipple: true },
        styleOverrides: {
          root: {
            '&.Mui-focusVisible': {
              outline: '2px solid ' + colors.accent,
              outlineOffset: 3
            }
          }
        }
      },
      MuiInputBase: {
        styleOverrides: {
          root: {
            minWidth: 0,
            "&[hidden]": {
              display: "none"
            }
          },
          input: {
            "&[type=file]": {
              width: "100%",
              fontSize: 12
            }
          }
        }
      },
      MuiFormControl: {
        styleOverrides: {
          root: {
            minWidth: 0
          }
        }
      },
      MuiIcon: {
        defaultProps: {
          baseClassName: 'material-symbols-outlined'
        },
        styleOverrides: {
          root: {
            fontFamily: 'Material Symbols Outlined',
            fontStyle: 'normal',
            lineHeight: 1,
            fontWeight: 400,
            letterSpacing: 'normal',
            textTransform: 'none',
            flexShrink: 0,
            verticalAlign: 'middle'
          }
        }
      },
      MuiIconButton: {
        defaultProps: {
          size: "small"
        },
        styleOverrides: {
          root: {
            minWidth: 40,
            minHeight: 40,
            "@media(max-width:800px)": {
              minWidth: 44,
              minHeight: 44
            }
          }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none'
          }
        }
      },
      MuiAccordion: {
        defaultProps: {
          disableGutters: true,
          elevation: 0,
          square: true
        },
        styleOverrides: {
          root: {
            backgroundColor: 'transparent',
            '&::before': {
              display: 'none'
            }
          }
        }
      },
      MuiAccordionSummary: {
        styleOverrides: {
          root: {
            paddingInline: 0
          },
          content: {
            gap: 8,
            alignItems: 'center'
          }
        }
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            minWidth: 32,
            minHeight: 34,
            gap: 6,
            "@media(max-width:800px)": {
              minHeight: 44,
              minWidth: 44
            }
          }
        }
      },
      MuiChip: {
        styleOverrides: {
          label: {
            paddingInline: 8
          }
        }
      },
      MuiCheckbox: {
        styleOverrides: {
          root: {
            minWidth: 32,
            minHeight: 32,
            "@media(max-width:800px)": {
              minWidth: 44,
              minHeight: 44
            }
          }
        }
      }
    }
  });
}
export const workspaceThemes = {
  dark: workspaceTheme('dark', {
    accent: '#c0aaff',
    background: '#101016',
    panel: '#191922',
    text: '#f1eff8',
    muted: '#a5a2b6',
    border: '#2b2a37'
  }),
  light: workspaceTheme('light', {
    accent: '#6238a6',
    background: '#f7f6fb',
    panel: '#ffffff',
    text: '#211932',
    muted: '#60566f',
    border: '#ddd7e8'
  })
};
