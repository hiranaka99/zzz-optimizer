import { statValueString } from '@genshin-optimizer/common/util'
import type { WengineSubStatKey } from '@genshin-optimizer/zzz/consts'
import { StatIcon } from '@genshin-optimizer/zzz/svgicons/stat'
import { Box, Typography } from '@mui/material'
import { StatDisplay } from '../Character/StatDisplay'

export function WengineSubstatDisplay({
  substatKey,
  substatValue,
  showStatName,
}: {
  substatKey: WengineSubStatKey
  substatValue: number
  showStatName?: boolean
}) {
  return (
    <Typography
      variant="subtitle2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontWeight: '500',
        fontSize: '1rem',
        gap: 1,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {showStatName ? (
          <StatDisplay statKey={substatKey} />
        ) : (
          <StatIcon statKey={substatKey} />
        )}
      </Box>
      <span>{statValueString(substatValue, substatKey)}</span>
    </Typography>
  )
}
