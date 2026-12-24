import { valueString } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  type GeneratedBuild,
  type GeneratedBuildList,
  planBuildEquip,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { useEquippedOptTargetValue } from '@genshin-optimizer/zzz/formula-ui'
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { IconButton, Stack, Tooltip, Typography } from '@mui/material'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { countConditionals, idleFourPiece } from '../assumptions'
import { useSearchState } from '../useSearch'
import { BuildRow } from './BuildRow'
import { Comparison, changeText, type PinnedBuild } from './BuildSummary'
import { CurrentScore } from './CurrentScore'
import { EquipBuild, type PreviousSearch } from './EquipBuild'
import { type Pin, PinButton } from './PinButton'
import { SaveBuild } from './SaveBuild'

/**
 * A UI component that renders a list of generated builds
 */
const GeneratedBuildsDisplay = memo(function GeneratedBuildsDisplay({
  current,
  generatedBuildList,
  pinned,
  onPin,
}: {
  current: boolean
  generatedBuildList: GeneratedBuildList
  pinned?: PinnedBuild
  /** Missing if there is no other build to compare. */
  onPin?: (pin: Pin | undefined) => void
}) {
  const { t } = useTranslation('page_optimize')
  const baseValue = useEquippedOptTargetValue()
  const { key } = useCharacterContext()!
  const running = useSearchState((state) => state.status === 'running')
  const {
    builds,
    target,
    targetLabel,
    buildDate,
    critMode,
    conditionals,
    partial,
  } = generatedBuildList
  const metric = target
    ? t([`metric.${target.dim}`, 'unknownMetric'])
    : t('unknownMetric')
  const valueLabel =
    target?.sheet === 'stat' && targetLabel ? targetLabel : metric
  const previous = useMemo(() => {
    if (current) return undefined
    const parts = [targetLabel ?? t('unknownTarget'), metric]
    // Older lists don't say what they assumed.
    if (critMode) parts.push(t('hitMode', { mode: t(`hitModes.${critMode}`) }))
    if (conditionals) {
      const { stunned, setup, wengine, disc } = countConditionals(
        key,
        conditionals
      )
      if (stunned) parts.push(t('assumptions.stunned'))
      parts.push(t('conditionalsOn', { count: setup + wengine + disc }))
    }
    parts.push(
      buildDate ? new Date(buildDate).toLocaleString() : t('unknownTime')
    )
    return parts.join(' · ')
  }, [current, targetLabel, t, metric, critMode, conditionals, key, buildDate])
  const scores = builds.map(({ value }) => valueString(value))
  // An integer and a rounded decimal can display the same value with different trailing zeros.
  const rounded = scores.map(Number)
  return (
    <Stack spacing={1} sx={{ container: 'builds / inline-size' }}>
      {previous && (
        <Typography color="text.secondary" role="status">
          {t('previousSearch', { search: previous })}
          {!running && ` ${t('updatePrevious')}`}
        </Typography>
      )}
      {partial && (
        <Typography sx={{ display: 'flex', gap: 0.5, color: 'warning.light' }}>
          <WarningAmberIcon />
          {t('partialSearch')}
        </Typography>
      )}
      {/* A rank belongs to its run. Invalidating a missing item must keep an
          open review mounted so confirmation can report the conflict. */}
      {builds.map((build, i) => (
        <GeneratedBuildDisplay
          key={`${buildDate}-${i}`}
          build={build}
          index={i}
          score={scores[i]}
          previous={previous}
          list={generatedBuildList}
          baseValue={current ? baseValue : undefined}
          valueLabel={valueLabel}
          tied={rounded.indexOf(rounded[i]) !== rounded.lastIndexOf(rounded[i])}
          best={builds[0]}
          pinned={pinned}
          onPin={onPin}
        />
      ))}
    </Stack>
  )
})
export default GeneratedBuildsDisplay

const GeneratedBuildDisplay = memo(function GeneratedBuildDisplay({
  previous,
  onPin,
  list,
  ...score
}: ResultScoreProps & {
  previous?: PreviousSearch
  list: GeneratedBuildList
  onPin?: (pin: Pin | undefined) => void
}) {
  const { build, index, tied, pinned } = score
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const discs = useDiscs(build.discIds)
  const wengine = useWengine(build.wengineId)
  // The plan reads the current incoming and equipped records from the database.
  const plan = useMemo(
    () => planBuildEquip(database, character.key, build),
    [database, character, build, discs, wengine]
  )
  const idleSet = useMemo(
    () => idleFourPiece(character.key, Object.values(discs), list),
    [character.key, discs, list]
  )
  const { t } = useTranslation('page_optimize')
  const number = index + 1
  const title = t('buildNumber', { number })
  const name = t('buildNumberInText', { number })
  return (
    <BuildRow
      build={build}
      title={title}
      name={name}
      score={<ResultScore {...score} current={!previous} />}
      tied={tied}
      pinned={pinned}
      discs={discs}
      wengine={wengine}
      dim={list.target?.dim}
      idleSet={idleSet}
      actions={
        <>
          {onPin && (
            <PinButton
              pin={{ list: 'results', run: list.buildDate, index }}
              name={name}
              isPinned={pinned?.build === build}
              onPin={onPin}
            />
          )}
          <SaveBuild
            gear={build}
            search={list}
            suggestion={list.targetLabel ?? title}
            button={(open) => (
              <Tooltip title={t('saveBuild.result', { number })}>
                <IconButton sx={{ width: 44, height: 44 }} onClick={open}>
                  <BookmarkAddOutlinedIcon />
                </IconButton>
              </Tooltip>
            )}
          />
          <EquipBuild
            plan={plan}
            build={build}
            name={name}
            previous={previous}
            gain={
              score.baseValue === undefined
                ? undefined
                : changeText(build.value, score.baseValue)
            }
          />
        </>
      }
    />
  )
})

type ResultScoreProps = {
  build: GeneratedBuild
  index: number
  score: string
  valueLabel: string
  tied: boolean
  /** The equipped build's value, while the results still apply to it. */
  baseValue?: number
  best: GeneratedBuild
  pinned?: PinnedBuild
}

/** What the build scored in its search, against the pinned or equipped one. */
function ResultScore({
  build,
  index,
  score,
  valueLabel,
  tied,
  baseValue,
  best,
  pinned,
  current,
}: ResultScoreProps & { current: boolean }) {
  const { t } = useTranslation('page_optimize')
  const { equippedDiscs, equippedWengine } = useCharacterContext()!
  const isEquipped = (other: GeneratedBuild) =>
    other.wengineId === equippedWengine &&
    allDiscSlotKeys.every((slot) => other.discIds[slot] === equippedDiscs[slot])
  return (
    <>
      <Typography>
        {t('buildNumber', { number: index + 1 })}: {valueLabel}{' '}
        <strong>{score}</strong>
      </Typography>
      {pinned ? (
        pinned.build !== build &&
        (pinned.value !== undefined ? (
          <Comparison
            value={build.value}
            base={pinned.value}
            label={t('vsBuild', { name: pinned.name })}
          />
        ) : (
          // The scores of a search don't compare with a saved build's.
          <CurrentScore
            build={build}
            pinned={pinned}
            show={current ? 'change' : 'now'}
          />
        ))
      ) : (
        <>
          {baseValue !== undefined && Number.isFinite(baseValue) && (
            <Comparison
              value={build.value}
              base={baseValue}
              label={t('vsEquipped', { score: valueString(baseValue) })}
            />
          )}
          {/* Wearing build 1 makes this the same comparison */}
          {build !== best &&
            !tied &&
            !(baseValue !== undefined && isEquipped(best)) && (
              <Comparison
                value={build.value}
                base={best.value}
                label={t('vsBuild', {
                  name: t('buildNumberInText', { number: 1 }),
                })}
                muted
              />
            )}
        </>
      )}
      {tied && (
        <Typography variant="body2" color="text.secondary">
          {t('displayedTie')}
        </Typography>
      )}
    </>
  )
}
