import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CompareCalcContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { GeneratedBuild } from '@genshin-optimizer/zzz/db'
import { getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  CharStatsDisplay,
  optTargetShortValueLabel,
  useEquippedOptTargetValue,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { EquipGrid } from '@genshin-optimizer/zzz/ui'
import CheckroomIcon from '@mui/icons-material/Checkroom'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Box,
  Button,
  CardContent,
  Grid,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import { memo, useCallback, useContext, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BuildSummary, type BuildSummaryProps } from './BuildSummary'

function useGeneratedBuildList(listId: string) {
  const { database } = useDatabaseContext()
  return useDataManagerBase(database.generatedBuildList, listId)
}

/**
 * A UI component that renders a list of generated builds
 */
const GeneratedBuildsDisplay = memo(function GeneratedBuildsDisplay({
  current,
}: {
  current: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const { optConfig } = useContext(OptConfigContext)
  const generatedBuildList = useGeneratedBuildList(
    optConfig.generatedBuildListId ?? ''
  )
  const character = useCharacterContext()!
  const team = useTeam(character.key)!
  const baseValue = useEquippedOptTargetValue()
  const { ref } = getTeamFrame0(team)
  const valueLabel = useMemo(
    () => optTargetShortValueLabel(ref?.dim, ref?.name),
    [ref]
  )
  const builds = generatedBuildList?.builds ?? []
  const scores = builds.map(({ value }) => valueString(value))
  // An integer and a rounded decimal can display the same value with different trailing zeros.
  const rounded = scores.map(Number)
  return (
    <Stack spacing={1}>
      {!current && !!builds.length && (
        <Typography color="text.secondary" role="status">
          {t('previousSearch')}
        </Typography>
      )}
      {builds.map((build, i) => (
        <GeneratedBuildDisplay
          key={`${i}-${build.wengineId}-${Object.values(build.discIds).join(
            '-'
          )}`}
          build={build}
          index={i}
          score={scores[i]}
          comparison={
            current
              ? {
                  baseValue,
                  valueLabel,
                  tied:
                    rounded.indexOf(rounded[i]) !==
                    rounded.lastIndexOf(rounded[i]),
                }
              : undefined
          }
        />
      ))}
    </Stack>
  )
})
export default GeneratedBuildsDisplay

function EquipBtn({
  build: { discIds, wengineId },
}: {
  build: GeneratedBuild
}) {
  const { t } = useTranslation('build')

  const { database } = useDatabaseContext()
  const { key: characterKey } = useCharacterContext() ?? {}
  const onEquip = useCallback(() => {
    if (!characterKey) return
    Object.entries(discIds).forEach(
      ([_slotKey, discId]) =>
        discId && database.discs.set(discId, { location: characterKey })
    )
    wengineId && database.wengines.set(wengineId, { location: characterKey })
  }, [characterKey, discIds, wengineId, database.wengines, database.discs])
  return (
    <Button
      color="info"
      size="small"
      startIcon={<CheckroomIcon />}
      onClick={onEquip}
    >
      {t('buildDisplay.equipToCrr')}
    </Button>
  )
}

function GeneratedBuildDisplay(props: BuildSummaryProps) {
  const { build } = props
  const character = useCharacterContext()!
  const team = useTeam(character.key)!
  const baseCalc = useZzzCalcContext()
  const [expanded, setExpanded] = useState(false)
  const toggleExpanded = useCallback(() => setExpanded((v) => !v), [])
  return (
    <CardThemed>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              gap: 1,
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flex: '1 1 16rem',
                minWidth: 0,
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              <IconButton
                size="small"
                aria-label={expanded ? 'Collapse build' : 'Expand build'}
                onClick={toggleExpanded}
              >
                {expanded ? (
                  <ExpandLessIcon fontSize="small" />
                ) : (
                  <ExpandMoreIcon fontSize="small" />
                )}
              </IconButton>
              <BuildSummary {...props} />
            </Box>
            <EquipBtn build={build} />
          </Box>
          {expanded && (
            <CharCalcProvider
              character={character}
              team={team}
              discIds={build.discIds}
              wengineId={build.wengineId}
            >
              <CompareCalcContext.Provider value={baseCalc as Calculator}>
                <Box>
                  <Grid container spacing={1}>
                    <Grid
                      size={{
                        xs: 6,
                        md: 4,
                        lg: 3,
                        xl: 3,
                      }}
                    >
                      <CharStatsDisplay />
                    </Grid>
                    <Grid
                      size={{
                        xs: 6,
                        md: 8,
                        lg: 9,
                        xl: 9,
                      }}
                    >
                      <EquipGrid
                        discIds={build.discIds}
                        wengineId={build.wengineId}
                      />
                    </Grid>
                  </Grid>
                </Box>
              </CompareCalcContext.Provider>
            </CharCalcProvider>
          )}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
