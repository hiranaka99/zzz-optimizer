import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  CharacterContext,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CompactDiscCard,
  CompactWengineCard,
  DiscSetCardCompact,
} from '@genshin-optimizer/zzz/ui'
import { Box } from '@mui/material'
import { useContext } from 'react'

const emptyDiscs = objKeyMap(allDiscSlotKeys, () => undefined)

/**
 * The W-Engine, the set bonuses and the six discs as eight equal tiles. The
 * column count follows the section's own width (1, 2, 4 or 8, all divisors
 * of eight) so the last row is always full.
 */
export function EquippedGrid({ onClick }: { onClick?: () => void }) {
  const character = useContext(CharacterContext)
  const discs = useDiscs(character?.equippedDiscs ?? emptyDiscs)
  const wengine = useWengine(character?.equippedWengine)
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 500px)': {
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        },
        '@container (min-width: 1060px)': {
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        },
        '@container (min-width: 2100px)': {
          gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
        },
      }}
    >
      <CompactWengineCard wengineId={wengine?.id} onClick={onClick} />
      <DiscSetCardCompact discs={discs} />
      {Object.entries(discs ?? emptyDiscs).map(([slotKey, disc]) => (
        <CompactDiscCard
          key={disc?.id || slotKey}
          disc={disc}
          slotKey={slotKey}
          onClick={onClick}
        />
      ))}
    </Box>
  )
}
