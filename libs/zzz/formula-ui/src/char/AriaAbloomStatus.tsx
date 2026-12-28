import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  anomalySources,
  ariaAbloomSelection,
  own,
} from '@genshin-optimizer/zzz/formula'
import type * as Aria from '@genshin-optimizer/zzz/formula/meta/char/Aria'
import { Box } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'
import { agentLabels, squadMembers } from './agentOptions'
import { SheetSelect } from './SheetSelect'

const sheet = 'Aria'
const name = 'abloomContributor' satisfies keyof typeof Aria.conditionals

export function AriaAbloomStatus() {
  const { t } = useTranslation('char_Aria')
  const calc = useZzzCalcContext()
  const set = useContext(SetConditionalContext)
  const { agentName, missingAgent, agentOptions } = agentLabels(t)
  if (!calc) return null
  const members = squadMembers(calc)
  const options = anomalySources(members)
  const saved = calc.compute(ariaAbloomSelection.saved).val
  const resolved = calc.compute(ariaAbloomSelection.resolved).val
  const source = options.find(({ id }) => id === resolved)
  const removed = saved && !source ? missingAgent(saved) : undefined
  let warning: string | undefined
  if (removed) {
    warning = t(
      removed.key && members.includes(removed.key)
        ? 'abloomUnsupported'
        : 'abloomRemoved',
      { agent: removed.label }
    )
  } else if (!source) {
    warning = t(options.length ? 'abloomAmbiguous' : 'abloomMissing')
  } else if (
    calc.compute(own.char.lvl).val !==
    calc.compute(own.char.lvl.withTag({ src: source.key })).val
  ) {
    warning = t('abloomLevel')
  }
  return (
    <Box component="span" sx={{ display: 'grid', gap: 0.5 }}>
      <span>{t(name)}</span>
      <SheetSelect
        label={t(name)}
        value={saved}
        onChange={(value) => set(sheet, name, sheet, null, value)}
      >
        <option value={0}>{t('abloomAuto')}</option>
        {agentOptions(options, removed)}
      </SheetSelect>
      {source && (
        <span>
          {t(saved ? 'abloomSelected' : 'abloomInferred', {
            agent: agentName(source.key),
            attribute: t(`sheet:attributes.${source.attribute}`),
          })}
        </span>
      )}
      {warning && (
        <Box component="span" sx={{ color: 'warning.main' }}>
          {warning}
        </Box>
      )}
      <span>{t('abloomAssumption')}</span>
    </Box>
  )
}
