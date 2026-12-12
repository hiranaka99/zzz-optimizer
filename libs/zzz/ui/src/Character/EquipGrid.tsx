import { objKeyMap, objMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { DiscIds } from '@genshin-optimizer/zzz/db'
import { useDiscs, useWengine } from '@genshin-optimizer/zzz/db-ui'
import { Box } from '@mui/material'
import { CompactDiscCard, DiscSetCardCompact } from '../Disc'
import { CompactWengineCard } from '../Wengine'

const emptyDiscs = objKeyMap(allDiscSlotKeys, () => undefined)
const DEFAULT_COLUMNS = { xs: 1, sm: 2, md: 3, lg: 4 } as const
export function EquipGrid({
  discIds = emptyDiscs,
  wengineId,
  onClick,
  columns = DEFAULT_COLUMNS,
}: {
  discIds?: DiscIds
  wengineId?: string
  onClick?: () => void
  columns?: Partial<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>>
}) {
  const discs = useDiscs(discIds)
  const wengine = useWengine(wengineId)
  const tracks = objMap(columns, (count) => `repeat(${count}, minmax(0, 1fr))`)
  // Stack the set bonuses under the W-Engine when the discs fit beside them.
  const setArea = objMap(columns, (count) => (count >= 3 ? '2 / 1' : 'auto'))
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: tracks,
      }}
    >
      <CompactWengineCard wengineId={wengine?.id} onClick={onClick} />
      <Box sx={{ gridArea: setArea }}>
        <DiscSetCardCompact discs={discs} />
      </Box>
      {Object.entries(discs).map(([slotKey, disc]) => (
        <CompactDiscCard
          key={slotKey}
          disc={disc}
          slotKey={slotKey}
          onClick={onClick}
        />
      ))}
    </Box>
  )
}
