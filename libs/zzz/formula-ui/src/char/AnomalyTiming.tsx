import { ConditionalsDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import { squadWindsweptDuration } from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { Stack, Typography } from '@mui/material'
import { useZzzCalcContext } from '../hooks'
import { st } from '../sheetTranslate'

export function AnomalyTiming() {
  const { anomTimePassed, vortexWindsweptFirst } = anomalyMeta.conditionals
  const windsweptSeconds = useZzzCalcContext()?.compute(
    squadWindsweptDuration
  ).val
  return (
    <Stack spacing={1}>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: ConditionalsDisplay renders the slider input inside this label. */}
      <label>
        <ConditionalsDisplay
          conditional={{
            metadata: anomTimePassed,
            label: st('anomalyTiming.elapsed'),
            badge: (_, value) => (
              <span aria-hidden style={{ fontVariantNumeric: 'tabular-nums' }}>
                {value}
              </span>
            ),
          }}
        />
      </label>
      <ConditionalsDisplay
        conditional={{
          metadata: vortexWindsweptFirst,
          label: st('anomalyTiming.windsweptFirst'),
        }}
      />
      {windsweptSeconds !== undefined && (
        <Typography variant="body2" sx={{ px: { xs: 2, sm: 0 } }}>
          {st('anomalyTiming.windsweptDuration', {
            seconds: windsweptSeconds,
          })}
        </Typography>
      )}
      <Typography variant="body2" sx={{ px: { xs: 2, sm: 0 } }}>
        {st('anomalyTiming.explanation')}
      </Typography>
    </Stack>
  )
}
