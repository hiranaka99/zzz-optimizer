import { createTheme, type PaletteColor } from '@mui/material'

declare module '@mui/material/styles' {
  interface Palette extends SharedColors {}
  interface PaletteOptions extends Partial<SharedColors> {}
}

const defaultTheme = createTheme({
  palette: {
    tonalOffset: 0.1,
    mode: 'dark',
  },
})

function color(main: string): PaletteColor {
  return defaultTheme.palette.augmentColor({ color: { main } })
}

const sharedColors = {
  contentNormal: color('#1b263b'),
  contentDark: color('#172032'),
  contentLight: color('#2a364d'),
  brand500: color('#324599'),
  neutral100: color('#E9EBF5'),
  neutral200: color('#CBCFE1'),
  neutral300: color('#A2A6BB'),
  neutral400: color('#777B8E'),
  neutral700: color('#191C2B'),
  neutral800: color('#0C0F1A'),
  neutral900: color('#020515'),
}
type SharedColors = typeof sharedColors

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: color('#1e78c8'),
    secondary: color('#6c757d'),
    success: color('#46a046'),
    warning: color('#ffc107'),
    error: color('#c83c3c'),
    background: {
      default: '#0C1020',
      paper: '#0C1020',
    },
    info: color('#17a2b8'),
    text: {
      primary: 'rgba(255,255,255,0.9)',
    },
    ...sharedColors,
  },
  typography: {
    button: {
      textTransform: 'none',
    },
  },
  components: {
    MuiAppBar: {
      defaultProps: {
        enableColorOnDark: true,
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
    },
    MuiButton: {
      defaultProps: {
        variant: 'contained',
      },
    },
    MuiButtonGroup: {
      defaultProps: {
        variant: 'contained',
      },
    },
    MuiList: {
      styleOverrides: {
        root: {
          padding: 0,
          marginTop: defaultTheme.spacing(1),
          marginBottom: defaultTheme.spacing(1),
        },
      },
    },
    MuiTypography: {
      styleOverrides: {
        root: {
          '& ul': {
            margin: 0,
            paddingLeft: defaultTheme.spacing(3),
          },
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          [defaultTheme.breakpoints.down('sm')]: {
            padding: defaultTheme.spacing(1),
            '&:last-child': {
              paddingBottom: defaultTheme.spacing(1),
            },
          },
          [defaultTheme.breakpoints.up('sm')]: {
            '&:last-child': {
              paddingBottom: defaultTheme.spacing(2),
            },
          },
        },
      },
    },
    MuiPopper: {
      styleOverrides: {
        root: {
          '&:has(> div[style*="opacity: 0"])': {
            pointerEvents: 'none',
          },
        },
      },
    },
    MuiModal: {
      styleOverrides: {
        root: {
          '&:has(> div[style*="opacity: 0"])': {
            pointerEvents: 'none',
          },
        },
      },
    },
  },
})
