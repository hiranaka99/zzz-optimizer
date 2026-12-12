import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { valueString } from '@genshin-optimizer/common/util'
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
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, CardContent, IconButton, Stack, Typography } from '@mui/material'
import {
  memo,
  type ReactNode,
  Suspense,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { BuildSummary, type BuildSummaryProps } from './BuildSummary'
import { EquipBuild } from './EquipBuild'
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
  emptyState,
}: {
  current: boolean
  emptyState: ReactNode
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
  if (!builds.length) return emptyState
  const { target, targetLabel, buildDate } = generatedBuildList ?? {}
  const previous = current
    ? undefined
    : {
        target: targetLabel ?? t('unknownTarget'),
        metric: target
          ? optTargetShortValueLabel(target.dim, target.name)
          : t('unknownMetric'),
        time: buildDate
          ? new Date(buildDate).toLocaleString()
          : t('unknownTime'),
      }
  const scores = builds.map(({ value }) => valueString(value))
  // An integer and a rounded decimal can display the same value with different trailing zeros.
  const rounded = scores.map(Number)
  return (
    <Stack spacing={1}>
      {!current && (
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
          previous={previous}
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

function GeneratedBuildDisplay(props: BuildSummaryProps) {
  const { build, index } = props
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
              <BuildSummary {...props} />
            </Box>
            <EquipBuild build={build} index={index} previous={props.previous} />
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
