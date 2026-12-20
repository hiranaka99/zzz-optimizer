import { createSvgIcon } from '@mui/material'
import { cloneElement, type ReactElement, type SVGProps } from 'react'

// Share the artwork with full MUI icons. Inventory rows only need a
// decorative, text-sized SVG and can reuse the same element on every mount.
export function createStatIcon(
  glyph: ReactElement<SVGProps<SVGSVGElement>>,
  name: string
) {
  const props = {
    'aria-hidden': true,
    focusable: false,
    width: '1em',
    height: '1em',
    style: { verticalAlign: '-10%' },
  } as const
  const inline =
    glyph.type === 'svg' ? (
      cloneElement(glyph, props)
    ) : (
      <svg {...props} viewBox="0 0 24 24" fill="currentColor">
        {glyph}
      </svg>
    )
  return Object.assign(createSvgIcon(glyph, name), { inline })
}
