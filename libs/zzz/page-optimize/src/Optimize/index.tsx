import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { BuildResult, Progress } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  type GeneratedBuildList,
  getTeamFrame0,
  type ICachedDisc,
  type ICachedWengine,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  OptConfigProvider,
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { calculatorForWengines } from '@genshin-optimizer/zzz/formula'
import {
  AriaAbloomStatus,
  OrdinaryLuminizeEstimate,
  OrdinaryLuminizeStatus,
  useEquippedOptTargetValue,
  useLuminizeTargetNotices,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  createOptimizeRequest,
  getEligibleEquipment,
  OptimizeRunner,
} from '@genshin-optimizer/zzz/solver'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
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
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'
import { searchControlsId } from '../optimizeSections'
import {
  type StopReason,
  useSearchSession,
  useSearchState,
} from '../searchSession'
import { TabContent } from '../TabContent'
import { DiscFilter } from './DiscFilter'
import { EquipConfirmation } from './EquipBuild'
import { EquipContext } from './EquipSession'
import GeneratedBuildsDisplay from './GeneratedBuildsDisplay'
import { NoMatchingBuilds, SearchRequirements } from './SearchRequirements'
import { StatFilterCard } from './StatFilterCard'
import { checkStatLimits, type LimitCheck } from './statLimits'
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
  const [runStatus, setRunStatus] = useState<RunStatus>('idle')
  const optConfigId = useTeamSlice(
    characterKey,
    (team) =>
      team.teammates.find((t) => t.characterKey === characterKey)?.optConfigId
  )

  useEffect(() => {
    if (optConfigId) return
    const newOptConfigId = database.optConfigs.new({
      wEngineTypes: [getCharacterMeta(characterKey).specialty],
    })
    database.teams.setTeammateOptConfigId(
      characterKey,
      characterKey,
      newOptConfigId
    )
  }, [optConfigId, characterKey, database.optConfigs, database.teams])

  if (!optConfigId) return null
  return (
    <OptConfigProvider optConfigId={optConfigId}>
      {/* Keep the worker, progress and input invalidation live during a search. */}
      <TabContent active={props.active || runStatus === 'running'}>
        <OptimizeWrapper
          buildsHeading={props.buildsHeading}
          targetRef={props.targetRef}
          runStatus={runStatus}
          setRunStatus={setRunStatus}
        />
      </TabContent>
    </OptConfigProvider>
  )
}

type SearchResult = { count: number; computed: number; skipped: number }
type Completion = SearchResult & {
  run: symbol
  search: symbol
  list: GeneratedBuildList | undefined
}
type RunStatus =
  | 'idle'
  | 'running'
  | 'searchStartFailed'
  | 'searchFailed'
  | 'searchSaveFailed'
type ReportProgress = (progress: Progress | undefined) => void

const hitDims = new Set([
  'standardDmg',
  'sheerDmg',
  'sharpDmg',
  'derivedDmg',
  'anomalyDmg',
  'dazeBuildup',
  'anomBuildup',
])

const sameDisc = (old: ICachedDisc, disc: ICachedDisc) =>
  disc.id === old.id &&
  disc.location === old.location &&
  disc.slotKey === old.slotKey &&
  disc.setKey === old.setKey &&
  disc.rarity === old.rarity &&
  disc.level === old.level &&
  disc.mainStatKey === old.mainStatKey &&
  disc.substats.length === old.substats.length &&
  disc.substats.every(
    ({ key, upgrades }, i) =>
      key === old.substats[i].key && upgrades === old.substats[i].upgrades
  )

const sameWengine = (old: ICachedWengine, wengine: ICachedWengine) =>
  wengine.id === old.id &&
  wengine.location === old.location &&
  wengine.key === old.key &&
  wengine.level === old.level &&
  wengine.modification === old.modification &&
  wengine.phase === old.phase

// Inventory order breaks ties. Compare only replaced records and leave
// lock/trash out of the search key, while filters still see the live items.
function useSearchKey<T>(
  items: readonly T[],
  same: (old: T, item: T) => boolean
) {
  const [previous, setPrevious] = useState(items)
  if (previous === items) return previous
  if (
    previous.length === items.length &&
    items.every((item, i) => item === previous[i] || same(previous[i], item))
  )
    return previous
  setPrevious(items)
  return items
}

function OptimizeWrapper({
  buildsHeading,
  targetRef,
  runStatus,
  setRunStatus,
}: Omit<OptimizeProps, 'active'> & {
  runStatus: RunStatus
  setRunStatus: (status: RunStatus) => void
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const calc = useZzzCalcContext()
  const { key: characterKey } = useCharacterContext()!
  const { ref, tag: target } = useResolvedOptTarget()
  const session = useSearchSession()
  const requested = useSearchState((state) => state.requested)
  const hitMode = useTeamSlice(
    characterKey,
    (team) => getTeamFrame0(team).critMode
  )
  const luminizeNotices = useLuminizeTargetNotices()
  const perfectPitch =
    ref?.sheet === 'Aria' && ref.name === 'perfectPitchAbloomDmg'
  const [numWorkers, setNumWorkers] = useState(defaultWorkerCount)
  const reportProgress = useRef<ReportProgress>(null)
  const discFilters = useRef<HTMLButtonElement>(null)
  const wengineFilters = useRef<HTMLButtonElement>(null)
  const { optConfig, optConfigId } = useContext(OptConfigContext)
  const discs = useDataManagerValues(database.discs)
  const discSearchKey = useSearchKey(discs, sameDisc)
  const wengines = useDataManagerValues(database.wengines)
  const wengineSearchKey = useSearchKey(wengines, sameWengine)
  // Validation clones arrays on every config edit. Set rules and stat limits
  // don't change which pieces are available, or their counts in the modals.
  const { generatedBuildListId, ...filters } = optConfig
  const generatedBuildList = useDataManagerBase(
    database.generatedBuildList,
    generatedBuildListId ?? ''
  )
  const {
    setFilter2: _twoPiece,
    setFilter4: _fourPiece,
    allowRainbow: _rainbow,
    maxBuildsToShow: _maxBuilds,
    statFilters: _limits,
    ...equipment
  } = filters
  const equipmentFilters = useFilterValue(equipment)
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
  const missingInput =
    !target || !calc || !filteredWengines.length || !!missingSlots.length

  const optimizing = runStatus === 'running'
  const failure = runStatus === 'idle' || optimizing ? undefined : runStatus

  const [runner] = useState(() => new OptimizeRunner())
  const currentRun = useRef<symbol | null>(null)
  const checkingLimits = useRef(false)
  const cancelRun = useCallback(() => {
    currentRun.current = null
    runner.terminate()
  }, [runner])
  useLayoutEffect(() => cancelRun, [cancelRun])

  // Saving the first result assigns a list ID and revalidates the filters.
  // Only edits to search inputs should make the result out of date.
  const search = useMemo(
    () => Symbol(),
    [
      calc,
      target,
      characterKey,
      optConfigId,
      discSearchKey,
      wengineSearchKey,
      JSON.stringify(filters),
    ]
  )
  const [completion, setCompletion] = useState<Completion>()
  // Equipping a result, or undoing that, only moves this agent's own pieces.
  // Every score still holds then, so keep the results instead of ageing them.
  const { last } = useContext(EquipContext)!
  const [seen, setSeen] = useState({ search, last })
  if (seen.search !== search || seen.last !== last) {
    setSeen({ search, last })
    const moved = last ?? seen.last
    if (
      seen.last !== last &&
      completion?.search === seen.search &&
      completion.list === generatedBuildList &&
      moved?.change.before.every(({ incoming }) => !incoming.location)
    )
      setCompletion({ ...completion, search })
  }
  const [limitChecks, setLimitChecks] = useState<{
    search: symbol
    result: LimitCheck[] | 'checking' | undefined
  }>()

  // Named in the order of what to blame, when one edit changes several.
  const inputs: Record<StopReason, unknown> = {
    hitMode,
    target,
    statLimits: JSON.stringify(optConfig.statFilters),
    wengineFilters: JSON.stringify([
      optConfig.optWengine,
      optConfig.wlevelLow,
      optConfig.wlevelHigh,
      optConfig.wEngineTypes,
      optConfig.useEquippedWengine,
    ]),
    discFilters: JSON.stringify([
      optConfig.levelLow,
      optConfig.levelHigh,
      optConfig.slot4,
      optConfig.slot5,
      optConfig.slot6,
      optConfig.setFilter2,
      optConfig.setFilter4,
      optConfig.allowRainbow,
      optConfig.useEquipped,
    ]),
    buildLimit: optConfig.maxBuildsToShow,
    workers: numWorkers,
    setup: calc,
    inventory: discSearchKey,
  }
  const latestInputs = useRef(inputs)
  const runInputs = useRef(inputs)

  const onOptimize = useCallback(async () => {
    if (!calc || !target || missingInput) return
    // Rich sheet titles can depend on the squad. Snapshot the translated
    // name and hit before yielding, while they still describe this run.
    const targetLabel = targetRef.current?.getLabel()
    if (currentRun.current) cancelRun()
    // Take ownership before yielding for paint, while there is no solver yet.
    const run = Symbol()
    currentRun.current = run
    reportProgress.current?.(undefined)
    runInputs.current = latestInputs.current
    session.set({ stopped: undefined, found: undefined })
    setCompletion(undefined)
    setLimitChecks(undefined)
    setRunStatus('running')
    let progress: Progress | undefined
    let results: BuildResult<string>[]
    let searchArgs: Parameters<typeof checkStatLimits>[1]
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 0))
      })
      if (currentRun.current !== run) return
      const searchCalc = await calculatorForWengines(calc, [
        ...new Set(filteredWengines.map(({ key }) => key)),
      ])
      if (currentRun.current !== run) return
      searchArgs = {
        characterKey,
        calc: searchCalc,
        setFilter2: optConfig.setFilter2,
        setFilter4: optConfig.setFilter4,
        allowRainbow: optConfig.allowRainbow,
        wengines: filteredWengines,
        discsBySlot,
        numWorkers,
      }
      const request = createOptimizeRequest({
        ...searchArgs,
        frames: [{ tag: target, multiplier: 1 }],
        statFilters: optConfig.statFilters.filter((s) => !s.disabled),
        numOfBuilds: optConfig.maxBuildsToShow,
      })
      results = await runner.run(request, (update) => {
        if (currentRun.current !== run) return
        progress = update
        reportProgress.current?.(update)
        session.set({ percent: progressPercent(update) })
      })
      if (currentRun.current !== run) return
    } catch {
      if (currentRun.current === run) {
        currentRun.current = null
        setRunStatus(progress ? 'searchFailed' : 'searchStartFailed')
      }
      return
    }
    currentRun.current = null
    try {
      const saved = database.optConfigs.newOrSetGeneratedBuildList(
        optConfigId,
        {
          builds: results.map(({ ids, value }) => ({
            wengineId: ids[0],
            discIds: objKeyMap(
              allDiscSlotKeys,
              (_slot, index) => ids[index + 1]
            ),
            value,
          })),
          buildDate: Date.now(),
          target: ref,
          targetLabel,
        }
      )
      if (!saved) {
        setRunStatus('searchSaveFailed')
        return
      }
      setCompletion({
        run,
        search,
        list: database.generatedBuildList.get(
          database.optConfigs.get(optConfigId)?.generatedBuildListId
        ),
        count: results.length,
        computed: progress?.computed ?? 0,
        skipped: progress?.skipped ?? 0,
      })
      setRunStatus('idle')
      session.set({ found: results.length })
    } catch {
      setRunStatus('searchSaveFailed')
      return
    }
    if (results.length || optConfig.statFilters.every((s) => s.disabled)) return
    setLimitChecks({ search, result: 'checking' })
    checkingLimits.current = true
    // An edit or a new search ends this early. Nobody needs the answer then.
    const result = await checkStatLimits(
      runner,
      searchArgs,
      optConfig.statFilters
    ).catch(() => undefined)
    checkingLimits.current = false
    setLimitChecks((checks) =>
      checks?.search === search ? { search, result } : checks
    )
  }, [
    calc,
    target,
    ref,
    targetRef,
    missingInput,
    cancelRun,
    runner,
    characterKey,
    optConfig,
    filteredWengines,
    discsBySlot,
    numWorkers,
    database,
    optConfigId,
    search,
    session,
    setRunStatus,
  ])

  const onCancel = useCallback(() => {
    cancelRun()
    setRunStatus('idle')
    reportProgress.current?.(undefined)
  }, [cancelRun, setRunStatus])

  useLayoutEffect(() => {
    latestInputs.current = inputs
  })
  useLayoutEffect(() => {
    if (!currentRun.current) {
      if (checkingLimits.current) runner.terminate()
      return
    }
    const started = runInputs.current
    const reasons = Object.keys(started) as StopReason[]
    onCancel()
    session.set({
      stopped:
        reasons.find((key) => started[key] !== latestInputs.current[key]) ??
        'inventory',
    })
  }, [search, numWorkers, database, onCancel, runner, session])

  useLayoutEffect(() => {
    session.onCancel = onCancel
    session.set({
      status: optimizing ? 'running' : failure ? 'failed' : 'idle',
      ready: !missingInput,
      ...(!optimizing && { percent: undefined }),
    })
  }, [session, onCancel, optimizing, failure, missingInput])
  useLayoutEffect(
    () => () => {
      session.onCancel = undefined
      session.set({ status: 'idle', percent: undefined, ready: undefined })
    },
    [session]
  )
  useEffect(() => {
    if (!requested) return
    session.set({ requested: false })
    if (!optimizing) onOptimize()
  }, [requested, session, optimizing, onOptimize])

  // Phones put the results below the filters, out of sight.
  const summary = useRef<HTMLDivElement>(null)
  const shown = useRef(completion?.run)
  useEffect(() => {
    if (!completion || shown.current === completion.run) return
    const box = summary.current?.getBoundingClientRect()
    if (!box?.height) return // hidden behind the Setup tab
    shown.current = completion.run
    if (box.top >= 0 && box.bottom + 80 <= window.innerHeight) return
    summary.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }, [completion])

  // An import can replace a list under the same ID without editing filters.
  const current =
    completion?.search === search && completion.list === generatedBuildList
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
            <ProgressIndicator ref={reportProgress} visible={optimizing} />
          </Stack>
        </CardContent>
      </CardThemed>
      {buildsHeading}
      <EquipConfirmation list={generatedBuildList} />
      {current && (
        <Box
          ref={summary}
          sx={{ scrollMarginTop: `calc(${COMMAND_BAR_BOTTOM} + 8px)` }}
        >
          <SearchSummary {...completion} />
        </Box>
      )}
      {(!ref || target) &&
        (generatedBuildList?.builds.length ? (
          <GeneratedBuildsDisplay
            current={current}
            generatedBuildList={generatedBuildList}
          />
        ) : current && !completion.count ? (
          <NoMatchingBuilds
            discFilters={discFilters}
            limits={
              limitChecks?.search === search ? limitChecks.result : undefined
            }
          />
        ) : (
          runStatus === 'idle' &&
          !current && (
            <Typography aria-live="polite">
              {t(missingInput ? 'beforeSearch' : 'readyToSearch')}
            </Typography>
          )
        ))}
    </>
  )
}

function SearchSummary({ count, computed, skipped }: SearchResult) {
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

function progressPercent({ computed, skipped, total }: Progress) {
  // Rounding down keeps 100% for a finished search
  return total ? Math.floor(((computed + skipped) / total) * 100) : undefined
}

function ProgressIndicator({
  ref,
  visible,
}: {
  ref: Ref<ReportProgress>
  visible: boolean
}) {
  const [progress, setProgress] = useState<Progress>()
  useImperativeHandle(ref, () => setProgress, [])
  const { t } = useTranslation('page_optimize')
  if (!visible) return null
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
