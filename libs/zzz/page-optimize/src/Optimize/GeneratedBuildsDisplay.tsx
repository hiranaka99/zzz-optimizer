import { valueString } from '@genshin-optimizer/common/util'
import {
  countStunned,
  type GeneratedBuild,
  type GeneratedBuildList,
  isSameGear,
  planBuildEquip,
  type StatFilterTag,
  wornGear,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  largestHit,
  targetMetricKey,
  useEquippedOptTargetValue,
} from '@genshin-optimizer/zzz/formula-ui'
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { IconButton, Stack, Tooltip, Typography } from '@mui/material'
import { type ComponentProps, memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  bangbooText,
  countConditionals,
  idleFourPiece,
  stunnedText,
} from '../assumptions'
import { useAgentMetric, useTargetAgent } from '../targetChoice'
import { useSearchState } from '../useSearch'
import { BuildRow } from './BuildRow'
import {
  Comparison,
  changeText,
  KeyStats,
  type PinnedBuild,
} from './BuildSummary'
import { CurrentScore } from './CurrentScore'
import { EquipBuild } from './EquipBuild'
import type { PreviousSearch } from './EquipReview'
import { ResultHits, useCurrentHits } from './HitShares'
import { type Pin, PinButton } from './PinButton'
import { SaveBuild } from './SaveBuild'
import { SecondStatValue, secondStatText } from './SecondStat'
import { savedTime, targetBuildName } from './savedBuildName'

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
  const { t } = useTranslation([
    'page_optimize',
    'charNames_gen',
    'bangbooNames_gen',
  ])
  const agentMetric = useAgentMetric()
  const baseValue = useEquippedOptTargetValue()
  const { key } = useCharacterContext()!
  const running = useSearchState((state) => state.status === 'running')
  const {
    builds,
    target,
    targetLabel,
    targetName,
    hits,
    buildDate,
    critMode,
    conditionals,
    bangboo,
    partial,
    targetAgent,
    secondStat,
  } = generatedBuildList
  const currentHits = useCurrentHits(generatedBuildList, current)
  const metric = t([
    targetMetricKey({ several: !!hits, ref: target }),
    'unknownMetric',
  ])
  const valueLabel = agentMetric(
    !hits && target?.sheet === 'stat' && targetLabel ? targetLabel : metric,
    targetAgent
  )
  const previous = useMemo(() => {
    if (current) return undefined
    const parts = [targetName ?? targetLabel ?? t('unknownTarget'), metric]
    if (targetAgent) parts.unshift(t(`charNames_gen:${targetAgent}`))
    // Older lists don't say what they assumed.
    if (critMode) parts.push(t('hitMode', { mode: t(`hitModes.${critMode}`) }))
    if (conditionals) {
      const { stunned, setup, wengine, disc } = countConditionals(
        key,
        conditionals
      )
      const each = hits ?? [{}]
      if (countStunned(each, stunned)) parts.push(stunnedText(t, each, stunned))
      parts.push(t('conditionalsOn', { count: setup + wengine + disc }))
    }
    if (bangboo) parts.push(bangbooText(t, bangboo))
    parts.push(savedTime(t, buildDate))
    return parts.join(' · ')
  }, [
    current,
    targetName,
    targetLabel,
    targetAgent,
    t,
    metric,
    critMode,
    conditionals,
    bangboo,
    hits,
    key,
    buildDate,
  ])
  const scores = builds.map(({ value }) => valueString(value))
  // An integer and a rounded decimal can display the same value with different trailing zeros.
  const rounded = scores.map(Number)
  const seconds = builds.map(({ secondValue }) =>
    secondStat && secondValue !== undefined
      ? secondStatText(secondStat, secondValue)
      : undefined
  )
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
      {/* A rank belongs to its Search. Invalidating a missing item must keep an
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
          hits={currentHits?.hits ?? hits}
          baseHits={currentHits?.equipped}
          valueLabel={valueLabel}
          sameScore={rounded.some(
            (value, other) => other !== i && value === rounded[i]
          )}
          tied={rounded.some(
            (value, other) =>
              other !== i &&
              value === rounded[i] &&
              seconds[other] === seconds[i]
          )}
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
  hits,
  baseHits,
  ...score
}: ResultScoreProps & {
  previous?: PreviousSearch
  list: GeneratedBuildList
  /** Those of the search, if it was for several. */
  hits: ComponentProps<typeof ResultHits>['hits']
  /** What they add to the equipped gear, while the results still apply to it. */
  baseHits: number[] | undefined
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
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { targetAgent } = list
  const listAgent = targetAgent ?? character.key
  const usedAgent = useTargetAgent() ?? character.key
  const number = index + 1
  const title = t('buildNumber', { number })
  const name = t('buildNumberInText', { number })
  return (
    <BuildRow
      build={build}
      title={title}
      name={name}
      score={
        <ResultScore
          {...score}
          current={!previous}
          secondStat={list.secondStat}
        />
      }
      plan={plan}
      tied={tied}
      pinned={pinned}
      discs={discs}
      wengine={wengine}
      // Those of this Agent say little about a hit of another one.
      keyStats={!targetAgent && <KeyStats dim={scoredDim(list, build)} />}
      hits={
        <ResultHits
          build={build}
          hits={hits}
          current={!previous}
          agent={listAgent === usedAgent ? undefined : listAgent}
          equipped={baseHits}
          pinned={pinned}
        />
      }
      idleSet={idleSet}
      actions={
        <>
          {onPin && (
            <PinButton
              pin={{ list: 'results', buildDate: list.buildDate, index }}
              name={name}
              isPinned={pinned?.build === build}
              onPin={onPin}
            />
          )}
          <SaveBuild
            gear={build}
            search={list}
            suggestion={
              targetBuildName(
                t,
                list,
                targetAgent && t(`charNames_gen:${targetAgent}`)
              ) ?? title
            }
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
            targetAgent={targetAgent}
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

/** The metric of its hit, or of the one that added the most to the build. */
function scoredDim(
  { target, hits }: GeneratedBuildList,
  { hitValues }: GeneratedBuild
) {
  const largest =
    hits && hitValues && hits[largestHit(hitValues, (i) => !!hits[i].ref)]?.ref
  // Older lists don't say what each hit added.
  return (largest ?? target ?? hits?.find(({ ref }) => ref)?.ref)?.dim
}

type ResultScoreProps = {
  build: GeneratedBuild
  index: number
  score: string
  valueLabel: string
  /** Another build shows the same score. */
  sameScore: boolean
  /** Another build shows the same score and second stat, if there is one. */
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
  sameScore,
  tied,
  baseValue,
  best,
  pinned,
  current,
  secondStat,
}: ResultScoreProps & {
  current: boolean
  /** That of the search, whatever the player has chosen since. */
  secondStat: StatFilterTag | undefined
}) {
  const { t } = useTranslation('page_optimize')
  const worn = wornGear(useCharacterContext()!)
  return (
    <>
      <Typography>
        {t('buildNumber', { number: index + 1 })}: {valueLabel}{' '}
        <strong>{score}</strong>
      </Typography>
      {secondStat && build.secondValue !== undefined && (
        <SecondStatValue stat={secondStat} value={build.secondValue} />
      )}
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
            !sameScore &&
            !(baseValue !== undefined && isSameGear(best, worn)) && (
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
