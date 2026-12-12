import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Pyrois } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Pyrois'
const [, ch] = trans('char', key)
const cond = Pyrois.conditionals
const buff = Pyrois.buffs
const { stacksFromContamination, stacksFromSwordstorm } =
  mappedStats.char[key].m6

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('contamination'),
        metadata: cond.contamination,
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('core_contamination_addlMult_'),
          fieldRef: buff.core_contamination_addlMult_.tag,
        },
        {
          title: ch('core_totalize_addlMult_'),
          fieldRef: buff.core_totalize_addlMult_.tag,
        },
      ],
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('radiantEdgeStacks', {
          stacksFromContamination,
          stacksFromSwordstorm,
        }),
        metadata: cond.radiantEdgeStacks,
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('windswept'),
        metadata: anomalyMeta.conditionals.windswept,
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_radiantEdge_addlMult_'),
          fieldRef: buff.m6_radiantEdge_addlMult_.tag,
        },
        {
          title: ch('m6_contamination_addlMult_'),
          fieldRef: buff.m6_contamination_addlMult_.tag,
        },
      ],
    },
  ],
})

export default sheet
