import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { BuildResult, Progress } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { GeneratedBuildList, ICachedDisc } from '@genshin-optimizer/zzz/db'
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
import CloseIcon from '@mui/icons-material/Close'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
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
import { TabContent } from '../TabContent'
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
type RunStatus =
  | 'idle'
  | 'running'
  | 'searchStartFailed'
  | 'searchFailed'
  | 'searchSaveFailed'
type ReportProgress = (progress: Progress | undefined) => void

// Inventory order breaks ties. Compare only replaced records and leave
// lock/trash out of the search key, while filters still see the live discs.
function useDiscSearchKey(discs: readonly ICachedDisc[]) {
  const [previous, setPrevious] = useState(discs)
  if (previous === discs) return previous
  if (
    previous.length === discs.length &&
    discs.every((disc, i) => {
      const old = previous[i]
      return (
        disc === old ||
        (disc.id === old.id &&
          disc.location === old.location &&
          disc.slotKey === old.slotKey &&
          disc.setKey === old.setKey &&
          disc.rarity === old.rarity &&
          disc.level === old.level &&
          disc.mainStatKey === old.mainStatKey &&
          disc.substats.length === old.substats.length &&
          disc.substats.every(
            ({ key, upgrades }, j) =>
              key === old.substats[j].key &&
              upgrades === old.substats[j].upgrades
          ))
      )
    })
  )
    return previous
  setPrevious(discs)
  return discs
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
  const luminizeNotices = useLuminizeTargetNotices()
  const perfectPitch =
    ref?.sheet === 'Aria' && ref.name === 'perfectPitchAbloomDmg'
  const [numWorkers, setNumWorkers] = useState(defaultWorkerCount)
  const reportProgress = useRef<ReportProgress>(null)
  const discFilters = useRef<HTMLButtonElement>(null)
  const wengineFilters = useRef<HTMLButtonElement>(null)
  const { optConfig, optConfigId } = useContext(OptConfigContext)
  const discs = useDataManagerValues(database.discs)
  const discSearchKey = useDiscSearchKey(discs)
  const wengines = useDataManagerValues(database.wengines)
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
  const missingInput =
    !target || !calc || !filteredWengines.length || !!missingSlots.length

  const optimizing = runStatus === 'running'
  const failure = runStatus === 'idle' || optimizing ? undefined : runStatus

  const [runner] = useState(() => new OptimizeRunner())
  const currentRun = useRef<symbol | null>(null)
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
      wengines,
      JSON.stringify(filters),
    ]
  )
  const [completion, setCompletion] = useState<
    SearchResult & { search: symbol; list: GeneratedBuildList | undefined }
  >()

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
    setCompletion(undefined)
    setRunStatus('running')
    let progress: Progress | undefined
    let results: BuildResult<string>[]
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 0))
      })
      if (currentRun.current !== run) return
      const searchCalc = await calculatorForWengines(calc, [
        ...new Set(filteredWengines.map(({ key }) => key)),
      ])
      if (currentRun.current !== run) return
      const request = createOptimizeRequest({
        characterKey,
        calc: searchCalc,
        frames: [{ tag: target, multiplier: 1 }],
        statFilters: optConfig.statFilters.filter((s) => !s.disabled),
        setFilter2: optConfig.setFilter2,
        setFilter4: optConfig.setFilter4,
        allowRainbow: optConfig.allowRainbow,
        wengines: filteredWengines,
        discsBySlot,
        numWorkers,
        numOfBuilds: optConfig.maxBuildsToShow,
      })
      results = await runner.run(request, (update) => {
        if (currentRun.current !== run) return
        progress = update
        reportProgress.current?.(update)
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
        search,
        list: database.generatedBuildList.get(
          database.optConfigs.get(optConfigId)?.generatedBuildListId
        ),
        count: results.length,
        computed: progress?.computed ?? 0,
        skipped: progress?.skipped ?? 0,
      })
      setRunStatus('idle')
    } catch {
      setRunStatus('searchSaveFailed')
    }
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
    setRunStatus,
  ])

  const onCancel = useCallback(() => {
    cancelRun()
    setRunStatus('idle')
    reportProgress.current?.(undefined)
  }, [cancelRun, setRunStatus])

  useLayoutEffect(() => {
    if (currentRun.current) onCancel()
  }, [search, numWorkers, database, onCancel])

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
              <Button
                size="large"
                sx={{
                  minHeight: 48,
                  minWidth: 168,
                  fontWeight: 'bold',
                  width: { xs: '100%', sm: 'auto' },
                }}
                disabled={!optimizing && missingInput}
                onClick={optimizing ? onCancel : onOptimize}
                color={optimizing ? 'error' : 'primary'}
                startIcon={optimizing ? <CloseIcon /> : <TrendingUpIcon />}
              >
                {optimizing ? t('cancel') : failure ? t('retry') : t('opt')}
              </Button>
            </Box>
            <ProgressIndicator ref={reportProgress} visible={optimizing} />
          </Stack>
        </CardContent>
      </CardThemed>
      {buildsHeading}
      <EquipConfirmation list={generatedBuildList} />
      {current && <SearchSummary {...completion} />}
      {(!ref || target) &&
        (generatedBuildList?.builds.length ? (
          <GeneratedBuildsDisplay
            current={current}
            generatedBuildList={generatedBuildList}
          />
        ) : current && !completion.count ? (
          <NoMatchingBuilds discFilters={discFilters} />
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
