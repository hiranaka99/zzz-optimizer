import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useStableValue } from '@genshin-optimizer/common/react-util'
import { CardThemed, SqBadge } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useProtectedAgents,
  useTargetSetting,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcMockCountProvider,
  useSetupOwner,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import type { IWengine } from '@genshin-optimizer/zzz/schema'
import { countWenginesBySpecialty } from '@genshin-optimizer/zzz/solver'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { WengineToggle } from '@genshin-optimizer/zzz/ui/toggles'
import {
  Button,
  CardContent,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Box } from '@mui/system'
import {
  memo,
  type RefObject,
  Suspense,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveWengineFilters } from './ActiveFilters'
import {
  ChangesSetupOf,
  EquipmentFilterDialog,
  EquipmentFilterToggle,
} from './EquipmentFilterControls'
import { ProtectedAgentsButton } from './ProtectedAgents'
import { WengineLevelFilter } from './WengineLevelFilter'
export const WengineFilter = memo(function WengineFilter({
  wengines,
  squad,
  opener,
}: {
  wengines: ICachedWengine[]
  squad: readonly CharacterKey[]
  opener: RefObject<HTMLButtonElement | null>
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { t } = useTranslation('page_optimize')
  return (
    <CardThemed bgt="light" sx={{ minWidth: 0, flexBasis: '22rem' }}>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 2,
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{ display: 'flex', gap: 1, justifyContent: 'space-between' }}
            >
              {t('header:tabs.wengines')}
              <SqBadge color={wengines.length ? 'primary' : 'error'}>
                {wengines.length}
              </SqBadge>
            </Box>
            <EquipmentFilterToggle
              selected={optConfig.optWengine}
              style={{ flexGrow: 1 }}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  optWengine: !optConfig.optWengine,
                })
              }
            >
              {t('optimizeWengine')}
            </EquipmentFilterToggle>
          </Box>
          {optConfig.optWengine ? (
            <>
              <EquipmentFilterDialog
                opener={opener}
                title={t('wengineFilters')}
                filters="wengine"
                conditionals="wengine"
              >
                <WengineLevelFilter />
                <SpecialtySelector squad={squad} />
                <EquipmentFilterToggle
                  selected={optConfig.useEquippedWengine}
                  onClick={() =>
                    database.optConfigs.set(optConfigId, {
                      useEquippedWengine: !optConfig.useEquippedWengine,
                    })
                  }
                >
                  {t('useEquippedWengines')}
                </EquipmentFilterToggle>
                <Typography variant="body2" color="textSecondary">
                  {t('squadWenginesLeftOut')}
                </Typography>
                <ProtectedAgentsButton />
                <Suspense fallback={<Skeleton width="100%" height={500} />}>
                  <WengineCondSelector wengines={wengines} />
                </Suspense>
              </EquipmentFilterDialog>
              <ActiveWengineFilters opener={opener} />
            </>
          ) : (
            <Typography variant="body2" color="textSecondary">
              {t('equippedWengineOnly')}
            </Typography>
          )}
        </Stack>
      </CardContent>
    </CardThemed>
  )
})

function SpecialtySelector({ squad }: { squad: readonly CharacterKey[] }) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { wEngineTypes, wlevelLow, wlevelHigh, useEquippedWengine } = optConfig
  const wengines = useDataManagerValues(database.wengines)
  const { key: characterKey } = useCharacterContext()!
  const protectedAgents = useProtectedAgents()
  const totals = useMemo(
    () =>
      countWenginesBySpecialty(
        characterKey,
        squad,
        protectedAgents,
        { wlevelLow, wlevelHigh, useEquippedWengine },
        wengines
      ),
    [
      characterKey,
      squad,
      protectedAgents,
      wengines,
      wlevelLow,
      wlevelHigh,
      useEquippedWengine,
    ]
  )
  return (
    <WengineToggle
      onChange={(wEngineTypes) =>
        database.optConfigs.set(optConfigId, { wEngineTypes })
      }
      value={wEngineTypes}
      totals={totals}
      fullWidth
      sx={{
        flexWrap: 'wrap',
        '& .MuiToggleButton-root': {
          flex: '1 0 6em',
          minHeight: 44,
          '&[aria-pressed="true"]': {
            boxShadow: 'inset 0 -4px currentColor',
          },
        },
      }}
    />
  )
}

function WengineCondSelector({ wengines }: { wengines: ICachedWengine[] }) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const owner = useSetupOwner()!
  const team = useTeam(owner)
  const conditionals = useTargetSetting(owner, 'conditionals')
  const { database } = useDatabaseContext()
  const owned = useDataManagerValues(database.wengines)
  const [showAll, setShowAll] = useState(false)
  const { optConfig } = useContext(OptConfigContext)
  const wEngineTypes = useStableValue(optConfig.wEngineTypes)
  const counts = useMemo(() => {
    const counts = objKeyMap(allWengineKeys, () => 0)
    for (const { key } of wengines) counts[key]++
    return counts
  }, [wengines])
  // Counts reflect eligibility, but keep owned sheets editable even at zero.
  const wengineKeys = useStableValue(
    useMemo(() => {
      const relevant = new Set<string>(owned.map(({ key }) => key))
      for (const { sheet } of conditionals) relevant.add(sheet)
      return allWengineKeys.filter(
        (key) =>
          (showAll || relevant.has(key)) &&
          (!wEngineTypes.length ||
            wEngineTypes.includes(getWengineStat(key).type))
      )
    }, [owned, conditionals, wEngineTypes, showAll])
  )
  return (
    <Box>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
      >
        <Typography component="h3" variant="h6" sx={{ flexGrow: 1 }}>
          {t('wengineCond')}
        </Typography>
        <Button sx={{ minHeight: 44 }} onClick={() => setShowAll((v) => !v)}>
          {t(showAll ? 'showRelevantWengines' : 'showAllWengines')}
        </Button>
      </Box>
      <Typography>{t('wenginePreview')}</Typography>
      <ChangesSetupOf />
      {team && (
        <CharCalcMockCountProvider
          character={character}
          team={team}
          wengineKeys={wengineKeys}
        >
          <Grid container spacing={1} columns={{ xs: 1, sm: 2, md: 3, lg: 4 }}>
            {wengineKeys.map((d) => (
              <Grid key={d} size={1}>
                <WengineCondCard wengineKey={d} count={counts[d]} />
              </Grid>
            ))}
          </Grid>
        </CharCalcMockCountProvider>
      )}
    </Box>
  )
}
function getWengine(key: WengineKey): IWengine {
  return {
    key,
    level: 60,
    modification: 5,
    phase: 1,
    location: '',
    lock: false,
  }
}
const WengineCondCard = memo(function WengineCondCard({
  wengineKey,
  count,
}: {
  wengineKey: WengineKey
  count: number
}) {
  const wengine = useMemo(() => getWengine(wengineKey), [wengineKey])
  return (
    <WengineSheetDisplay
      wengine={wengine}
      headerAction={
        <SqBadge color={count ? 'primary' : 'secondary'}>{count}</SqBadge>
      }
      fade={!count}
    />
  )
})
