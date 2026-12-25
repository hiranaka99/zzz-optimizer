import { valueString } from '@genshin-optimizer/common/util'
import type { BuildGear } from '@genshin-optimizer/zzz/db'
import {
  BuildCalcProvider,
  BuildOptTargetProvider,
  OptTargetSelectedLabel,
  SetupOwnerTag,
  targetMetricKey,
  targetUnit,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Typography } from '@mui/material'
import { type ReactNode, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { useAgentMetric, useTargetAgent } from '../targetChoice'
import {
  Comparison,
  type PinnedBuild,
  useTargetDependsOnGear,
} from './BuildSummary'
import { EquippedSecondStat } from './SecondStat'

type ScoreProps = {
  build: BuildGear
  /** Next to the score of an older search, say which one is new, or leave this
   * one out if they are the same. */
  show?: 'value' | 'now' | 'change'
}

type CalcProps = {
  build: BuildGear
  /** A build's own gear can enable or disable one of the target's hits. */
  resolveForBuild: boolean
}

/** Scores a build and what it is compared with, both for the current target. */
export function CurrentScore({
  pinned,
  equippedValue,
  ...props
}: ScoreProps & {
  pinned?: PinnedBuild
  /** Compare with the equipped gear, which has this value. */
  equippedValue?: number
}) {
  const { available: equippedAvailable } = useResolvedOptTarget()
  const resolveForBuild = useTargetDependsOnGear()
  // A new W-Engine loads its sheet first
  return (
    <Suspense fallback={null}>
      {pinned ? (
        <BuildCalc build={pinned.build} resolveForBuild={resolveForBuild}>
          <ScoreVsPinned
            {...props}
            resolveForBuild={resolveForBuild}
            equippedAvailable={equippedAvailable}
            name={pinned.name}
          />
        </BuildCalc>
      ) : (
        <Score
          {...props}
          resolveForBuild={resolveForBuild}
          equippedAvailable={equippedAvailable}
          base={equippedValue}
        />
      )}
    </Suspense>
  )
}

/** Calculates the target for a build, instead of for what is around it. */
export function BuildCalc({
  build,
  resolveForBuild,
  children,
}: CalcProps & { children: ReactNode }) {
  return (
    <BuildCalcProvider discIds={build.discIds} wengineId={build.wengineId}>
      {resolveForBuild ? (
        <BuildOptTargetProvider>{children}</BuildOptTargetProvider>
      ) : (
        children
      )}
    </BuildCalcProvider>
  )
}

/** The calculator around it has the pinned gear. */
function ScoreVsPinned(
  props: ScoreProps & CalcProps & { equippedAvailable: boolean; name: string }
) {
  return <Score {...props} base={useEquippedOptTargetValue()} />
}

function Score({
  build,
  resolveForBuild,
  ...props
}: ScoreProps &
  CalcProps & {
    equippedAvailable: boolean
    base: number | undefined
    name?: string
  }) {
  return (
    <BuildCalc build={build} resolveForBuild={resolveForBuild}>
      <ScoreText {...props} />
    </BuildCalc>
  )
}

function ScoreText({
  show = 'value',
  base,
  name,
  equippedAvailable,
}: Omit<ScoreProps, 'build'> & {
  equippedAvailable: boolean
  base: number | undefined
  name?: string
}) {
  const { t } = useTranslation('page_optimize')
  const target = useResolvedOptTarget()
  const agent = useTargetAgent()
  const agentMetric = useAgentMetric()
  const value = useEquippedOptTargetValue()
  if (value === undefined || !Number.isFinite(value)) {
    if (
      !target.available &&
      target.hits.some(({ ref }) => ref) &&
      (equippedAvailable || (base !== undefined && Number.isFinite(base)))
    )
      return (
        <Typography variant="body2" color="textSecondary">
          {show === 'now' && `${t('scoreNow')} `}
          {t('buildTargetUnavailable')}
        </Typography>
      )
    return null
  }
  const { ref, several } = target
  const unit = targetUnit(target)
  const score = base !== undefined && valueString(base, unit)
  return (
    <>
      {show !== 'change' && (
        <Typography component="div">
          {show === 'now' && `${t('scoreNow')} `}
          {!several && ref?.sheet === 'stat' ? (
            <SetupOwnerTag>
              {agentMetric('', agent)}
              <OptTargetSelectedLabel formulaRef={ref} inline />
            </SetupOwnerTag>
          ) : (
            agentMetric(t([targetMetricKey(target), 'unknownMetric']), agent)
          )}{' '}
          <strong>{valueString(value, unit)}</strong>
        </Typography>
      )}
      {show !== 'change' && agent && <EquippedSecondStat />}
      {base !== undefined && Number.isFinite(base) && (
        <Comparison
          value={value}
          base={base}
          label={
            name
              ? t('vsBuildScore', { name, score })
              : t('vsEquipped', { score })
          }
        />
      )}
    </>
  )
}
