import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  anomalySources,
  isMember,
  member0,
  member1,
  member2,
} from '@genshin-optimizer/zzz/formula'
import * as Anton from '@genshin-optimizer/zzz/formula/meta/char/Anton'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { Box, Select } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'

const key: CharacterKey = 'Anton'
const antonId = Number(getCharacterMeta(key).id)
const { sheet, name } = Anton.conditionals.shockSource

/** Whose Shock the extra bout takes its share of. Anton's own until chosen */
export function AntonShockSource() {
  const { t } = useTranslation('char_Anton')
  const calc = useZzzCalcContext()
  const setConditional = useContext(SetConditionalContext)
  const saved = useContext(ConditionalValuesContext).find(
    (c) => c.sheet === sheet && c.condKey === name && c.src === key
  )?.condValue
  if (!calc) return null
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const options = anomalySources([...members].filter(isMember)).filter(
    ({ attribute }) => attribute === 'electric'
  )
  // Optimize loads the shared name table before showing the Character Sheet.
  const agentName = (agent: string) =>
    t(`charNames_gen:${agent}`, { defaultValue: agent })
  const selected = saved || antonId
  const removed = !options.some(({ id }) => id === selected)
  if (options.length === 1 && !removed) return agentName(options[0].key)
  const removedKey = allCharacterKeys.find(
    (agent) => Number(getCharacterMeta(agent).id) === selected
  )
  const removedName = removedKey ? agentName(removedKey) : String(selected)
  return (
    <>
      <Select
        native
        size="small"
        inputProps={{ 'aria-label': t(name) }}
        value={selected}
        onChange={(event) =>
          setConditional(sheet, name, key, null, Number(event.target.value))
        }
      >
        {removed && (
          <option value={selected} disabled>
            {removedName}
          </option>
        )}
        {options.map((agent) => (
          <option key={agent.key} value={agent.id}>
            {agentName(agent.key)}
          </option>
        ))}
      </Select>
      {removed && (
        <Box component="span" sx={{ display: 'block', color: 'warning.main' }}>
          {t('shockSourceRemoved', { agent: removedName })}
        </Box>
      )}
    </>
  )
}
