import { useStableValue } from '@genshin-optimizer/common/react-util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { OptConfig } from '@genshin-optimizer/zzz/db'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import { useZzzCalcContext } from '@genshin-optimizer/zzz/formula-ui'
import {
  type BuildSolverArgs,
  gearCanChange,
} from '@genshin-optimizer/zzz/solver'
import { OptimizeLink } from '@genshin-optimizer/zzz/ui/character'
import { Alert, Box, Button, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSecondStat, useSecondStatLabel } from './SecondStat'

type SearchedGear = Pick<BuildSolverArgs, 'target' | 'wengines' | 'discsBySlot'>

/**
 * Says so if no gear of the search can change the target of another Agent. The
 * search would still find builds, but no best one for that target.
 *
 * Needs a `key` of the target, as it keeps its answer until it has the next one.
 */
export function GearEffectWarning({
  agent,
  openSetConditionals,
  ...gear
}: SearchedGear & {
  /** Whose target it is */
  agent: CharacterKey
  filters: OptConfig
  /** Missing if the discs complete no set that has some. */
  openSetConditionals: (() => void) | undefined
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const geared = useCharacterContext()!.key
  const stat = useSecondStat()
  const label = useSecondStatLabel()
  if (!useGearHasNoEffect(gear)) return null
  const names = {
    agent: t(`charNames_gen:${agent}`),
    geared: t(`charNames_gen:${geared}`),
  }
  return (
    <Alert severity="warning">
      <Typography variant="body2">
        {t('gearNoEffect.text', names)}{' '}
        {stat && t('gearNoEffect.secondStat', { stat: label(stat) })}
      </Typography>
      <Typography variant="body2">{t('gearNoEffect.fix', names)}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
        {openSetConditionals && (
          <Button
            variant="outlined"
            color="inherit"
            onClick={openSetConditionals}
            sx={{ minHeight: 44 }}
          >
            {t('setConditionals')}
          </Button>
        )}
        <OptimizeLink characterKey={agent} named sx={{ minHeight: 44 }} />
      </Box>
    </Alert>
  )
}

/**
 * Finds out a moment after the last edit, as preparing the target's formula can
 * take long enough to notice while typing. Until then the last answer stays, so
 * that the warning doesn't come and go with every edit.
 */
function useGearHasNoEffect({
  target,
  wengines,
  discsBySlot,
  filters: { setFilter2, setFilter4, allowRainbow },
}: SearchedGear & { filters: OptConfig }) {
  const characterKey = useCharacterContext()!.key
  const calc = useZzzCalcContext()
  const rules = useStableValue({ setFilter2, setFilter4, allowRainbow })
  const [noEffect, setNoEffect] = useState(false)
  useEffect(() => {
    if (!calc) return
    let current = true
    const timer = setTimeout(async () => {
      const canChange = await gearCanChange({
        characterKey,
        calc,
        target,
        wengines,
        discsBySlot,
        ...rules,
        // Without its W-Engine sheets, a search says itself that it can't run.
      }).catch(() => true)
      if (current) setNoEffect(!canChange)
    }, 200)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [characterKey, calc, target, wengines, discsBySlot, rules])
  return noEffect
}
