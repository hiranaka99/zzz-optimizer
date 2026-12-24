import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import type { BuildGear } from '@genshin-optimizer/zzz/db'
import {
  BuildCalcProvider,
  OptTargetSelectedLabel,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Typography } from '@mui/material'
import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Comparison, type PinnedBuild } from './BuildSummary'

type ScoreProps = {
  build: BuildGear
  /** Next to the score of an older search, say which one is new, or leave this
   * one out if they are the same. */
  show?: 'value' | 'now' | 'change'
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
  // A new W-Engine loads its sheet first
  return (
    <Suspense fallback={null}>
      {pinned ? (
        <BuildCalcProvider
          discIds={pinned.build.discIds}
          wengineId={pinned.build.wengineId}
        >
          <ScoreVsPinned {...props} name={pinned.name} />
        </BuildCalcProvider>
      ) : (
        <Score {...props} base={equippedValue} />
      )}
    </Suspense>
  )
}

/** The calculator around it has the pinned gear. */
function ScoreVsPinned(props: ScoreProps & { name: string }) {
  return <Score {...props} base={useEquippedOptTargetValue()} />
}

function Score({
  build,
  ...props
}: ScoreProps & { base: number | undefined; name?: string }) {
  return (
    <BuildCalcProvider discIds={build.discIds} wengineId={build.wengineId}>
      <ScoreText {...props} />
    </BuildCalcProvider>
  )
}

function ScoreText({
  show = 'value',
  base,
  name,
}: Omit<ScoreProps, 'build'> & { base: number | undefined; name?: string }) {
  const { t } = useTranslation('page_optimize')
  const { ref, tag } = useResolvedOptTarget()
  const value = useEquippedOptTargetValue()
  if (!ref || !tag || value === undefined || !Number.isFinite(value))
    return null
  const unit = getUnitStr(tag.q ?? '')
  const score = base !== undefined && valueString(base, unit)
  return (
    <>
      {show !== 'change' && (
        <Typography component="div">
          {show === 'now' && `${t('scoreNow')} `}
          {ref.sheet === 'stat' ? (
            <OptTargetSelectedLabel formulaRef={ref} inline />
          ) : (
            t([`metric.${ref.dim}`, 'unknownMetric'])
          )}{' '}
          <strong>{valueString(value, unit)}</strong>
        </Typography>
      )}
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
