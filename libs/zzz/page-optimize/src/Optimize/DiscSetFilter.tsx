import { SqBadge } from '@genshin-optimizer/common/ui'
import { objKeyMap, toggleInArr } from '@genshin-optimizer/common/util'
import type { DiscSetKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcMockCountProvider,
  DiscSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import CheckIcon from '@mui/icons-material/Check'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import {
  Box,
  Button,
  ButtonGroup,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import {
  memo,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { filterConditionals } from './EquipmentFilterControls'

const rules = [
  { key: 'setFilter2', pieces: 2 },
  { key: 'setFilter4', pieces: 4 },
] as const
type SetRule = (typeof rules)[number]['key']
type ToggleSet = (rule: SetRule, key: DiscSetKey) => void

function choice(sets: DiscSetKey[], key: DiscSetKey) {
  if (!sets.length) return 'any'
  return sets.includes(key) ? 'selected' : 'excluded'
}

export function DiscSetFilter({
  discBySlot,
}: {
  discBySlot: Record<DiscSlotKey, ICachedDisc[]>
}) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { setFilter2, setFilter4 } = optConfig
  const summaries = {
    setFilter2: useRef<HTMLParagraphElement>(null),
    setFilter4: useRef<HTMLParagraphElement>(null),
  }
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
  const conditionals = useTeamSlice(team, filterConditionals)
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
    <Stack spacing={1}>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
      >
        <Typography component="h3" variant="h6" sx={{ flexGrow: 1 }}>
          {t('discSets')}
        </Typography>
        <Button
          sx={{ minHeight: 44 }}
          onClick={() => setShowAllSets((v) => !v)}
        >
          {t(showAllSets ? 'showRelevantSets' : 'showAllSets')}
        </Button>
      </Box>
      <Typography variant="body2">{t('discSetHelp')}</Typography>
      {rules.map(({ key, pieces }) => (
        <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography
            ref={summaries[key]}
            role="status"
            tabIndex={-1}
            sx={{ flex: 1, overflowWrap: 'anywhere' }}
          >
            {t('discSetRule', {
              pieces,
              sets: optConfig[key].length
                ? optConfig[key].map((set) => t(`discNames_gen:${set}`))
                : [t('anySet')],
            })}
          </Typography>
          <Button
            color="error"
            size="small"
            startIcon={<RestartAltIcon />}
            disabled={!optConfig[key].length}
            sx={{ minHeight: 44 }}
            onClick={() => {
              // Reset disables itself. Keep keyboard navigation at this rule.
              database.optConfigs.set(optConfigId, { [key]: [] })
              summaries[key].current?.focus()
            }}
          >
            {t('resetDiscSetRule', { pieces })}
          </Button>
        </Box>
      ))}

      <Suspense
        fallback={<Skeleton variant="rounded" width="100%" height={240} />}
      >
        {character && team && (
          <CharCalcMockCountProvider
            character={character}
            conditionals={conditionals}
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1,
                gridTemplateColumns:
                  'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))',
                overflowWrap: 'anywhere',
              }}
            >
              {visibleSetKeys.map((d) => (
                <AdvSetFilterDiscCard
                  key={d}
                  numSlot={discSetBySlot[d]}
                  setKey={d}
                  setFilter2={choice(setFilter2, d)}
                  setFilter4={choice(setFilter4, d)}
                  toggle={toggle}
                />
              ))}
            </Box>
          </CharCalcMockCountProvider>
        )}
      </Suspense>
    </Stack>
  )
}
const AdvSetFilterDiscCard = memo(function AdvSetFilterDiscCard({
  numSlot,
  setKey,
  toggle,
  ...choices
}: {
  numSlot: Record<DiscSlotKey, number>
  setKey: DiscSetKey
  toggle: ToggleSet
} & Record<SetRule, ReturnType<typeof choice>>) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const set = t(`discNames_gen:${setKey}`)
  return (
    <DiscSheetDisplay
      setKey={setKey}
      fade2={choices.setFilter2 === 'excluded'}
      fade4={choices.setFilter4 === 'excluded'}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-around', pb: 1 }}>
        {Object.entries(numSlot).map(([slotKey, count]) => (
          <Box key={slotKey}>
            <SqBadge color={count ? 'primary' : 'secondary'}>{count}</SqBadge>
          </Box>
        ))}
      </Box>
      <ButtonGroup fullWidth>
        {rules.map(({ key, pieces }) => {
          const selected = choices[key] === 'selected'
          return (
            <Button
              key={key}
              sx={{ minHeight: 44, px: 1 }}
              aria-label={t('allowDiscSetNamed', { pieces, set })}
              aria-pressed={selected}
              startIcon={selected && <CheckIcon />}
              color={selected ? 'success' : 'secondary'}
              onClick={() => toggle(key, setKey)}
            >
              {t('allowDiscSet', { pieces })}
            </Button>
          )
        })}
      </ButtonGroup>
    </DiscSheetDisplay>
  )
})
