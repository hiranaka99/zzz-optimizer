import { type StatKey, statKeyTextMap } from '@genshin-optimizer/zzz/consts'
import { StatIcon } from '@genshin-optimizer/zzz/svgicons/stat'
import { Tooltip, Typography } from '@mui/material'

/**
 * The visible name for a `NamedStatIcon`, once the nearest container
 * (`containerType: 'inline-size'`) is wide enough for it.
 */
export function WideStatName({ statKey }: { statKey: StatKey }) {
  return (
    <Typography
      // The icon already names the stat for screen readers
      aria-hidden
      component="span"
      variant="body2"
      noWrap
      sx={{
        display: 'none',
        color: 'text.secondary',
        '@container (min-width: 200px)': { display: 'block' },
      }}
    >
      {statKeyTextMap[statKey] ?? statKey}
    </Typography>
  )
}

/** A stat icon that stands in for the stat's name next to a value. */
export function NamedStatIcon({ statKey }: { statKey: StatKey }) {
  const name = statKeyTextMap[statKey] ?? statKey
  return (
    <Tooltip title={name} placement="top" arrow>
      {/* Names the icon for screen readers, and catches the pointer above the
          highlight that covers the row. */}
      <span
        role="img"
        aria-label={name}
        style={{ display: 'inline-flex', position: 'relative', zIndex: 1 }}
      >
        <StatIcon statKey={statKey} />
      </span>
    </Tooltip>
  )
}
