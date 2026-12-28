import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import * as FreedomBlues from '@genshin-optimizer/zzz/formula/meta/disc/FreedomBlues'
import { trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'FreedomBlues'
const [, ch] = trans('disc', key)
const cond = FreedomBlues.conditionals
const buff = FreedomBlues.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.exSpecialHit,
        fields: allAttributeAnomalyKeys.map((attribute) => ({
          title: ch('buildupRes', {
            attribute: `$t(sheet:attributes.${attribute})`,
          }),
          fieldRef: buff[`${attribute}_anomBuildupRes_`].tag,
          showZero: false,
        })),
      },
    },
  ],
})
