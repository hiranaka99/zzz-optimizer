import {
  ConditionalValuesContext,
  type Document,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import {
  missingPromeiaConversion,
  squadWindswept,
} from '@genshin-optimizer/zzz/formula'
import * as Velina from '@genshin-optimizer/zzz/formula/meta/char/Velina'
import { Stack } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'
import { trans } from '../util'
import { VelinaSelect } from './VelinaSelect'
import { AttributionField } from './vortexAttribution'

const [, ch] = trans('char', 'Velina')
const { sheet, name, list } = Velina.conditionals.windAbloom

function useWindAbloomEvent() {
  return (
    useContext(ConditionalValuesContext).find(
      (c) => c.sheet === sheet && c.condKey === name && c.src === sheet
    )?.condValue ?? 0
  )
}

function WindContributor() {
  const event = useWindAbloomEvent()
  return <AttributionField field="windContributor" warn={!!event} />
}

function WindAbloomEvent() {
  const { t } = useTranslation('char_Velina')
  const calc = useZzzCalcContext()
  const event = useWindAbloomEvent()
  const teaParty = calc?.compute(
    read(Velina.buffs.ability_windswept_buff_.tag)
  ).val
  return (
    <Stack spacing={1}>
      <VelinaSelect field="windAbloom" value={event}>
        {['off', ...list].map((key, i) => (
          <option
            key={key}
            value={i}
            disabled={key === 'ultimate' && !teaParty}
          >
            {t(`windAbloomOptions.${key}`)}
          </option>
        ))}
      </VelinaSelect>
      {list[event - 1] === 'ultimate' && !teaParty && (
        <span>{t('windAbloomNeedsAbility')}</span>
      )}
      {!!event && !calc?.compute(squadWindswept).val && (
        <span>{t('windAbloomNeedsWindswept')}</span>
      )}
      {!!event && !!calc?.compute(missingPromeiaConversion).val && (
        <span>{t('windAbloomPromeiaUnavailable')}</span>
      )}
    </Stack>
  )
}

export const windAbloomDocument: Document = {
  type: 'fields',
  fields: [
    { title: ch(name), fieldValue: <WindAbloomEvent /> },
    { title: ch('windContributor'), fieldValue: <WindContributor /> },
    {
      title: ch('windAbloomMultiplier'),
      fieldRef: Velina.buffs.windAbloomMultiplier.tag,
      toFixed: 0,
      showZero: false,
    },
    {
      title: ch('windAbloomShare'),
      fieldRef: Velina.buffs.windAbloomShare.tag,
      showZero: false,
    },
    {
      title: ch('windAbloomDmg'),
      fieldRef: Velina.formulas.windAbloomDmg.tag,
      showZero: false,
    },
  ],
}
