import { NumberInputLazy } from '@genshin-optimizer/common/ui'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as JoyauDore from '@genshin-optimizer/zzz/formula/meta/wengine/JoyauDore'
import { InputAdornment, Stack } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { fieldForBuff } from '../../char/sheetUtil'
import { useZzzCalcContext } from '../../hooks'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'JoyauDore'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = JoyauDore.conditionals
const buff = JoyauDore.buffs

function BuildupCoverage() {
  const { t } = useTranslation('equipment')
  const calc = useZzzCalcContext()
  const { src, dst } = useContext(TagContext)
  const { srcDisplay } = useContext(SrcDstDisplayContext)
  const values = useContext(ConditionalValuesContext)
  const set = useContext(SetConditionalContext)
  const value = (name: string, member: string) =>
    values.find(
      (c) =>
        c.sheet === key &&
        c.condKey === name &&
        c.src === member &&
        c.dst === null
    )?.condValue ?? 0

  // The stack selector can contain rows from more than one wearer.
  if (
    !src ||
    src !== dst ||
    value(cond.windExSpecialUsed.name, src) !== cond.windExSpecialUsed.max ||
    !calc?.compute(read(buff.cond_windswept_buff_.tag)).val
  )
    return null

  const { name } = cond.buildupMissed
  return (
    <Stack spacing={1}>
      {Object.keys(srcDisplay).map((member) => {
        const label = t('wengine_JoyauDore.buildupCoverage', {
          agent: t(`charNames_gen:${member}`, { defaultValue: member }),
        })
        return (
          <Stack
            key={member}
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <span>{label}</span>
            <NumberInputLazy
              float
              size="small"
              sx={{ width: '12ch', flexShrink: 0 }}
              slotProps={{
                htmlInput: {
                  min: 0,
                  max: 100,
                  inputMode: 'decimal',
                  'aria-label': label,
                },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">%</InputAdornment>
                  ),
                },
              }}
              value={Number((100 - value(name, member) * 100).toFixed(8))}
              onChange={(percent) =>
                set(key, name, member, null, (100 - percent) / 100)
              }
            />
          </Stack>
        )
      })}
    </Stack>
  )
}

const sheet: UISheetElement = {
  title: chg('phase'),
  img: icon,
  documents: [
    {
      type: 'text',
      text: (
        <PhaseWrapper wKey={key}>
          {(phase) => chg(`phaseDescs.${phase - 1}`)}
        </PhaseWrapper>
      ),
    },
    {
      type: 'fields',
      fields: [fieldForBuff(buff.passive_anomProf)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond_windExSpecialUsed'),
        metadata: cond.windExSpecialUsed,
        fields: [
          fieldForBuff(buff.cond_vortex_buff_),
          fieldForBuff(buff.cond_windswept_buff_),
          fieldForBuff(buff.cond_anomProf),
          { title: null, fieldValue: <BuildupCoverage /> },
        ],
      },
    },
  ],
}

export default sheet
