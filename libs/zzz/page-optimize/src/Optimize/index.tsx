import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { defaultOptConfig, getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  OptConfigProvider,
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  AriaAbloomStatus,
  OrdinaryLuminizeEstimate,
  OrdinaryLuminizeStatus,
  TeamEntriesContext,
  useEquippedOptTargetValue,
  useLuminizeTargetNotices,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  getEligibleEquipment,
  getEquipmentFilters,
} from '@genshin-optimizer/zzz/solver'
import { COMMAND_BAR_BOTTOM } from '@genshin-optimizer/zzz/ui/command-bar'
import {
  BuildsSelector,
  defaultWorkerCount,
  WorkerSelector,
} from '@genshin-optimizer/zzz/ui/components'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Alert,
  Box,
  Button,
  CardContent,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'
import { searchControlsId } from '../optimizeSections'
import type { SearchSnapshot } from '../search'
import { TabContent } from '../TabContent'
import { useSearch, useSearchState } from '../useSearch'
import { DiscFilter } from './DiscFilter'
import { EquipConfirmation } from './EquipBuild'
import GeneratedBuildsDisplay from './GeneratedBuildsDisplay'
import { NoMatchingBuilds, SearchRequirements } from './SearchRequirements'
import { StatFilterCard } from './StatFilterCard'
import { useFilterValue } from './useFilterValue'
import { WengineFilter } from './WengineFilter'

type OptimizeProps = {
  active: boolean
  buildsHeading: ReactNode
  targetRef: RefObject<OptTargetHandle | null>
}

export function Optimize(props: OptimizeProps) {
  const { key: characterKey } = useCharacterContext()!
  const { database } = useDatabaseContext()
  const running = useSearchState((state) => state.status === 'running')
  const optConfigId = useTeamSlice(
    characterKey,
    (team) =>
      team.teammates.find((t) => t.characterKey === characterKey)?.optConfigId
  )

  useEffect(() => {
    if (optConfigId) return
    const newOptConfigId = database.optConfigs.new(
      defaultOptConfig(characterKey)
    )
    database.teams.setTeammateOptConfigId(
      characterKey,
      characterKey,
      newOptConfigId
    )
  }, [optConfigId, characterKey, database.optConfigs, database.teams])

  if (!optConfigId) return null
  return (
    <OptConfigProvider optConfigId={optConfigId}>
      {/* A running search has to hear about edits, also from the Setup tab. */}
      <TabContent active={props.active || running}>
        <OptimizeWrapper
          buildsHeading={props.buildsHeading}
          targetRef={props.targetRef}
        />
      </TabContent>
    </OptConfigProvider>
  )
}

const hitDims = new Set([
  'standardDmg',
  'sheerDmg',
  'sharpDmg',
  'derivedDmg',
  'anomalyDmg',
  'dazeBuildup',
  'anomBuildup',
])

function OptimizeWrapper({
  buildsHeading,
  targetRef,
}: Omit<OptimizeProps, 'active'>) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const calc = useZzzCalcContext()
  const { key: characterKey } = useCharacterContext()!
  const { ref, tag: target } = useResolvedOptTarget()
  const team = useContext(TeamEntriesContext)
  const search = useSearch()
  const status = useSearchState((state) => state.status)
  const failure = useSearchState((state) => state.failure)
  const results = useSearchState((state) => state.results)
  const current = useSearchState((state) => state.current)
  const limits = useSearchState((state) => state.limits)
  const missingInput = useSearchState((state) => state.ready === false)
  const hitMode = useTeamSlice(
    characterKey,
    (team) => getTeamFrame0(team).critMode
  )
  const luminizeNotices = useLuminizeTargetNotices()
  const perfectPitch =
    ref?.sheet === 'Aria' && ref.name === 'perfectPitchAbloomDmg'
  const [numWorkers, setNumWorkers] = useState(defaultWorkerCount)
  const discFilters = useRef<HTMLButtonElement>(null)
  const wengineFilters = useRef<HTMLButtonElement>(null)
  const { optConfig, optConfigId } = useContext(OptConfigContext)
  const discs = useDataManagerValues(database.discs)
  const wengines = useDataManagerValues(database.wengines)
  const generatedBuildList = useDataManagerBase(
    database.generatedBuildList,
    optConfig.generatedBuildListId ?? ''
  )
  // Validation clones arrays on every config edit. Set rules and stat limits
  // don't change which pieces are available, or their counts in the modals.
  const equipmentFilters = useFilterValue(getEquipmentFilters(optConfig))
  const { discsBySlot, wengines: filteredWengines } = useMemo(
    () => getEligibleEquipment(characterKey, equipmentFilters, discs, wengines),
    [characterKey, equipmentFilters, discs, wengines]
  )
  const missingSlots = allDiscSlotKeys.filter(
    (slot) => !discsBySlot[slot].length
  )
  // Usually a hit without this multiplier, which scores 0 with any gear. Only
  // warn: other gear can raise the rest, such as RES Ignore on an immune enemy.
  const equippedValue = useEquippedOptTargetValue()
  const zeroTarget = !!ref && hitDims.has(ref.dim) && equippedValue === 0

  // Before paint, so an edit never shows a search or results it has outdated.
  useLayoutEffect(() => {
    search.setInputs({
      hitMode,
      target,
      optConfigId,
      filters: optConfig,
      team,
      wengines: filteredWengines,
      discsBySlot,
      numWorkers,
      calc,
      targetRef: ref,
      targetLabel: () => targetRef.current?.getLabel(),
    })
  })
  // Hidden behind the Setup tab, this no longer hears about edits.
  useLayoutEffect(() => () => search.setInputs(undefined), [search])

  // Phones put the results below the filters, out of sight.
  const summary = useRef<HTMLDivElement>(null)
  const shown = useRef(results)
  useEffect(() => {
    if (!results || shown.current === results) return
    const box = summary.current?.getBoundingClientRect()
    if (!box?.height) return // hidden behind the Setup tab
    shown.current = results
    if (box.top >= 0 && box.bottom + 80 <= window.innerHeight) return
    summary.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }, [results])

  return (
    <>
      <CardThemed
        id={searchControlsId}
        tabIndex={-1}
        role="region"
        aria-label={t('searchControls')}
        sx={{ scrollMarginTop: `calc(${COMMAND_BAR_BOTTOM} + 8px)` }}
      >
        <CardContent>
          <Stack spacing={1}>
            <Box
              sx={{
                display: 'flex',
                gap: 1,
                flexWrap: 'wrap',
                '& .MuiPaper-root': { flexGrow: 1 },
              }}
            >
              <StatFilterCard />
              <WengineFilter
                wengines={filteredWengines}
                opener={wengineFilters}
              />
              <DiscFilter discsBySlot={discsBySlot} opener={discFilters} />
            </Box>

            {target && perfectPitch && <AriaAbloomStatus />}
            {luminizeNotices.showEstimate && <OrdinaryLuminizeEstimate />}
            {missingInput && (
              <SearchRequirements
                targetRef={targetRef}
                targetMessage={
                  luminizeNotices.showSourceStatus ? (
                    <OrdinaryLuminizeStatus />
                  ) : !target && perfectPitch ? (
                    <AriaAbloomStatus />
                  ) : !target || !calc ? (
                    t(ref ? 'inactiveTarget' : 'missingTarget')
                  ) : null
                }
                missingWengine={!filteredWengines.length}
                hasWengines={!!wengines.length}
                missingSlots={missingSlots}
                discs={discs}
                discFilters={discFilters}
                wengineFilters={wengineFilters}
              />
            )}
            {zeroTarget && (
              <Alert severity="warning">
                {t('zeroTarget', { metric: t(`metric.${ref.dim}`) })}
              </Alert>
            )}
            {failure && <Alert severity="error">{t(failure)}</Alert>}
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 1,
              }}
            >
              <WorkerSelector
                numWorkers={numWorkers}
                setNumWorkers={setNumWorkers}
              />
              <BuildsSelector
                maxBuildsToShow={optConfig.maxBuildsToShow}
                optConfigId={optConfigId}
              />
            </Box>
            <ProgressIndicator />
          </Stack>
        </CardContent>
      </CardThemed>
      {buildsHeading}
      <EquipConfirmation list={generatedBuildList} />
      {current && results && (
        <Box
          ref={summary}
          sx={{ scrollMarginTop: `calc(${COMMAND_BAR_BOTTOM} + 8px)` }}
        >
          <SearchSummary {...results} />
        </Box>
      )}
      {(!ref || target) &&
        (generatedBuildList?.builds.length ? (
          <GeneratedBuildsDisplay
            current={current}
            generatedBuildList={generatedBuildList}
          />
        ) : current ? (
          <NoMatchingBuilds discFilters={discFilters} limits={limits} />
        ) : (
          status !== 'running' &&
          !failure && (
            <Typography aria-live="polite">
              {t(missingInput ? 'beforeSearch' : 'readyToSearch')}
            </Typography>
          )
        ))}
    </>
  )
}

function SearchSummary({
  count,
  computed,
  skipped,
}: NonNullable<SearchSnapshot['results']>) {
  const { t } = useTranslation('page_optimize')
  const [expanded, setExpanded] = useState(false)
  return (
    <Box>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
      >
        <Typography role="status" sx={{ fontWeight: 'bold' }}>
          {t('buildsFound', { count })}
        </Typography>
        <Button
          variant="text"
          color="inherit"
          aria-expanded={expanded}
          endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          onClick={() => setExpanded(!expanded)}
          sx={{ minHeight: 44 }}
        >
          {t('searchDetails')}
        </Button>
      </Box>
      {expanded && (
        <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <Typography variant="body2">
            <Trans
              t={t}
              i18nKey="computed"
              values={{ total: computed.toLocaleString() }}
            />
          </Typography>
          <Typography variant="body2">
            <Trans
              t={t}
              i18nKey="skipped"
              values={{ total: skipped.toLocaleString() }}
            />
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('searchDetailsHelp')}
          </Typography>
        </Box>
      )}
    </Box>
  )
}

/** Apart from the panel, as progress must not render the filters again. */
function ProgressIndicator() {
  const running = useSearchState((state) => state.status === 'running')
  const progress = useSearchState((state) => state.progress)
  const { t } = useTranslation('page_optimize')
  if (!running) return null
  const processed = progress ? progress.computed + progress.skipped : 0
  return (
    <Stack spacing={0.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      <Typography variant="body2">
        {progress ? (
          <Trans
            t={t}
            i18nKey="processed"
            values={{
              processed: processed.toLocaleString(),
              total: progress.total.toLocaleString(),
            }}
          />
        ) : (
          t('preparingSearch')
        )}
      </Typography>
      <LinearProgress
        aria-label={t(progress ? 'searchProgress' : 'preparingSearch')}
        variant={progress?.total ? 'determinate' : 'indeterminate'}
        value={progress?.total ? (processed / progress.total) * 100 : undefined}
        sx={{ height: 8, borderRadius: '4px' }}
      />
    </Stack>
  )
}
