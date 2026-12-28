import { theme as commonTheme } from '@genshin-optimizer/common/ui'
import { createTheme, type PaletteColor } from '@mui/material'

function color(main: string, light?: string): PaletteColor {
  return commonTheme.palette.augmentColor({
    color: { main, light, contrastText: '#fff' },
  })
}

const elementColors = {
  fire: color('#FF5623', '#FF4000'),
  ice: color('#95EAE9', '#22D7C1'),
  electric: color('#0177FF', '#009EFF'),
  frost: color('#719EF8'),
  physical: color('#EDCC2C', '#FFCB00'),
  ether: color('#FE427E', '#FF0068'),
  wind: color('#74a4ff'),
  lumiflux: color('#fe9ac9'),
}

const zzzColors = {
  contentZzz: color('#2B364D'),
  mindscapeActive: color('#22D7C1'),
  mindscapeInactive: color('#5D5D5D'),
  ...elementColors,
  rankS: color('#FF9100'),
  rankA: color('#E900FF'),
  rankB: color('#14a9fe'),
}

type ZzzColors = typeof zzzColors
type ElementColors = Record<keyof typeof elementColors, true>

declare module '@mui/material/styles' {
  interface Palette extends ZzzColors {}
  interface PaletteOptions extends Partial<ZzzColors> {}
}

declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides extends ElementColors {}
}

declare module '@mui/material/Chip' {
  interface ChipPropsColorOverrides extends ElementColors {}
}

declare module '@mui/material/InputBase' {
  interface InputBasePropsColorOverrides extends ElementColors {}
}

declare module '@mui/material/SvgIcon' {
  interface SvgIconPropsColorOverrides extends ElementColors {}
}

export const theme = createTheme({
  ...commonTheme,
  typography: {
    button: {
      textTransform: 'none',
    },
    fontFamily: '"Inter Variable", sans-serif',
  },
  palette: {
    ...commonTheme.palette,
    ...zzzColors,
  },
  shape: {
    borderRadius: 20,
  },
})
