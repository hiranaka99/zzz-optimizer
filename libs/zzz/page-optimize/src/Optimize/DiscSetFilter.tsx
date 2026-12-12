import { SqBadge } from '@genshin-optimizer/common/ui'
import {
  objKeyMap,
  stableArr,
  toggleInArr,
} from '@genshin-optimizer/common/util'
import type { DiscSetKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, TeamConditional } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcMockCountProvider,
  DiscSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box, Button, ButtonGroup, Grid, Typography } from '@mui/material'
import { memo, useCallback, useContext, useMemo, useState } from 'react'

type SetRule = 'setFilter2' | 'setFilter4'
type ToggleSet = (rule: SetRule, key: DiscSetKey) => void

export function DiscSetFilter({
  discBySlot,
}: {
  discBySlot: Record<DiscSlotKey, ICachedDisc[]>
}) {
  const { database } = useDatabaseContext()
  const {
    optConfigId,
    optConfig: { setFilter2, setFilter4 },
  } = useContext(OptConfigContext)
  const toggle = useCallback<ToggleSet>(
    (rule, key) => {
      database.optConfigs.set(optConfigId, (config) => ({
        [rule]: toggleInArr([...config[rule]], key),
      }))
    },
    [database, optConfigId]
  )
  const character = useCharacterContext()
  const team = useTeam(character?.key)
  const conditionals =
    team?.frames[0]?.conditionals ?? stableArr<TeamConditional>()
  const discSetBySlot = useMemo(() => {
    const discSetBySlot: Record<
      DiscSetKey,
      Record<DiscSlotKey, number>
    > = objKeyMap(allDiscSetKeys, () => objKeyMap(allDiscSlotKeys, () => 0))

    Object.values(discBySlot).forEach((discs) =>
      discs.forEach(({ setKey, slotKey }) => discSetBySlot[setKey][slotKey]++)
    )

    return discSetBySlot
  }, [discBySlot])
  const [showAllSets, setShowAllSets] = useState(false)
  const visibleSetKeys = useMemo(() => {
    if (showAllSets) return allDiscSetKeys
    const keys = new Set<DiscSetKey>([...setFilter2, ...setFilter4])
    for (const setKey of allDiscSetKeys) {
      const counts = discSetBySlot[setKey]
      if (Object.values(counts).some((count) => count > 0)) keys.add(setKey)
    }
    return allDiscSetKeys.filter((key) => keys.has(key))
  }, [discSetBySlot, setFilter2, setFilter4, showAllSets])
  return (
    <>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
          Disc Set Config
        </Typography>
        <Button
          disabled={!setFilter4.length}
          onClick={() =>
            database.optConfigs.set(optConfigId, { setFilter4: [] })
          }
        >
          Reset 4p filter
        </Button>
        <Button
          disabled={!setFilter2.length}
          onClick={() =>
            database.optConfigs.set(optConfigId, { setFilter2: [] })
          }
        >
          Reset 2p filter
        </Button>
        <Button onClick={() => setShowAllSets((v) => !v)}>
          {showAllSets ? 'Show relevant sets' : 'Show all sets'}
        </Button>
      </Box>

      <Box>
        {character && team && (
          <CharCalcMockCountProvider
            character={character}
            conditionals={conditionals}
          >
            <Grid container spacing={1}>
              {visibleSetKeys.map((d) => (
                <Grid
                  key={d}
                  size={{
                    xs: 1,
                    md: 2,
                    lg: 3,
                  }}
                >
                  <AdvSetFilterDiscCard
                    numSlot={discSetBySlot[d]}
                    setKey={d}
                    allow4={!setFilter4.length || setFilter4.includes(d)}
                    allow2={!setFilter2.length || setFilter2.includes(d)}
                    toggle={toggle}
                  />
                </Grid>
              ))}
            </Grid>
          </CharCalcMockCountProvider>
        )}
      </Box>
    </>
  )
}
const AdvSetFilterDiscCard = memo(function AdvSetFilterDiscCard({
  numSlot,
  setKey,
  allow4,
  allow2,
  toggle,
}: {
  numSlot: Record<DiscSlotKey, number>
  setKey: DiscSetKey
  allow4: boolean
  allow2: boolean
  toggle: ToggleSet
}) {
  return (
    <DiscSheetDisplay setKey={setKey} fade2={!allow2} fade4={!allow4}>
      <Box sx={{ display: 'flex', justifyContent: 'space-around', pb: 1 }}>
        {Object.entries(numSlot).map(([slotKey, count]) => (
          <Box key={slotKey}>
            <SqBadge color={count ? 'primary' : 'secondary'}>{count}</SqBadge>
          </Box>
        ))}
      </Box>
      <ButtonGroup fullWidth>
        <Button
          sx={{ borderRadius: 0 }}
          aria-pressed={allow4}
          color={allow4 ? 'success' : 'secondary'}
          onClick={() => toggle('setFilter4', setKey)}
        >
          Allow 4p
        </Button>
        <Button
          sx={{ borderRadius: 0 }}
          aria-pressed={allow2}
          color={allow2 ? 'success' : 'secondary'}
          onClick={() => toggle('setFilter2', setKey)}
        >
          Allow 2p
        </Button>
      </ButtonGroup>
    </DiscSheetDisplay>
  )
})
