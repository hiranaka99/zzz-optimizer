import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { useCharacterContext, useTeam } from '@genshin-optimizer/zzz/db-ui'
import {
  type AgentSetup,
  SetupOwnerTag,
  type SquadMember,
  targetUnit,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useSetupOwner,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  UpgradeBasis,
  useAgentSetup,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import TipsAndUpdatesIcon from '@mui/icons-material/TipsAndUpdates'
import { Box, LinearProgress, Stack, Typography } from '@mui/material'
import { type RefObject, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptTargetHandle } from '../../OptTargetRow'
import { useTargetAgent } from '../../targetChoice'
import {
  ExpandablePanel,
  MissingInput,
  MissingTarget,
} from '../ExpandablePanel'
import { useBangbooEffect } from '../useBangbooEffect'
import { agentGroups } from './agentGroups'
import { type ChangeGroup, ChangeGroups } from './ChangeGroups'
import { discGroups } from './discGroups'
import { TrialWengine } from './TrialWengine'
import { useTrialResults } from './useTrialResults'

type Props = {
  targetRef: RefObject<OptTargetHandle | null>
  openSetup: (section: string) => void
}

/**
 * What single changes to the open Agent's build do for the target, without
 * making them. Works only while open.
 */
export function WhatWouldHelp(props: Props) {
  const { t } = useTranslation('whatWouldHelp')
  return (
    <ExpandablePanel title={t('title')} icon={<TipsAndUpdatesIcon />}>
      <Typography>{t('intro')}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('versusCandidates')}
      </Typography>
      <Content {...props} />
    </ExpandablePanel>
  )
}

function Content({ targetRef, openSetup }: Props) {
  const { t } = useTranslation('whatWouldHelp')
  const { key } = useCharacterContext()!
  const target = useResolvedOptTarget()
  const current = useEquippedOptTargetValue()
  const agent = useTargetAgent()
  const owner = useSetupOwner()!
  const team = useTeam(owner)
  const setup = useAgentSetup(owner)
  const bangboo = useBangbooEffect()
  const geared = setup && squadMember(setup, key)
  if (!geared || !team) return null
  const { discs, wengine } = geared
  const missingGear = !(discs.length && wengine) && (
    <MissingInput
      message={t(
        discs.length
          ? 'agent.missingWengine'
          : wengine
            ? 'discs.missing'
            : 'missingGear'
      )}
      action={t('chooseGear')}
      onClick={() => openSetup('eq')}
    />
  )
  if (!target.available)
    return (
      <Stack role="status" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <MissingTarget
          message={t(target.ref ? 'inactiveTarget' : 'missingTarget')}
          targetRef={targetRef}
        />
        {missingGear}
      </Stack>
    )
  return (
    <>
      <SetupOwnerTag>
        <UpgradeBasis
          agent={agent}
          target={target}
          current={current}
          team={team}
          bangboo={bangboo}
        />
      </SetupOwnerTag>
      {missingGear}
      <Typography>{t('relative')}</Typography>
      {!!discs.length && <Typography>{t('discs.stay')}</Typography>}
      <Changes setup={setup} geared={geared} />
      <TrialWengine setup={setup} geared={geared} />
    </>
  )
}

/** The Agent whose gear changes, who can be in another Agent's squad. */
const squadMember = ({ agent, teammates }: AgentSetup, key: CharacterKey) =>
  [agent, ...teammates].find(({ character }) => character.key === key)

/**
 * Every group whose changes don't need any input from the player. A group that
 * needs a missing piece of gear is left out.
 */
const allGroups = (setup: AgentSetup, geared: SquadMember): ChangeGroup[] => [
  ...discGroups(geared),
  ...agentGroups(setup, geared),
]

/** Lists them with one shared progress. */
function Changes({
  setup,
  geared,
}: {
  setup: AgentSetup
  geared: SquadMember
}) {
  const { t } = useTranslation('whatWouldHelp')
  const unit = targetUnit(useResolvedOptTarget())
  const groups = useMemo(() => allGroups(setup, geared), [setup, geared])
  const changes = useMemo(
    () => groups.flatMap(({ rows }) => rows.map(({ change }) => change)),
    [groups]
  )
  const { results, state } = useTrialResults(setup, changes)
  const count = changes.length
  if (!count) return null
  return (
    <>
      <Typography role="status" sx={{ fontWeight: 700 }}>
        {state === 'working'
          ? t('calculating')
          : state === 'failed'
            ? t('failed')
            : t('calculated', { count })}
      </Typography>
      {/* Keeps its height, so that the groups don't move after an edit. */}
      <Box sx={{ height: 8 }}>
        {state === 'working' && (
          <LinearProgress
            aria-label={t('progress')}
            variant="determinate"
            value={(results.size / count) * 100}
            sx={{ height: 8, borderRadius: '4px' }}
          />
        )}
      </Box>
      {state !== 'failed' && (
        <ChangeGroups groups={groups} results={results} unit={unit} />
      )}
    </>
  )
}
