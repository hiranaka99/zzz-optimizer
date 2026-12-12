import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { CompareValueDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import type { GeneratedBuild } from '@genshin-optimizer/zzz/db'
import { getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  optTargetShortValueLabel,
  useEquippedOptTargetValue,
} from '@genshin-optimizer/zzz/formula-ui'
import CheckroomIcon from '@mui/icons-material/Checkroom'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Box,
  Button,
  CardContent,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import {
  memo,
  Suspense,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { GeneratedBuildDetails } from './GeneratedBuildDetails'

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
  return (
    <Stack spacing={1}>
      {!current && !!generatedBuildList?.builds.length && (
        <Typography color="text.secondary" role="status">
          {t('previousSearch')}
        </Typography>
      )}
      {generatedBuildList?.builds.map((build, i) => (
        <GeneratedBuildDisplay
          key={`${i}-${build.wengineId}-${Object.values(build.discIds).join(
            '-'
          )}`}
          build={build}
          index={i}
          baseValue={current ? baseValue : undefined}
          valueLabel={current ? valueLabel : ''}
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

function BuildValueCompare({
  value,
  baseValue,
  label,
}: {
  value: number
  baseValue: number | undefined
  label: string
}) {
  return (
    <>
      {label && `${label} `}
      <CompareValueDisplay
        calcValue={value}
        compareCalcValue={baseValue}
        unit=""
      />
    </>
  )
}

function GeneratedBuildDisplay({
  build,
  index,
  baseValue,
  valueLabel,
}: {
  build: GeneratedBuild
  index: number
  baseValue: number | undefined
  valueLabel: string
}) {
  const { t } = useTranslation('page_optimize')
  const detailsId = useId()
  const number = index + 1
  const [expanded, setExpanded] = useState(false)
  const toggleExpanded = useCallback(() => setExpanded((v) => !v), [])
  return (
    <CardThemed>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 1,
              alignItems: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <IconButton
                size="small"
                aria-label={t(expanded ? 'collapseBuild' : 'expandBuild', {
                  number,
                })}
                aria-expanded={expanded}
                aria-controls={expanded ? detailsId : undefined}
                sx={{ width: 44, height: 44, flexShrink: 0 }}
                onClick={toggleExpanded}
              >
                {expanded ? (
                  <ExpandLessIcon fontSize="small" />
                ) : (
                  <ExpandMoreIcon fontSize="small" />
                )}
              </IconButton>
              <Typography component="span">
                Build {index + 1}:{' '}
                <BuildValueCompare
                  value={build.value}
                  baseValue={baseValue}
                  label={valueLabel}
                />
              </Typography>
            </Box>
            <EquipBtn build={build} />
          </Box>
          {expanded && (
            <Box
              component="section"
              id={detailsId}
              aria-label={t('buildDetails', { number })}
            >
              <Suspense
                fallback={
                  <Typography role="status">
                    {t('loadingBuild', { number })}
                  </Typography>
                }
              >
                <GeneratedBuildDetails build={build} />
              </Suspense>
            </Box>
          )}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
