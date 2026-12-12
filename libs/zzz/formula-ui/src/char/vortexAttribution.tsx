import { valueString } from '@genshin-optimizer/common/util'
import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  isMember,
  member0,
  member1,
  member2,
  missingPromeiaConversion,
  Velina,
  vortexChoices,
  vortexSelection,
  windContributorId,
} from '@genshin-optimizer/zzz/formula'
import { Box } from '@mui/material'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'
import { trans } from '../util'
import { VelinaSelect } from './VelinaSelect'

const [, ch] = trans('char', 'Velina')
type Choice = keyof typeof vortexSelection | 'windContributor'
type Field = Choice | 'vortexAttribute' | 'vortexCyclone' | 'vortexDamage'

export function AttributionField({
  field,
  warn = false,
}: {
  field: Field
  warn?: boolean
}) {
  const { t } = useTranslation('char_Velina')
  // Optimize loads the shared name table before showing the Character Sheet.
  const agentName = (key: string) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  const calc = useZzzCalcContext()
  if (!calc) return null
  const members = new Set(
    [member0, member1, member2].map((member) =>
      String(calc.compute(member.char.key).val)
    )
  )
  const { owners, contributors } = vortexChoices([...members].filter(isMember))
  const owner = owners.find(
    ({ id }) => id === calc.compute(vortexSelection.vortexOwner).val
  )
  const contributor = contributors.find(
    ({ id }) => id === calc.compute(vortexSelection.vortexContributor).val
  )
  if (field === 'vortexAttribute')
    return contributor ? t(`sheet:attributes.${contributor.attribute}`) : '—'
  if (field === 'vortexCyclone') {
    if (owner?.key !== 'Velina' || !contributor) return '—'
    const addition = read(Velina.buffs.core_windbiteMult_.tag, undefined)
    return t(
      calc.compute(addition).val ? 'sweepingCyclone' : 'condensedCyclone'
    )
  }
  if (field === 'vortexDamage') {
    if (!contributors.length) return t('vortexNoContributor')
    if (!owner) return t('vortexMissingOwner')
    if (!contributor) return t('vortexMissingContributor')
    if (contributor.key === 'Aria') return t('vortexAriaUnavailable')
    if (
      contributor.key === 'Promeia' &&
      calc.compute(missingPromeiaConversion).val
    )
      return t('vortexPromeiaUnavailable')
    return <VortexDamage owner={owner.key} attribute={contributor.attribute} />
  }
  const options = field === 'vortexContributor' ? contributors : owners
  const selected = calc.compute(
    field === 'windContributor' ? windContributorId : vortexSelection[field]
  ).val
  const choice = options.find(({ id }) => id === selected)
  if (!options.length) return '—'
  if (options.length === 1) return agentName(options[0].key)
  return (
    <>
      <VelinaSelect field={field} value={choice?.id ?? 0}>
        <option value={0}>{t('vortexChoose')}</option>
        {options.map(({ id, key }) => (
          <option key={key} value={id}>
            {agentName(key)}
          </option>
        ))}
      </VelinaSelect>
      {warn && !choice && (
        <Box component="span" sx={{ display: 'block', color: 'warning.main' }}>
          {t('windAbloomMissingContributor')}
        </Box>
      )}
    </>
  )
}

function VortexDamage({
  owner,
  attribute,
}: {
  owner: CharacterKey
  attribute: string
}) {
  const calc = useZzzCalcContext()
  const member = useMemo(
    () => calc?.withTag({ src: owner, dst: owner }),
    [calc, owner]
  )
  const { rows } = useCharCatalogRows(owner, member)
  const hit = rows
    .find(({ entry }) => entry.name === `vortexDmgInst_${attribute}`)
    ?.reads.get('anomalyDmg')
  return member && hit ? (
    <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {valueString(member.compute(hit).val)}
    </Box>
  ) : (
    '—'
  )
}

export const vortexAttributionDocument: Document = {
  type: 'fields',
  header: { icon: null, text: ch('vortex') },
  fields: (
    [
      'vortexOwner',
      'vortexContributor',
      'vortexAttribute',
      'vortexCyclone',
      'vortexDamage',
    ] as const
  ).map((field) => ({
    title: ch(field),
    fieldValue: <AttributionField field={field} />,
  })),
}
