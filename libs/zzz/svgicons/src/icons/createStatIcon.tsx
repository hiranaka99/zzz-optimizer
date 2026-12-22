import { createSvgIcon, SvgIcon, type SvgIconProps } from '@mui/material'
import { cloneElement, type ReactElement, type SVGProps, useId } from 'react'

type Glyph = ReactElement<SVGProps<SVGSVGElement>>

const inlineProps = {
  'aria-hidden': true,
  focusable: false,
  width: '1em',
  height: '1em',
  style: { verticalAlign: '-10%' },
} as const

// Share the artwork with full MUI icons. Inventory rows only need a
// decorative, text-sized SVG and can reuse the same element on every mount.
export function createStatIcon(glyph: Glyph, name: string) {
  const inline =
    glyph.type === 'svg' ? (
      cloneElement(glyph, inlineProps)
    ) : (
      <svg {...inlineProps} viewBox="0 0 24 24" fill="currentColor">
        {glyph}
      </svg>
    )
  return Object.assign(createSvgIcon(glyph, name), { inline })
}

/**
 * An icon that paints with its own gradient. `url(#id)` finds the first copy in
 * the document, which paints nothing while that copy is hidden, so every
 * mounted icon needs an id of its own.
 */
export function createGradientIcon(draw: (id: string) => Glyph, name: string) {
  function Icon(props: SvgIconProps) {
    return (
      <SvgIcon data-testid={`${name}Icon`} {...props}>
        {draw(useId())}
      </SvgIcon>
    )
  }
  Icon.displayName = `${name}Icon`
  Icon.muiName = SvgIcon.muiName
  function InlineIcon() {
    return cloneElement(draw(useId()), inlineProps)
  }
  return Object.assign(Icon as typeof SvgIcon, { inline: <InlineIcon /> })
}
