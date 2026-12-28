import { anomalySources } from '@genshin-optimizer/zzz/formula'
import * as Anton from '@genshin-optimizer/zzz/formula/meta/char/Anton'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useSheetSettings } from '../hooks/useSheetSettings'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'
import { agentLabels, squadMembers } from './agentOptions'
import { SheetSelect } from './SheetSelect'

const { sheet, name } = Anton.conditionals.shockSource
const antonId = Number(getCharacterMeta(sheet).id)

/** Whose Shock the extra bout takes its share of. Anton's own until chosen */
export function AntonShockSource() {
  const { t } = useTranslation('char_Anton')
  const calc = useZzzCalcContext()
  const { value, set } = useSheetSettings(sheet)
  const { agentName, missingAgent, agentOptions } = agentLabels(t)
  if (!calc) return null
  const options = anomalySources(squadMembers(calc)).filter(
    ({ attribute }) => attribute === 'electric'
  )
  const selected = value(name) || antonId
  const removed = options.some(({ id }) => id === selected)
    ? undefined
    : missingAgent(selected)
  if (options.length === 1 && !removed) return agentName(options[0].key)
  return (
    <>
      <SheetSelect
        label={t(name)}
        value={selected}
        onChange={(next) => set(name, next)}
      >
        {agentOptions(options, removed)}
      </SheetSelect>
      {removed && (
        <Box component="span" sx={{ display: 'block', color: 'warning.main' }}>
          {t('shockSourceRemoved', { agent: removed.label })}
        </Box>
      )}
    </>
  )
}
