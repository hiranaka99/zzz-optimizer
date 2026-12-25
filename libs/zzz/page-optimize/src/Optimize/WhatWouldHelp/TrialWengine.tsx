import {
  ambiguousLevel,
  getLevelString,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedWengine,
  initialWengine,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import {
  type AgentSetup,
  targetUnit,
  useResolvedOptTarget,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  allEffectsOff,
  type SetupChange,
  TrialSheetProvider,
  wengineChange,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { LevelSelect } from '@genshin-optimizer/zzz/ui/level'
import {
  PhaseDropdown,
  useWengineNames,
} from '@genshin-optimizer/zzz/ui/wengine'
import { WengineSelectionModal } from '@genshin-optimizer/zzz/ui/wengine-modals'
import { Box, Button, Stack, Typography } from '@mui/material'
import { Suspense, useCallback, useId, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Gain } from './ChangeGroups'
import { LoadBoundary } from './LoadBoundary'
import { useTriedChanges } from './useTriedChanges'

/** What the player tries out. It only exists here, so it goes with the panel. */
type Trial = {
  wengine: ICachedWengine
  /** Changes to the squad's saved conditionals, in order */
  updates: readonly TeamConditional[]
}

/** The gain from any W-Engine over the equipped one, with the same discs. */
export function TrialWengine({ setup }: { setup: AgentSetup }) {
  const { t } = useTranslation('whatWouldHelp')
  const titleId = useId()
  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
    >
      <Typography id={titleId} component="h3" sx={{ fontWeight: 700 }}>
        {t('wengine.title')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('wengine.intro')}
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        {t('wengine.discsStay')}
      </Typography>
      {/* Keeps the rest of the panel while names or texts load. */}
      <Suspense fallback={t('wengine.loading')}>
        <TrialContent setup={setup} />
      </Suspense>
    </Box>
  )
}

function TrialContent({ setup }: { setup: AgentSetup }) {
  const { t } = useTranslation('whatWouldHelp')
  const { key: member, specialty } = getAgent(setup)
  const [picking, setPicking] = useState<boolean>()
  const [trial, setTrial] = useState<Trial>()
  // The effects, level and phase of the last pick don't fit another W-Engine.
  const pick = (key: WengineKey) =>
    setTrial((last) =>
      last?.wengine.key === key
        ? last
        : { wengine: initialWengine(key), updates: [] }
    )
  return (
    <Stack spacing={1}>
      <Button
        variant="outlined"
        color="inherit"
        aria-haspopup="dialog"
        onClick={() => setPicking(true)}
        sx={{ minHeight: 44, alignSelf: 'flex-start' }}
      >
        {t(trial ? 'wengine.pickOther' : 'wengine.pick')}
      </Button>
      {picking !== undefined && (
        <LoadBoundary
          fallback={<Typography>{t('wengine.pickFailed')}</Typography>}
        >
          <Suspense fallback={<Typography>{t('wengine.loading')}</Typography>}>
            <WengineSelectionModal
              show={picking}
              onHide={() => setPicking(false)}
              onSelect={pick}
              wengineTypeFilter={specialty}
            />
          </Suspense>
        </LoadBoundary>
      )}
      {trial && (
        <PickedWengine
          setup={setup}
          member={member}
          trial={trial}
          setTrial={setTrial}
        />
      )}
    </Stack>
  )
}

function getAgent({ agent }: AgentSetup) {
  const { key } = agent.character
  return { key, specialty: getCharacterMeta(key).specialty }
}

function PickedWengine({
  setup,
  member,
  trial: { wengine, updates },
  setTrial,
}: {
  setup: AgentSetup
  member: AgentSetup['agent']['character']['key']
  trial: Trial
  setTrial: (update: (trial: Trial | undefined) => Trial | undefined) => void
}) {
  const { t } = useTranslation('whatWouldHelp')
  const names = useWengineNames()
  const unit = targetUnit(useResolvedOptTarget())
  const change = useMemo(
    () => wengineChange(setup, member, wengine, updates),
    [setup, member, wengine, updates]
  )
  const { results, state } = useTriedChanges(
    setup,
    useMemo(() => [change], [change])
  )
  const result = results.get(change)
  const edit = (changes: Partial<ICachedWengine>) =>
    setTrial(
      (last) => last && { ...last, wengine: { ...last.wengine, ...changes } }
    )
  const changeConditionals = useCallback(
    (more: readonly TeamConditional[]) =>
      setTrial(
        (last) => last && { ...last, updates: [...last.updates, ...more] }
      ),
    [setTrial]
  )
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
          '& button': { minHeight: 44 },
        }}
      >
        <LevelSelect
          focusMenu
          level={wengine.level}
          milestone={wengine.modification}
          setBoth={({
            level = wengine.level,
            milestone = wengine.modification,
          }) => edit({ level, modification: milestone })}
        />
        <PhaseDropdown
          focusMenu
          phase={wengine.phase}
          setPhase={(phase) => edit({ phase })}
        />
      </Box>
      <div>
        <Typography role="status" component="div">
          {state === 'failed' ? (
            t('wengine.failed')
          ) : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
              <span>{names[wengine.key]}</span>{' '}
              {result ? (
                <Gain result={result} unit={unit} />
              ) : (
                <span>{t('calculating')}</span>
              )}
            </Box>
          )}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          <ComparedWith wengine={setup.agent.wengine} />
        </Typography>
      </div>
      {state !== 'failed' && (
        <LoadBoundary
          key={wengine.key}
          fallback={<Typography>{t('wengine.effectsFailed')}</Typography>}
        >
          <Suspense
            fallback={<Typography>{t('wengine.effectsLoading')}</Typography>}
          >
            <TrialSheetProvider
              setup={setup}
              change={change}
              onConditionals={changeConditionals}
            >
              <EffectsNote setup={setup} change={change} wKey={wengine.key} />
              <Box sx={{ maxWidth: 400 }}>
                <WengineSheetDisplay wengine={wengine} />
              </Box>
            </TrialSheetProvider>
          </Suspense>
        </LoadBoundary>
      )}
    </>
  )
}

/** Says why a W-Engine may look too weak. */
function EffectsNote({
  setup,
  change: { member, conditionals = [] },
  wKey,
}: {
  setup: AgentSetup
  change: SetupChange
  wKey: WengineKey
}) {
  const { t } = useTranslation(['whatWouldHelp', 'page_wengine'])
  const { type } = getWengineStat(wKey)
  // "This W-Engine and character do not have the same specialty, rendering the
  // W-Engine effect invalid." ZZZ 3.4:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/TextMap/TextMap_ENTemplateTb.json#L437374
  if (type !== getAgent(setup).specialty)
    return (
      <Typography>
        {t('wengine.otherSpecialty', {
          specialty: t(`page_wengine:specialty.${type}`),
        })}
      </Typography>
    )
  return (
    allEffectsOff(wKey, member, conditionals) && (
      <Typography>{t('wengine.allOff')}</Typography>
    )
  )
}

function ComparedWith({ wengine }: Pick<AgentSetup['agent'], 'wengine'>) {
  const { t } = useTranslation('whatWouldHelp')
  const names = useWengineNames()
  if (!wengine) return t('wengine.insteadOfNone')
  const { key, level, modification, phase } = wengine
  return (
    <Trans
      t={t}
      i18nKey="wengine.insteadOf"
      values={{
        name: names[key],
        level: ambiguousLevel(level)
          ? getLevelString(level, modification)
          : level,
        phase,
      }}
      components={{ strong: <strong /> }}
    />
  )
}
