import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useStableValue } from '@genshin-optimizer/common/react-util'
import type { Unit } from '@genshin-optimizer/common/util'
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
  targetUnit,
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
import UpgradeIcon from '@mui/icons-material/Upgrade'
import { Stack, Typography } from '@mui/material'
import { type RefObject, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../OptTargetRow'
import { useTargetAgent } from '../targetChoice'
import { ExpandablePanel, MissingInput, MissingTarget } from './ExpandablePanel'
import { useBangbooEffect } from './useBangbooEffect'

type Props = {
  targetRef: RefObject<OptTargetHandle | null>
  openSetup: (section: string) => void
}

/** Which discs are worth levelling for the open Agent. Works only while open. */
export function UpgradeCandidates(props: Props) {
  const { t } = useTranslation('upgrades')
  return (
    <ExpandablePanel title={t('title')} icon={<UpgradeIcon />}>
      <Typography>{t('intro')}</Typography>
      <Candidates {...props} />
    </ExpandablePanel>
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
  const bangboo = useBangbooEffect()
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
          <MissingTarget
            message={t(resolved.ref ? 'inactiveTarget' : 'missingTarget')}
            targetRef={targetRef}
          />
        )}
        {!hasGear(build) && (
          <MissingInput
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
            bangboo={bangboo}
          />
        </SetupOwnerTag>
      )}
      <UpgradeMethod />
      <Results setup={setup} discs={build.discs} unit={targetUnit(resolved)} />
    </>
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
  const filters = useStableValue({
    useEquipped,
    slot4,
    slot5,
    slot6,
    setFilter2,
    setFilter4,
    allowRainbow,
  })
  return useMemo(
    () =>
      getUpgradeDiscs(
        key,
        [...members, ...protectedAgents],
        filters,
        inventory
      ),
    [key, members, protectedAgents, filters, inventory]
  )
}

type Work = { setup: UpgradeSetup; discs: readonly ICachedDisc[] }
const findCandidates = ({ setup, discs }: Work, signal: AbortSignal) =>
  findUpgrades(setup, discs, signal)

function Results({ setup, discs, unit }: Work & { unit: Unit }) {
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
      {(upgrade) => (
        <UpgradeRow key={upgrade.disc.id} upgrade={upgrade} unit={unit} />
      )}
    </UpgradeResults>
  )
}
