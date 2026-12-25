import { NumberInputLazy } from '@genshin-optimizer/common/ui'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { defaultTeam } from '@genshin-optimizer/zzz/db'
import { useTeam } from '@genshin-optimizer/zzz/db-ui'
import * as JoyauDore from '@genshin-optimizer/zzz/formula/meta/wengine/JoyauDore'
import { InputAdornment, Stack } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { fieldForBuff } from '../../char/sheetUtil'
import {
  useSetConditionals,
  useSetupOwner,
  useSquadConditionals,
  useZzzCalcContext,
} from '../../hooks'
import { teamBuffControl } from '../../teammate/teamBuffDocuments'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'JoyauDore'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = JoyauDore.conditionals
const buff = JoyauDore.buffs

function BuildupCoverage() {
  const calc = useZzzCalcContext()
  const { src } = useContext(TagContext)
  const stacks = useContext(ConditionalValuesContext).find(
    (c) =>
      c.sheet === key &&
      c.condKey === cond.windExSpecialUsed.name &&
      c.src === src
  )
  // Check the wearer's own bonus before duplicate squad AP is suppressed.
  // A teammate card normally targets the main Agent.
  if (
    stacks?.condValue !== cond.windExSpecialUsed.max ||
    !calc?.compute(read({ ...buff.cond_vortex_windswept_buff_.tag, dst: src }))
      .val
  )
    return null
  return <ContributorShares />
}

function ContributorShares() {
  const { t } = useTranslation('equipment')
  // The card scopes its conditionals to the wearer. These belong to each
  // contributor, so read and edit those of the whole squad.
  const main = useSetupOwner()!
  const team = useTeam(main) ?? defaultTeam(main)
  const conditionals = useSquadConditionals(main)
  const set = useSetConditionals(main)
  const { sheet, name: condKey } = cond.buildupMissed
  return (
    <Stack spacing={1}>
      {team.teammates.map(({ characterKey: member }) => {
        const setting = { sheet, condKey, src: member, dst: null }
        const missedShare =
          conditionals.find(
            (c) =>
              c.sheet === setting.sheet &&
              c.condKey === setting.condKey &&
              c.src === setting.src &&
              c.dst === setting.dst
          )?.condValue ?? 0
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
              value={Number((100 - missedShare * 100).toFixed(8))}
              onChange={(percent) =>
                set([{ ...setting, condValue: (100 - percent) / 100 }])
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
          {
            title: ch('cond_vortex_windswept_buff_'),
            fieldRef: buff.cond_vortex_windswept_buff_.tag,
          },
          fieldForBuff(buff.cond_anomProf),
          teamBuffControl(buff.cond_anomProf.tag, <BuildupCoverage />),
        ],
      },
    },
  ],
}

export default sheet
