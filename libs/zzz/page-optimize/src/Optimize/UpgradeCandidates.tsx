import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { getTeamFrame0, type ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useProtectedAgents,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  TeamEntriesContext,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  UpgradeBasis,
  UpgradeMethod,
  UpgradeRow,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import {
  compareUpgrades,
  findUpgrades,
  getUpgradeDiscs,
  isBetter,
  type Upgrade,
  type UpgradeSetup,
} from '@genshin-optimizer/zzz/solver'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Box,
  Button,
  CardContent,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import {
  type RefObject,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'
import { useFilterValue } from './useFilterValue'

type Props = {
  targetRef: RefObject<OptTargetHandle | null>
  openSetup: (section: string) => void
}

/** Which discs are worth levelling for the open Agent. Works only while open. */
export function UpgradeCandidates(props: Props) {
  const { t } = useTranslation('upgrades')
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const contentId = useId()
  return (
    <CardThemed role="region" aria-labelledby={titleId}>
      <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>
          <Button
            id={titleId}
            variant="text"
            color="inherit"
            aria-expanded={open}
            aria-controls={open ? contentId : undefined}
            endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            onClick={() => setOpen(!open)}
            sx={{ minHeight: 44, font: 'inherit' }}
          >
            {t('title')}
          </Button>
        </Typography>
        {open && (
          <Stack id={contentId} spacing={1}>
            <Typography>{t('intro')}</Typography>
            <Candidates {...props} />
          </Stack>
        )}
      </CardContent>
    </CardThemed>
  )
}

function Candidates({ targetRef, openSetup }: Props) {
  const { t } = useTranslation(['upgrades', 'page_optimize'])
  const { key, equippedDiscs, equippedWengine } = useCharacterContext()!
  const { ref, tag } = useResolvedOptTarget()
  const team = useTeam(key)
  const calc = useZzzCalcContext()
  const current = useEquippedOptTargetValue()
  const equipped = useDiscs(equippedDiscs)
  const wengine = useWengine(equippedWengine)
  const discs = useUpgradeDiscs()
  const setup = useMemo<UpgradeSetup | undefined>(
    () =>
      calc &&
      tag && { characterKey: key, calc, target: tag, wengine, equipped },
    [key, calc, tag, wengine, equipped]
  )
  const hasGear = !!wengine || Object.values(equipped).some(Boolean)
  if (!setup || !hasGear)
    return (
      <Stack role="status" spacing={1} sx={{ alignItems: 'flex-start' }}>
        {!setup && (
          <Missing
            message={t(ref ? 'inactiveTarget' : 'missingTarget')}
            action={t('chooseTarget')}
            onClick={() => {
              targetRef.current?.focus()
              targetRef.current?.click()
            }}
          />
        )}
        {!hasGear && (
          <Missing
            message={t('missingGear')}
            action={t('chooseGear')}
            onClick={() => openSetup('eq')}
          />
        )}
      </Stack>
    )
  return (
    <>
      {ref && team && (
        <UpgradeBasis
          formulaRef={ref}
          tag={setup.target}
          current={current}
          details={[
            t([
              `page_optimize:metric.${ref.dim}`,
              'page_optimize:unknownMetric',
            ]),
            t('page_optimize:hitMode', {
              mode: t(`page_optimize:hitModes.${getTeamFrame0(team).critMode}`),
            }),
          ].join(' · ')}
          team={team}
        />
      )}
      <UpgradeMethod />
      <Results setup={setup} discs={discs} />
    </>
  )
}

function Missing({
  message,
  action,
  onClick,
}: {
  message: string
  action: string
  onClick: () => void
}) {
  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
    >
      <Typography>{message}</Typography>
      <Button
        variant="outlined"
        color="inherit"
        onClick={onClick}
        sx={{ minHeight: 44 }}
      >
        {action}
      </Button>
    </Box>
  )
}

/** The candidates. It stays the same array until one of them changes. */
function useUpgradeDiscs() {
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const { members } = useContext(TeamEntriesContext)!
  const protectedAgents = useProtectedAgents()
  const inventory = useDataManagerValues(database.discs)
  const { optConfig } = useContext(OptConfigContext)
  const { useEquipped, slot4, slot5, slot6 } = optConfig
  const { setFilter2, setFilter4, allowRainbow } = optConfig
  const filters = useFilterValue({
    useEquipped,
    slot4,
    slot5,
    slot6,
    setFilter2,
    setFilter4,
    allowRainbow,
  })
  const discs = useMemo(
    () => getUpgradeDiscs(key, members, protectedAgents, filters, inventory),
    [key, members, protectedAgents, filters, inventory]
  )
  const [stable, setStable] = useState(discs)
  if (
    stable === discs ||
    (stable.length === discs.length &&
      stable.every((disc, i) => disc === discs[i]))
  )
    return stable
  setStable(discs)
  return discs
}

type Progress = {
  setup: UpgradeSetup
  discs: readonly ICachedDisc[]
  /** Ranked */
  found: Upgrade[]
  failed: boolean
}

/** Leaves the rows alone for a moment, so that they don't jump at every step. */
const showEveryMs = 100

/** The results so far. An edit drops them, and the work still to be done. */
function useUpgrades(setup: UpgradeSetup, discs: readonly ICachedDisc[]) {
  const [progress, setProgress] = useState<Progress>()
  const complete = useRef<Progress>(undefined)
  useEffect(() => {
    // The Setup tab hid the results, and nothing changed since.
    const last = complete.current
    if (last?.setup === setup && last.discs === discs) return
    const controller = new AbortController()
    const { signal } = controller
    async function work() {
      const found: Upgrade[] = []
      function show(failed = false) {
        const ranked = [...found].sort(compareUpgrades)
        const next = { setup, discs, found: ranked, failed }
        if (found.length === discs.length) complete.current = next
        setProgress(next)
      }
      let shown = 0
      try {
        for await (const step of findUpgrades(setup, discs, signal)) {
          found.push(...step)
          if (
            found.length < discs.length &&
            performance.now() - shown < showEveryMs
          )
            continue
          show()
          shown = performance.now()
        }
      } catch (error) {
        if (signal.aborted) return
        console.error(error)
        show(true)
      }
    }
    void work()
    return () => controller.abort()
  }, [setup, discs])
  return progress?.setup === setup && progress.discs === discs
    ? progress
    : undefined
}

const pageSize = 20

function Results({
  setup,
  discs,
}: {
  setup: UpgradeSetup
  discs: readonly ICachedDisc[]
}) {
  const { t } = useTranslation('upgrades')
  const { found = [], failed = false } = useUpgrades(setup, discs) ?? {}
  const [limit, setLimit] = useState(pageSize)
  const list = useRef<HTMLUListElement>(null)
  const done = found.length === discs.length
  const better = found.filter((upgrade) =>
    isBetter(
      upgrade.kind === 'exact' ? upgrade.value : upgrade.best,
      upgrade.current
    )
  ).length
  return (
    <>
      <Typography role="status" sx={{ fontWeight: 700 }}>
        {failed
          ? t('failed')
          : !discs.length
            ? t('noDiscs')
            : done
              ? `${t('checked', { count: discs.length })} ${t('better', { count: better })}`
              : t('checking')}
      </Typography>
      {!done && !failed && (
        <LinearProgress
          aria-label={t('progress')}
          variant="determinate"
          value={(found.length / discs.length) * 100}
          sx={{ height: 8, borderRadius: '4px' }}
        />
      )}
      {!!found.length && (
        <Stack
          ref={list}
          component="ul"
          aria-label={t('list')}
          spacing={0.5}
          sx={{ m: 0, p: 0, container: 'upgrades / inline-size' }}
        >
          {found.slice(0, limit).map((upgrade) => (
            <UpgradeRow key={upgrade.disc.id} upgrade={upgrade} />
          ))}
        </Stack>
      )}
      {found.length > limit && (
        <Button
          variant="outlined"
          color="inherit"
          sx={{ minHeight: 44, alignSelf: 'flex-start' }}
          onClick={() => {
            flushSync(() => setLimit(limit + pageSize))
            // The button can go away. Continue at the first new row.
            const row = list.current?.children[limit]
            if (row instanceof HTMLElement) row.focus()
          }}
        >
          {t('showMore', { count: Math.min(pageSize, found.length - limit) })}
        </Button>
      )}
    </>
  )
}
