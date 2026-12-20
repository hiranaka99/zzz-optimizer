import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  anomalySources,
  ariaAbloomSelection,
  isMember,
  member0,
  member1,
  member2,
  missingPromeiaConversion,
  own,
} from '@genshin-optimizer/zzz/formula'
import type * as Aria from '@genshin-optimizer/zzz/formula/meta/char/Aria'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box, Select } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'

const sheet = 'Aria'
const name = 'abloomContributor' satisfies keyof typeof Aria.conditionals

export function AriaAbloomStatus() {
  const { t } = useTranslation('char_Aria')
  const calc = useZzzCalcContext()
  const set = useContext(SetConditionalContext)
  if (!calc) return null
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const options = anomalySources([...members].filter(isMember))
  const saved = calc.compute(ariaAbloomSelection.saved).val
  const resolved = calc.compute(ariaAbloomSelection.resolved).val
  const source = options.find(({ id }) => id === resolved)
  const agentName = (key: string) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  const removed =
    saved && !source
      ? allCharacterKeys.find(
          (key) => Number(getCharacterMeta(key).id) === saved
        )
      : undefined
  const missingName = removed ? agentName(removed) : String(saved)
  const warnings = []
  if (!source) {
    if (saved) {
      warnings.push(
        t(
          removed && members.has(removed)
            ? 'abloomUnsupported'
            : 'abloomRemoved',
          { agent: missingName }
        )
      )
    } else {
      warnings.push(t(options.length ? 'abloomAmbiguous' : 'abloomMissing'))
    }
  } else if (
    calc.compute(own.char.lvl).val !==
    calc.compute(own.char.lvl.withTag({ src: source.key })).val
  ) {
    warnings.push(t('abloomLevel'))
  }
  if (calc.compute(missingPromeiaConversion).val)
    warnings.push(t('abloomPromeia'))
  return (
    <Box component="span" sx={{ display: 'grid', gap: 0.5 }}>
      <span>{t(name)}</span>
      <Select
        native
        size="small"
        inputProps={{ 'aria-label': t(name) }}
        value={saved}
        onChange={(event) =>
          set(sheet, name, sheet, null, Number(event.target.value))
        }
      >
        <option value={0}>{t('abloomAuto')}</option>
        {!!saved && !source && (
          <option value={saved} disabled>
            {missingName}
          </option>
        )}
        {options.map(({ key, id }) => (
          <option key={key} value={id}>
            {agentName(key)}
          </option>
        ))}
      </Select>
      {source && (
        <span>
          {t(saved ? 'abloomSelected' : 'abloomInferred', {
            agent: agentName(source.key),
            attribute: t(`sheet:attributes.${source.attribute}`),
          })}
        </span>
      )}
      {warnings.map((message) => (
        <Box component="span" key={message} sx={{ color: 'warning.main' }}>
          {message}
        </Box>
      ))}
      <span>{t('abloomAssumption')}</span>
    </Box>
  )
}
