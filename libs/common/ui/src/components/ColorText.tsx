import type { Palette, PaletteColor } from '@mui/material'
import { styled } from '@mui/material'
import type { ComponentProps, HTMLAttributes } from 'react'

interface ColorTextProps extends HTMLAttributes<HTMLSpanElement> {
  color?: keyof Palette | string
  variant?: keyof PaletteColor
}

const StyledColorText = styled('span')<ColorTextProps>(
  ({ theme, color, variant = 'main' }) => {
    if (!color) return {}
    if (!(color in theme.palette)) return { color: color }
    const pc = theme.palette[color as keyof Palette] as PaletteColor
    const pcv = pc[variant]
    if (!pcv) return {}
    return { color: pcv }
  }
)

export function ColorText(props: ComponentProps<typeof StyledColorText>) {
  if (props.color || props.sx || props.as || props.theme)
    return <StyledColorText {...props} />
  const { variant, ...span } = props
  return <span {...span} />
}
