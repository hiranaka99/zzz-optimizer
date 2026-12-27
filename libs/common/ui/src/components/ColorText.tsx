import type { Palette, PaletteColor, Theme } from '@mui/material'
import { getContrastRatio, lighten, styled } from '@mui/material'
import type { ComponentProps } from 'react'

/**
 * Game text sets its own hex colours, some too dark to read on the lightest
 * card. Those keep their hue and are tinted up to 4.5:1.
 */
function readable(theme: Theme, color: string) {
  const background = theme.palette.contentLight?.main
  if (!background || !/^#[\da-f]{6}$/i.test(color)) return color
  let tint = 0
  while (tint < 0.6 && getContrastRatio(lighten(color, tint), background) < 4.5)
    tint += 0.05
  return tint ? lighten(color, tint) : color
}

const StyledColorText = styled('span')(({ theme, color }) => {
  if (!color) return {}
  if (!(color in theme.palette)) return { color: readable(theme, color) }
  const pc = theme.palette[color as keyof Palette] as PaletteColor
  return { color: pc.main }
})

export function ColorText(props: ComponentProps<typeof StyledColorText>) {
  if (props.color || props.sx || props.as || props.theme)
    // Lets a filled button drop a colour that is unreadable on its fill
    return <StyledColorText data-color-text="" {...props} />
  return <span {...props} />
}
