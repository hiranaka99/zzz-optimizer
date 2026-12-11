import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import type { BuildResult, Progress } from '@genshin-optimizer/game-opt/solver'
import { Solver } from '@genshin-optimizer/game-opt/solver'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  OptConfigProvider,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { toTag } from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from '@genshin-optimizer/zzz/formula-ui'
import {
  createOptimizeConfig,
  getEligibleEquipment,
} from '@genshin-optimizer/zzz/solver'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { BuildsSelector, WorkerSelector } from '@genshin-optimizer/zzz/ui'
import CloseIcon from '@mui/icons-material/Close'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import {
  Box,
  Button,
  CardContent,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import {
  type JSX,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { DiscFilter } from './DiscFilter'
import GeneratedBuildsDisplay from './GeneratedBuildsDisplay'
import { StatFilterCard } from './StatFilterCard'
import { WengineFilter } from './WengineFilter'

type OptimizeProps = { buildsHeading: ReactNode }

export default function Optimize({ buildsHeading }: OptimizeProps) {
  const { key: characterKey } = useCharacterContext()!
  const team = useTeam(characterKey)!
  const { database } = useDatabaseContext()
  const mate = team.teammates.find((t) => t.characterKey === characterKey)
  const optConfigId = mate?.optConfigId

  useEffect(() => {
    if (optConfigId) return
    const newOptConfigId = database.optConfigs.new({
      wEngineTypes: [getCharStat(characterKey).specialty],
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
      <OptimizeWrapper buildsHeading={buildsHeading} />
    </OptConfigProvider>
  )
}

function OptimizeWrapper({ buildsHeading }: OptimizeProps) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const calc = useZzzCalcContext()
  const { key: characterKey } = useCharacterContext()!
  const team = useTeam(characterKey)!
  const { ref } = getTeamFrame0(team)
  const [numWorkers, setNumWorkers] = useState(8)
  const [progress, setProgress] = useState<Progress | undefined>(undefined)
  const { optConfig, optConfigId } = useContext(OptConfigContext)
  const discs = useDataManagerValues(database.discs)
  const wengines = useDataManagerValues(database.wengines)
  const { discsBySlot, wengines: filteredWengines } = useMemo(
    () => getEligibleEquipment(characterKey, optConfig, discs, wengines),
    [characterKey, optConfig, discs, wengines]
  )
  const target = useMemo(() => toTag(ref), [ref])
  const missingSlot = allDiscSlotKeys.find((slot) => !discsBySlot[slot].length)
  const missingInput =
    !target || !calc
      ? t('missingTarget')
      : !filteredWengines.length
        ? t(optConfig.optWengine ? 'missingWengine' : 'equipWengine')
        : missingSlot
          ? t('missingDisc', { slot: missingSlot })
          : undefined

  const [optimizing, setOptimizing] = useState(false)

  // Provides a function to cancel the work
  const cancelToken = useRef(() => {})
  //terminate worker when component unmounts
  useEffect(() => () => cancelToken.current(), [])

  const currentSolver = useRef<Solver<string> | null>(null)
  // Saving the first result assigns a list ID and revalidates the filters.
  // Only edits to search inputs should make the result out of date.
  const { generatedBuildListId: _listId, ...filters } = optConfig
  const search = useMemo(
    () => Symbol(),
    [
      calc,
      target,
      characterKey,
      optConfigId,
      discs,
      wengines,
      JSON.stringify(filters),
    ]
  )
  const [completion, setCompletion] = useState<{
    search: symbol
    empty: boolean
  }>()

  const onOptimize = useCallback(async () => {
    if (!calc || !target || missingInput) return
    const cancelled = new Promise<void>((r) => (cancelToken.current = r))
    setProgress(undefined)
    setCompletion(undefined)
    setOptimizing(true)
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0))
    })

    cancelled.then(() => currentSolver.current?.terminate('user cancelled'))
    let optimizer: Solver<string> | null = null
    let results: BuildResult<string>[] = []
    try {
      const cfg = createOptimizeConfig({
        characterKey,
        calc,
        frames: [{ tag: target, multiplier: 1 }],
        statFilters: optConfig.statFilters.filter((s) => !s.disabled),
        setFilter2: optConfig.setFilter2,
        setFilter4: optConfig.setFilter4,
        allowRainbow: optConfig.allowRainbow,
        wengines: filteredWengines,
        discsBySlot,
        numWorkers,
        numOfBuilds: optConfig.maxBuildsToShow,
        setProgress,
      })
      if (cfg) {
        currentSolver.current = optimizer = new Solver(cfg)
        results = await optimizer.results
        // a newer run replaced us, let it own the state
        if (currentSolver.current !== optimizer) return
      }
    } catch {
      return
    } finally {
      // skip cleanup if a newer run replaced us
      if (currentSolver.current === optimizer) {
        currentSolver.current = null
        cancelToken.current = () => {}
        setOptimizing(false)
      }
    }
    // Save results to optConfig
    database.optConfigs.newOrSetGeneratedBuildList(optConfigId, {
      builds: results.map(({ ids, value }) => ({
        wengineId: ids[0],
        discIds: objKeyMap(allDiscSlotKeys, (_slot, index) => ids[index + 1]),
        value,
      })),
      buildDate: Date.now(),
    })
    setCompletion({ search, empty: !results.length })
  }, [
    calc,
    target,
    missingInput,
    characterKey,
    optConfig,
    filteredWengines,
    discsBySlot,
    numWorkers,
    database.optConfigs,
    optConfigId,
    search,
  ])

  const onCancel = useCallback(() => {
    cancelToken.current()
    setOptimizing(false)
    setProgress(undefined)
  }, [cancelToken, setProgress])

  const current = completion?.search === search
  return (
    <>
      <CardThemed>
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
              <WengineFilter wengines={filteredWengines} />
              <DiscFilter discsBySlot={discsBySlot} />
            </Box>

            {missingInput && (
              <Typography role="status">{missingInput}</Typography>
            )}
            {current && completion.empty && (
              <Typography role="status">{t('noBuilds')}</Typography>
            )}
            {progress && (optimizing || current) && (
              <ProgressIndicator progress={progress} />
            )}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <BuildsSelector
                maxBuildsToShow={optConfig.maxBuildsToShow}
                optConfigId={optConfigId}
              />
              <WorkerSelector
                numWorkers={numWorkers}
                setNumWorkers={setNumWorkers}
              />
              <Button
                disabled={!optimizing && !!missingInput}
                onClick={optimizing ? onCancel : onOptimize}
                color={optimizing ? 'error' : 'primary'}
                startIcon={optimizing ? <CloseIcon /> : <TrendingUpIcon />}
              >
                {optimizing ? t('cancel') : t('opt')}
              </Button>
            </Box>
          </Stack>
        </CardContent>
      </CardThemed>
      {buildsHeading}
      <GeneratedBuildsDisplay current={current} />
    </>
  )
}

function Monospace({ value }: { value: number }): JSX.Element {
  const str = value.toLocaleString()
  return (
    <Box component="span" sx={{ fontFamily: 'Monospace', display: 'inline' }}>
      {str}
    </Box>
  )
}
function ProgressIndicator(props: { progress: Progress }) {
  const { t } = useTranslation('page_optimize')
  const { computed, remaining, skipped, total } = props.progress
  const unskipped = computed + remaining

  const remRatio = remaining
    ? (remaining / unskipped) * (Math.log1p(unskipped) / Math.log1p(total))
    : 0
  return (
    <Box>
      <Typography>
        {t('computed')}: <Monospace value={computed} /> /{' '}
        <Monospace value={unskipped} />{' '}
      </Typography>
      <Typography>
        {t('computedAndSkipped')}: <Monospace value={computed + skipped} /> /{' '}
        <Monospace value={total} />
      </Typography>
      <LinearProgress // ideally, it should be | <computed> | <remaining> | <skipped> |
        variant="determinate"
        value={(1 - remRatio) * 100}
        sx={{ height: 10, borderRadius: 5 }}
      />
    </Box>
  )
}
