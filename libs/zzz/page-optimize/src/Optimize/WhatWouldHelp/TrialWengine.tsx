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
  type SquadMember,
  targetUnit,
  useResolvedOptTarget,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  allEffectsOff,
  TrialSheetProvider,
  type WengineChange,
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
import {
  type Dispatch,
  type SetStateAction,
  Suspense,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ResultGain } from './ChangeGroups'
import { LoadBoundary } from './LoadBoundary'
import { useTrialResults } from './useTrialResults'

/** What the player tries out. It only exists here, so it goes with the panel. */
type PickedTrial = {
  wengine: ICachedWengine
  /** Changes to the squad's saved conditionals, in order */
  updates: readonly TeamConditional[]
}

type SetupProps = {
  setup: AgentSetup
  /** The member of the setup's squad who tries out the W-Engine */
  geared: SquadMember
}

/** The gain from any W-Engine over the equipped one, with the same discs. */
export function TrialWengine(props: SetupProps) {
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
        <TrialContent {...props} />
      </Suspense>
    </Box>
  )
}

function TrialContent({ setup, geared }: SetupProps) {
  const { t } = useTranslation('whatWouldHelp')
  const { key } = geared.character
  const [picking, setPicking] = useState<boolean>()
  const [trial, setTrial] = useState<PickedTrial>()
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
              wengineTypeFilter={getCharacterMeta(key).specialty}
            />
          </Suspense>
        </LoadBoundary>
      )}
      {trial && (
        <PickedWengine
          setup={setup}
          geared={geared}
          trial={trial}
          setTrial={setTrial}
        />
      )}
    </Stack>
  )
}

function PickedWengine({
  setup,
  geared,
  trial: { wengine, updates },
  setTrial,
}: SetupProps & {
  trial: PickedTrial
  setTrial: Dispatch<SetStateAction<PickedTrial | undefined>>
}) {
  const { t } = useTranslation('whatWouldHelp')
  const names = useWengineNames()
  const unit = targetUnit(useResolvedOptTarget())
  const change = useMemo(
    () => wengineChange(setup, geared.character.key, wengine, updates),
    [setup, geared, wengine, updates]
  )
  const { results, state } = useTrialResults(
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
                <ResultGain result={result} unit={unit} />
              ) : (
                <span>{t('calculating')}</span>
              )}
            </Box>
          )}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          <ComparedWith wengine={geared.wengine} />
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
              <EffectsNote change={change} />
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
  change: { member, build, conditionals },
}: {
  change: WengineChange
}) {
  const { t } = useTranslation(['whatWouldHelp', 'page_wengine'])
  const { key } = build.wengine
  const { type } = getWengineStat(key)
  // "This W-Engine and character do not have the same specialty, rendering the
  // W-Engine effect invalid." ZZZ 3.4:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/TextMap/TextMap_ENTemplateTb.json#L437374
  if (type !== getCharacterMeta(member).specialty)
    return (
      <Typography>
        {t('wengine.otherSpecialty', {
          specialty: t(`page_wengine:specialty.${type}`),
        })}
      </Typography>
    )
  return (
    allEffectsOff(key, member, conditionals) && (
      <Typography>{t('wengine.allOff')}</Typography>
    )
  )
}

function ComparedWith({ wengine }: Pick<SquadMember, 'wengine'>) {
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
