import {
  ConditionalValuesContext,
  type Document,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import { squadWindswept, Velina } from '@genshin-optimizer/zzz/formula'
import { Box, Stack } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'
import { trans } from '../util'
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
  const setConditional = useContext(SetConditionalContext)
  const event = useWindAbloomEvent()
  const teaParty = calc?.compute(
    read(Velina.buffs.ability_windswept_buff_.tag)
  ).val
  return (
    <Stack component="span" spacing={1}>
      <Box
        component="select"
        aria-label={t(name)}
        value={event}
        sx={{
          font: 'inherit',
          color: 'text.primary',
          bgcolor: 'background.paper',
          borderRadius: 1,
          px: 1,
          py: 0.5,
        }}
        onChange={(e) =>
          setConditional(sheet, name, sheet, null, Number(e.target.value))
        }
      >
        {['off', ...list].map((key, i) => (
          <option
            key={key}
            value={i}
            disabled={key === 'ultimate' && !teaParty}
          >
            {t(`windAbloomOptions.${key}`)}
          </option>
        ))}
      </Box>
      {list[event - 1] === 'ultimate' && !teaParty && (
        <span>{t('windAbloomNeedsAbility')}</span>
      )}
      {!!event && !calc?.compute(squadWindswept).val && (
        <span>{t('windAbloomNeedsWindswept')}</span>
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
