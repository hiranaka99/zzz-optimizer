import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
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
  SetupOwnerTag,
  TeamEntriesContext,
  targetFrames,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useSetupOwner,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  hasGear,
  UpgradeBasis,
  UpgradeMethod,
  UpgradeResults,
  UpgradeRow,
  useUnchanged,
  useUpgradeWork,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import {
  canBeat,
  compareUpgrades,
  findUpgrades,
  getUpgradeDiscs,
  type UpgradeSetup,
} from '@genshin-optimizer/zzz/solver'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import UpgradeIcon from '@mui/icons-material/Upgrade'
import { Box, Button, CardContent, Stack, Typography } from '@mui/material'
import { type RefObject, useContext, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'
import { useTargetAgent } from '../targetChoice'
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
            startIcon={<UpgradeIcon />}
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
  const { t } = useTranslation('upgrades')
  const { key, equippedDiscs, equippedWengine } = useCharacterContext()!
  const resolved = useResolvedOptTarget()
  const target = useMemo(
    () => targetFrames(resolved, undefined, key),
    [resolved, key]
  )
  const agent = useTargetAgent()
  const team = useTeam(useSetupOwner())
  const calc = useZzzCalcContext()
  const current = useEquippedOptTargetValue()
  const equipped = useDiscs(equippedDiscs)
  const wengine = useWengine(equippedWengine)
  const discs = useUpgradeDiscs()
  // `calc` is already the same until a number changes.
  const [build] = useUnchanged(
    useMemo(
      () => [{ key, wengine, equipped, discs }],
      [key, wengine, equipped, discs]
    )
  )
  const setup = useMemo<UpgradeSetup | undefined>(
    () =>
      calc &&
      target && {
        characterKey: build.key,
        calc,
        target,
        wengine: build.wengine,
        equipped: build.equipped,
      },
    [build, calc, target]
  )
  if (!setup || !hasGear(build))
    return (
      <Stack role="status" spacing={1} sx={{ alignItems: 'flex-start' }}>
        {!setup && (
          <Missing
            message={t(resolved.ref ? 'inactiveTarget' : 'missingTarget')}
            action={t('chooseTarget')}
            onClick={() => {
              targetRef.current?.focus()
              targetRef.current?.click()
            }}
          />
        )}
        {!hasGear(build) && (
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
      {team && (
        <SetupOwnerTag>
          <UpgradeBasis
            agent={agent}
            target={resolved}
            current={current}
            team={team}
          />
        </SetupOwnerTag>
      )}
      <UpgradeMethod />
      <Results setup={setup} discs={build.discs} />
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
  return useMemo(
    () => getUpgradeDiscs(key, members, protectedAgents, filters, inventory),
    [key, members, protectedAgents, filters, inventory]
  )
}

type Work = { setup: UpgradeSetup; discs: readonly ICachedDisc[] }
const findCandidates = ({ setup, discs }: Work, signal: AbortSignal) =>
  findUpgrades(setup, discs, signal)

function Results({ setup, discs }: Work) {
  const { t } = useTranslation('upgrades')
  const work = useMemo(() => ({ setup, discs }), [setup, discs])
  const inputs = useMemo(() => [work], [work])
  const result = useUpgradeWork(inputs, findCandidates).get(work)
  const found = useMemo(
    () => [...(result?.found ?? [])].sort(compareUpgrades),
    [result]
  )
  const failed = result?.state === 'failed'
  const done = found.length === discs.length
  const better = found.filter(canBeat).length
  return (
    <UpgradeResults
      status={
        failed
          ? t('failed')
          : !discs.length
            ? t('noDiscs')
            : done
              ? `${t('checked', { count: discs.length })} ${t('better', { count: better })}`
              : t('checking')
      }
      progress={done || failed ? undefined : found.length / discs.length}
      items={found}
    >
      {(upgrade) => <UpgradeRow key={upgrade.disc.id} upgrade={upgrade} />}
    </UpgradeResults>
  )
}
