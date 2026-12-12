import {
  isMember,
  legacyVoidflareDmg,
  member0,
  member1,
  member2,
  ordinarySourceId,
  own,
  Remielle,
  remielleStoredVoidflares,
  voidflareSources,
} from '@genshin-optimizer/zzz/formula'
import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'

export function OrdinaryLuminizeStatus({
  showLegacy = false,
}: {
  showLegacy?: boolean
}) {
  const { t } = useTranslation('char_Remielle')
  const calc = useZzzCalcContext()
  const { rows } = useCharCatalogRows('Remielle', calc)
  if (!calc) return null
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const options = voidflareSources([...members].filter(isMember))
  const id = calc.compute(ordinarySourceId).val
  const source = options.find((option) => option.id === id)
  const legacy = showLegacy && calc.compute(legacyVoidflareDmg).val
  const empty =
    remielleStoredVoidflares(
      calc.compute(
        own.withTag({
          sheet: 'Remielle',
          qt: 'cond',
          q: Remielle.conditionals.storedVoidflares.name,
        })
      ).val
    ) === 0
  const available = rows.some(
    ({ entry }) => entry.name === 'assist_luminize_dmg'
  )
  function status() {
    if (empty) return t('voidflareEmpty')
    if (!source) {
      if (id) return t('voidflareRemoved')
      return t(options.length ? 'voidflareAmbiguous' : 'voidflareMissing')
    }
    const label = t('voidflareSourceLabel', {
      agent: t('charNames_gen:' + source.key, { defaultValue: source.key }),
      attribute: t('sheet:attributes.' + source.attribute),
    })
    if (available) return label
    const unequal =
      calc!.compute(own.char.lvl).val !==
      calc!.compute(own.char.lvl.withTag({ src: source.key })).val
    return (
      label + ' · ' + t(unequal ? 'voidflareLevel' : 'voidflareUnsupported')
    )
  }
  return (
    <Box
      component="span"
      sx={{ color: available ? 'inherit' : 'warning.main' }}
    >
      {status()}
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
