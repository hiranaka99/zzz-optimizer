import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  type Calculator,
  isMember,
  legacyVoidflareDmg,
  member0,
  member1,
  member2,
  ordinarySourceId,
  own,
  Remielle,
  remielleStoredCount,
  voidflareSources,
} from '@genshin-optimizer/zzz/formula'
import { Box, Select } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'

const { sheet, name } = Remielle.conditionals.voidflareContributor

export function ordinaryStore(calc: Calculator) {
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const options = voidflareSources([...members].filter(isMember))
  const id = calc.compute(ordinarySourceId).val
  const source = options.find((option) => option.id === id)
  return { options, id, source }
}

export function OrdinaryLuminizeStatus({
  onSheet = false,
}: {
  onSheet?: boolean
}) {
  const { t } = useTranslation('char_Remielle')
  const calc = useZzzCalcContext()
  const { rows } = useCharCatalogRows('Remielle', calc)
  const set = useContext(SetConditionalContext)
  const selected =
    useContext(ConditionalValuesContext).find(
      (c) => c.sheet === sheet && c.src === sheet && c.condKey === name
    )?.condValue ?? 0
  if (!calc) return null
  const { options, id, source } = ordinaryStore(calc)
  const agentName = (key: string) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  const removed =
    id && !source
      ? voidflareSources(allCharacterKeys).find((option) => option.id === id)
      : undefined
  const missingName = removed ? agentName(removed.key) : String(id)
  const legacy = onSheet && calc.compute(legacyVoidflareDmg).val
  const empty = calc.compute(remielleStoredCount).val === 0
  const available = rows.some(
    ({ entry }) => entry.name === 'assist_luminize_dmg'
  )
  const status = () => {
    if (empty) return t('voidflareEmpty')
    if (!source) {
      if (id) return t('voidflareRemoved', { agent: missingName })
      return t(options.length ? 'voidflareAmbiguous' : 'voidflareMissing')
    }
    const label = t('voidflareSourceLabel', {
      agent: agentName(source.key),
      attribute: t(`sheet:attributes.${source.attribute}`),
    })
    if (available) return label
    const unequal =
      calc.compute(own.char.lvl).val !==
      calc.compute(own.char.lvl.withTag({ src: source.key })).val
    return `${label} · ${t(unequal ? 'voidflareLevel' : 'voidflareUnsupported')}`
  }
  return (
    <Box
      component="span"
      sx={{ color: available ? 'inherit' : 'warning.main' }}
    >
      {!onSheet && (
        <Box component="span" sx={{ display: 'block', mb: 0.5 }}>
          {t('voidflareSource')}
        </Box>
      )}
      {(!!options.length || !!selected) && (
        <Select
          native
          size="small"
          inputProps={{ 'aria-label': t('voidflareSource') }}
          value={selected}
          onChange={(event) =>
            set(sheet, name, sheet, null, Number(event.target.value))
          }
        >
          <option value={0}>{t('voidflareAuto')}</option>
          {!!selected && !source && (
            <option value={selected} disabled>
              {missingName}
            </option>
          )}
          {options.map(({ key, id }) => (
            <option key={key} value={id}>
              {agentName(key)}
            </option>
          ))}
        </Select>
      )}
      <Box component="span" sx={{ display: 'block' }}>
        {status()}
      </Box>
      {!!legacy && (
        <Box
          component="span"
          sx={{ display: 'block', color: 'text.secondary' }}
        >
          {t('voidflareAnomalyDmg', { value: legacy })}
        </Box>
      )}
    </Box>
  )
}
