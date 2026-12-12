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
        label: ch('mirage'),
        metadata: cond.mirage,
        fields: [
          {
            title: ch('core_mirage_ult_crit_dmg_'),
            fieldRef: buff.core_mirage_ult_crit_dmg_.tag,
          },
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('sunflare'),
        metadata: cond.sunflare,
        fields: [
          {
            title: ch('core_sunflare_enerRegen_'),
            fieldRef: buff.core_sunflare_enerRegen_.tag,
          },
          {
            title: ch('core_sunflare_common_dmg_'),
            fieldRef: buff.core_sunflare_common_dmg_.tag,
          },
        ],
      },
    },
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
  ability: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('ability_crit_dmg_'),
          fieldRef: buff.ability_crit_dmg_.tag,
        },
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [{ title: ch('m1_crit_'), fieldRef: buff.m1_crit_.tag }],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        { title: ch('m4_shield'), fieldRef: Pyrois.formulas.m4_shield.tag },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('sunsHaloShield'),
        metadata: cond.sunsHaloShield,
        fields: [{ title: ch('m4_dazeInc_'), fieldRef: buff.m4_dazeInc_.tag }],
      },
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
