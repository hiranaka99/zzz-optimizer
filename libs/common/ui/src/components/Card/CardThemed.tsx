import { Card, type CardProps, styled, type Theme } from '@mui/material'

const backgrounds = {
  light: 'contentLight',
  dark: 'contentDark',
  normal: 'contentNormal',
} as const

export type CardBackgroundColor = keyof typeof backgrounds

export function cardPalette(theme: Theme, bgt: CardBackgroundColor = 'normal') {
  return theme.palette[backgrounds[bgt]]
}

export const CardThemed = styled(Card, {
  shouldForwardProp: (prop) => prop !== 'bgt',
})<CardProps & { bgt?: CardBackgroundColor }>(({ theme, bgt }) => ({
  backgroundColor: cardPalette(theme, bgt)?.main,
}))
