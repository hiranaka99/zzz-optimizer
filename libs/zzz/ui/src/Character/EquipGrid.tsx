import { objMap } from '@genshin-optimizer/common/util'
import type { DiscIds } from '@genshin-optimizer/zzz/db'
import { useDiscs, useWengine } from '@genshin-optimizer/zzz/db-ui'
import { Box } from '@mui/material'
import { CompactDiscCard, DiscSetCardCompact } from '../Disc'
import { CompactWengineCard } from '../Wengine'

const columns = { xs: 1, sm: 2, md: 3, lg: 4 }
const tracks = objMap(columns, (count) => `repeat(${count}, minmax(0, 1fr))`)
// Stack the set bonuses under the W-Engine when the discs fit beside them.
const setArea = objMap(columns, (count) => (count >= 3 ? '2 / 1' : 'auto'))

export function EquipGrid({
  discIds,
  wengineId,
}: {
  discIds: DiscIds
  wengineId?: string
}) {
  const discs = useDiscs(discIds)
  const wengine = useWengine(wengineId)
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: tracks,
      }}
    >
      <CompactWengineCard wengine={wengine} />
      <Box sx={{ gridArea: setArea }}>
        <DiscSetCardCompact discs={discs} />
      </Box>
      {Object.entries(discs).map(([slotKey, disc]) => (
        <CompactDiscCard key={slotKey} disc={disc} slotKey={slotKey} />
      ))}
    </Box>
  )
}
