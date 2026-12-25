import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { valueString } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { createOptConfig, type Team } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  OptConfigProvider,
  useCharacterContext,
  useDatabaseContext,
  useOutdated,
  useProtectedAgents,
  useStableTeamSlice,
  useTargetSetting,
  useTeam,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { hasConditionals } from '@genshin-optimizer/zzz/formula'
import {
  AriaAbloomStatus,
  hitFrames,
  OrdinaryLuminizeEstimate,
  OrdinaryLuminizeStatus,
  SetupOwnerTag,
  TeamEntriesContext,
  targetFrames,
  targetMetricKey,
  useEquippedOptTargetValue,
  useLuminizeTargetNotices,
  useResolvedOptTarget,
  useSetupOwner,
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
import RefreshIcon from '@mui/icons-material/Refresh'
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
import { activeConditionals, canUseSetConditionals } from '../assumptions'
import type { OptTargetHandle } from '../OptTargetRow'
import { useTargetName } from '../OptTargetRow/useTargetHits'
import { focusSearchControls, searchControlsId } from '../optimizeSections'
import type { SearchSnapshot } from '../search'
import { TabContent } from '../TabContent'
import { TargetTile } from '../TargetTile'
import {
  TargetChoiceContext,
  useAgentMetric,
  useTargetAgent,
  useTargetId,
} from '../targetChoice'
import { useSearch, useSearchState } from '../useSearch'
import { BuildLists } from './BuildLists'
import { DiscFilter } from './DiscFilter'
import { EquipConfirmation } from './EquipBuild'
import { GearEffectWarning } from './GearEffect'
import { HitWarnings } from './HitWarnings'
import { SearchAssumptions } from './SearchAssumptions'
import { NoMatchingBuilds, SearchRequirements } from './SearchRequirements'
import { compactCount, LongSearchWarning } from './SearchSize'
import { SecondStatCard, useSecondStat } from './SecondStat'
import { StatFilterCard } from './StatFilterCard'
import { UpgradeCandidates } from './UpgradeCandidates'
import { useBangbooEffect } from './useBangbooEffect'
import { useFilterValue } from './useFilterValue'
import { WengineFilter } from './WengineFilter'
import { WhatWouldHelp } from './WhatWouldHelp'

type OptimizeProps = {
  active: boolean
  buildsHeading: ReactNode
  targetRef: RefObject<OptTargetHandle | null>
  openSetup: (section: string) => void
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
    if (!optConfigId) createOptConfig(database, characterKey)
  }, [optConfigId, characterKey, database])
  // The page says why, and nothing here would be about the chosen target.
  const { issue } = useContext(TargetChoiceContext)

  if (!optConfigId || issue) return null
  return (
    <OptConfigProvider optConfigId={optConfigId}>
      {/* A running search has to hear about edits, also from the Setup tab. */}
      <TabContent active={props.active || running}>
        <OptimizeWrapper
          buildsHeading={props.buildsHeading}
          targetRef={props.targetRef}
          openSetup={props.openSetup}
        />
      </TabContent>
    </OptConfigProvider>
  )
}

const assumedConditionals = (team?: Team) =>
  team ? activeConditionals(team) : []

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
  openSetup,
}: Omit<OptimizeProps, 'active'>) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen', 'ui'])
  const { database } = useDatabaseContext()
  const calc = useZzzCalcContext()
  const { key: characterKey } = useCharacterContext()!
  const owner = useSetupOwner()!
  const targetAgent = useTargetAgent()
  const secondStat = useSecondStat()
  const resolvedTarget = useResolvedOptTarget()
  const { ref, hits, several, available } = resolvedTarget
  const team = useContext(TeamEntriesContext)!
  const search = useSearch()
  const status = useSearchState((state) => state.status)
  const failure = useSearchState((state) => state.failure)
  const outdated = useOutdated()
  const results = useSearchState((state) => state.results)
  const current = useSearchState((state) => state.current)
  const limits = useSearchState((state) => state.limits)
  const missingInput = useSearchState((state) => state.ready === false)
  const hitMode = useTargetSetting(owner, 'critMode')
  const targetName = useTargetName()
  const conditionals = useStableTeamSlice(useTeam(owner), assumedConditionals)
  const bangboo = useBangbooEffect()
  const luminizeNotices = useLuminizeTargetNotices()
  const perfectPitch = hits.filter(
    ({ ref }) => ref?.sheet === 'Aria' && ref.name === 'perfectPitchAbloomDmg'
  )
  const [numWorkers, setNumWorkers] = useState(defaultWorkerCount)
  const discFilters = useRef<HTMLButtonElement>(null)
  const discConditionals = useRef<HTMLButtonElement>(null)
  const wengineFilters = useRef<HTMLButtonElement>(null)
  const { optConfig, optConfigId } = useContext(OptConfigContext)
  const discs = useDataManagerValues(database.discs)
  const wengines = useDataManagerValues(database.wengines)
  const protectedAgents = useProtectedAgents()
  const generatedBuildList = useDataManagerBase(
    database.generatedBuildList,
    optConfig.generatedBuildListId ?? ''
  )
  // Validation clones arrays on every config edit. Set rules and stat limits
  // don't change which pieces are available, or their counts in the modals.
  const equipmentFilters = useFilterValue(getEquipmentFilters(optConfig))
  const { discsBySlot, wengines: filteredWengines } = useMemo(
    () =>
      getEligibleEquipment(
        characterKey,
        team.members,
        protectedAgents,
        equipmentFilters,
        discs,
        wengines
      ),
    [
      characterKey,
      team.members,
      protectedAgents,
      equipmentFilters,
      discs,
      wengines,
    ]
  )
  const target = useMemo(
    () => targetFrames(resolvedTarget, filteredWengines, characterKey),
    [resolvedTarget, filteredWengines, characterKey]
  )
  const targetHitFrames = useMemo(
    () => hitFrames(resolvedTarget, filteredWengines, characterKey),
    [resolvedTarget, filteredWengines, characterKey]
  )
  const wengineConditionals = useMemo(
    () => filteredWengines.some(({ key }) => hasConditionals(key)),
    [filteredWengines]
  )
  const setConditionals = useMemo(
    () => canUseSetConditionals(discsBySlot),
    [discsBySlot]
  )
  const missingSlots = allDiscSlotKeys.filter(
    (slot) => !discsBySlot[slot].length
  )
  const targetId = useTargetId()
  // Usually a hit without this multiplier, which scores 0 with any gear. Only
  // warn: other gear can raise the rest, such as RES Ignore on an immune enemy.
  const equippedValue = useEquippedOptTargetValue()
  const zeroTarget =
    !several && !!ref && hitDims.has(ref.dim) && equippedValue === 0
  // `HitWarnings` explains it for several hits. Nothing does for a stat.
  const zeroExplained = zeroTarget || (several && equippedValue === 0)

  // Before paint, so an edit never shows a search or results it has outdated.
  useLayoutEffect(() => {
    search.setInputs({
      targetAgent,
      secondStat,
      hitMode,
      conditionals,
      bangboo,
      target,
      optConfigId,
      filters: optConfig,
      team,
      wengines: filteredWengines,
      discsBySlot,
      protectedAgents,
      numWorkers,
      calc,
      hits: resolvedTarget.list,
      hitFrames: targetHitFrames,
      targetName,
      targetLabel: () => targetRef.current?.getLabel(),
    })
  })
  // Hidden behind the Setup tab, this no longer hears about edits.
  useLayoutEffect(() => () => search.setInputs(undefined), [search])

  const showResults = (!ref || available) && !!generatedBuildList?.builds.length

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
      {/* The Setup tab has the one for the Agent's own target. */}
      {targetAgent && <TargetTile />}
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
              {targetAgent && <SecondStatCard agent={targetAgent} />}
              <WengineFilter
                wengines={filteredWengines}
                squad={team.members}
                opener={wengineFilters}
              />
              <DiscFilter
                discsBySlot={discsBySlot}
                opener={discFilters}
                conditionalsOpener={discConditionals}
              />
            </Box>

            {/* `HitWarnings` has the source of an unavailable one of several
                hits, and the requirements below that of a whole target. */}
            {!!perfectPitch.length &&
              perfectPitch.every(({ available }) => available) && (
                <SetupOwnerTag>
                  <AriaAbloomStatus />
                </SetupOwnerTag>
              )}
            {luminizeNotices.showEstimate && <OrdinaryLuminizeEstimate />}
            {missingInput && (
              <SearchRequirements
                targetRef={targetRef}
                targetMessage={
                  !available && luminizeNotices.showSourceStatus ? (
                    <SetupOwnerTag>
                      <OrdinaryLuminizeStatus />
                    </SetupOwnerTag>
                  ) : !available && perfectPitch.length ? (
                    <SetupOwnerTag>
                      <AriaAbloomStatus />
                    </SetupOwnerTag>
                  ) : !available || !calc ? (
                    targetAgent ? (
                      t('targetAgent.unavailable', {
                        agent: t(`charNames_gen:${targetAgent}`),
                      })
                    ) : (
                      t(ref ? 'inactiveTarget' : 'missingTarget')
                    )
                  ) : null
                }
                missingWengine={!filteredWengines.length}
                missingSlots={missingSlots}
                squad={team.members}
                discs={discs}
                wengines={wengines}
                discFilters={discFilters}
                wengineFilters={wengineFilters}
              />
            )}
            {zeroTarget && (
              <Alert severity="warning">
                {t('zeroTarget', { metric: t(`metric.${ref.dim}`) })}
              </Alert>
            )}
            <HitWarnings sourceStatus={luminizeNotices.showSourceStatus} />
            {targetAgent && target && !missingInput && !zeroExplained && (
              <GearEffectWarning
                key={targetId}
                agent={targetAgent}
                target={target}
                filters={optConfig}
                wengines={filteredWengines}
                discsBySlot={discsBySlot}
                openSetConditionals={
                  setConditionals
                    ? () => discConditionals.current?.click()
                    : undefined
                }
              />
            )}
            {status !== 'running' && several && (
              <Typography variant="body2" color="textSecondary">
                {t('severalHitsSlower')}
              </Typography>
            )}
            {status !== 'running' && (
              <LongSearchWarning
                wengines={filteredWengines}
                discsBySlot={discsBySlot}
              />
            )}
            {/* The app already shows why an outdated tab doesn't save. */}
            {failure && !(outdated && failure === 'searchSaveFailed') && (
              <Alert
                severity="error"
                action={
                  failure === 'searchLoadFailed' && (
                    <Button
                      color="inherit"
                      size="small"
                      startIcon={<RefreshIcon />}
                      onClick={() => location.reload()}
                    >
                      {t('ui:error.reload')}
                    </Button>
                  )
                }
              >
                {t(failure)}
              </Alert>
            )}
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 1,
              }}
            >
              <SearchAssumptions
                critMode={hitMode}
                conditionals={conditionals}
                bangboo={bangboo}
                wengineConditionals={wengineConditionals}
                setConditionals={setConditionals}
                openSetup={openSetup}
                openHits={() => targetRef.current?.click()}
                wengineOpener={wengineFilters}
                discOpener={discConditionals}
              />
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
      <UpgradeCandidates targetRef={targetRef} openSetup={openSetup} />
      <WhatWouldHelp targetRef={targetRef} openSetup={openSetup} />
      {buildsHeading}
      <EquipConfirmation builds={generatedBuildList?.builds} />
      {current && results && (
        <Box
          ref={summary}
          sx={{ scrollMarginTop: `calc(${COMMAND_BAR_BOTTOM} + 8px)` }}
        >
          <SearchSummary {...results} />
        </Box>
      )}
      <BuildLists
        current={current}
        results={showResults ? generatedBuildList : undefined}
      >
        {(!ref || available) &&
          (current ? (
            <NoMatchingBuilds discFilters={discFilters} limits={limits} />
          ) : (
            status !== 'running' &&
            !failure && (
              <Typography aria-live="polite">
                {t(missingInput ? 'beforeSearch' : 'readyToSearch')}
              </Typography>
            )
          ))}
      </BuildLists>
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
          <Typography variant="body2" color="textSecondary">
            {t('searchDetailsHelp')}
          </Typography>
        </Box>
      )}
    </Box>
  )
}

const duration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Apart from the panel, as progress must not render the filters again. */
function ProgressIndicator() {
  const running = useSearchState((state) => state.status === 'running')
  return running && <RunningProgress />
}

function RunningProgress() {
  const search = useSearch()
  const progress = useSearchState((state) => state.progress)
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - start) / 1000)),
      1000
    )
    return () => clearInterval(timer)
  }, [])
  const processed = progress ? progress.computed + progress.skipped : 0
  const percent = progress?.total ? (processed / progress.total) * 100 : 0
  const best = progress?.best
  const agentMetric = useAgentMetric()
  const agent = useTargetAgent()
  const target = useResolvedOptTarget()
  return (
    <Stack spacing={0.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 2,
          minHeight: { xs: 44, sm: 32 },
        }}
      >
        {best !== undefined && (
          <Typography>
            <Trans
              t={t}
              i18nKey={agent ? 'bestSoFarFor' : 'bestSoFar'}
              values={{
                value: valueString(best),
                ...(agent && {
                  metric: agentMetric(
                    t([targetMetricKey(target), 'unknownMetric']),
                    agent
                  ),
                }),
              }}
            />
          </Typography>
        )}
        <Typography variant="body2" sx={{ flexGrow: 1 }}>
          {progress ? (
            <Trans
              t={t}
              i18nKey="processed"
              values={{
                percent: Math.floor(percent),
                total: compactCount(progress.total),
              }}
            />
          ) : (
            t('preparingSearch')
          )}
          {seconds > 0 && ` · ${t('elapsed', { time: duration(seconds) })}`}
        </Typography>
        {best !== undefined && (
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            sx={{ minHeight: { xs: 44, sm: 32 } }}
            onClick={() => {
              search.stop()
              focusSearchControls()
            }}
          >
            {t('stopSearch')}
          </Button>
        )}
      </Box>
      <LinearProgress
        aria-label={t(progress ? 'searchProgress' : 'preparingSearch')}
        variant={progress?.total ? 'determinate' : 'indeterminate'}
        value={progress?.total ? percent : undefined}
        sx={{ height: 8, borderRadius: '4px' }}
      />
    </Stack>
  )
}
