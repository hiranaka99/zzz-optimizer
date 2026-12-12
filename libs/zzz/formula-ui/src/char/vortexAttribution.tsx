import { valueString } from '@genshin-optimizer/common/util'
import {
  type Document,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import {
  isMember,
  member0,
  member1,
  member2,
  Velina,
  vortexChoices,
  vortexSelection,
  windContributorId,
} from '@genshin-optimizer/zzz/formula'
import { Box } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'
import { trans } from '../util'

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
  const setConditional = useContext(SetConditionalContext)
  const { rows } = useCharCatalogRows('Velina', calc)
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
    return contributor ? t(`vortexAttributes.${contributor.attribute}`) : '—'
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
    if (owner.key !== 'Velina')
      return t('vortexOtherOwner', { owner: agentName(owner.key) })
    const read = rows
      .find(
        ({ entry }) => entry.name === `vortexDmgInst_${contributor.attribute}`
      )
      ?.reads.get('anomalyDmg')
    return read ? valueString(calc.compute(read).val) : '—'
  }
  const options = field === 'vortexContributor' ? contributors : owners
  const selected = calc.compute(
    field === 'windContributor' ? windContributorId : vortexSelection[field]
  ).val
  const choice = options.find(({ id }) => id === selected)
  if (!options.length) return '—'
  if (options.length === 1) return agentName(options[0].key)
  const { sheet, name } = Velina.conditionals[field]
  return (
    <>
      <Box
        component="select"
        aria-label={t(field)}
        value={choice?.id ?? 0}
        sx={{
          font: 'inherit',
          color: 'text.primary',
          bgcolor: 'background.paper',
          borderRadius: 1,
          px: 1,
          py: 0.5,
        }}
        onChange={(event) =>
          setConditional(
            sheet,
            name,
            'Velina',
            null,
            Number(event.target.value)
          )
        }
      >
        <option value={0}>{t('vortexChoose')}</option>
        {options.map(({ id, key }) => (
          <option key={key} value={id}>
            {agentName(key)}
          </option>
        ))}
      </Box>
      {warn && !choice && (
        <Box component="span" sx={{ display: 'block', color: 'warning.main' }}>
          {t('windAbloomMissingContributor')}
        </Box>
      )}
    </>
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
