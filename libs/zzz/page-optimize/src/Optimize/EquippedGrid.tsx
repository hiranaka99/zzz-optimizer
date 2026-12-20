import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useInventoryLocked,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  CompactDiscCard,
  DiscSetCardCompact,
} from '@genshin-optimizer/zzz/ui/disc'
import { CompactWengineCard } from '@genshin-optimizer/zzz/ui/wengine'
import { Box } from '@mui/material'
import { lazy, Suspense, useState } from 'react'

const DiscSwapModal = lazy(() =>
  import('@genshin-optimizer/zzz/ui/disc-swap').then(({ DiscSwapModal }) => ({
    default: DiscSwapModal,
  }))
)
const WengineSwapModal = lazy(() =>
  import('@genshin-optimizer/zzz/ui/wengine-swap').then(
    ({ WengineSwapModal }) => ({ default: WengineSwapModal })
  )
)

/**
 * The W-Engine, the set bonuses and the six discs as eight equal tiles. The
 * column count follows the section's own width (1, 2, 4 or 8, all divisors
 * of eight) so the last row is always full.
 */
export function EquippedGrid({ onClick }: { onClick?: () => void }) {
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const character = useCharacterContext()!
  const discs = useDiscs(character.equippedDiscs)
  const wengine = useWengine(character.equippedWengine)
  const [slot, setSlot] = useState<DiscSlotKey | 'wengine'>()
  if (locked && slot) setSlot(undefined)
  const close = () => setSlot(undefined)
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
      <CompactWengineCard
        wengineId={wengine?.id}
        onClick={
          wengine ? onClick : locked ? undefined : () => setSlot('wengine')
        }
      />
      <DiscSetCardCompact discs={discs} />
      {Object.entries(discs).map(([slotKey, disc]) => (
        <CompactDiscCard
          key={disc?.id || slotKey}
          disc={disc}
          slotKey={slotKey}
          onClick={disc ? onClick : locked ? undefined : () => setSlot(slotKey)}
        />
      ))}
      <Suspense fallback={null}>
        {slot === 'wengine' ? (
          <WengineSwapModal
            show
            wengineId=""
            wengineTypeKey={getCharacterMeta(character.key).specialty}
            onClose={close}
            onChangeId={(id) => {
              if (id) database.wengines.set(id, { location: character.key })
            }}
          />
        ) : (
          slot && (
            <DiscSwapModal
              show
              slotKey={slot}
              disc={undefined}
              onClose={close}
              onChangeId={(id) => {
                if (id) database.discs.set(id, { location: character.key })
              }}
            />
          )
        )}
      </Suspense>
    </Box>
  )
}
