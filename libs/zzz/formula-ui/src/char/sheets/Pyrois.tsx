import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Pyrois from '@genshin-optimizer/zzz/formula/meta/char/Pyrois'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import dm from '@genshin-optimizer/zzz/stats/char/Pyrois'
import { fieldForBuff, trans } from '../../util'
import { contaminatedAttributeDocument } from '../anomalyDocuments'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Pyrois'
const [, ch] = trans('char', key)
const cond = Pyrois.conditionals
const buff = Pyrois.buffs
const { stacksFromContamination, stacksFromSwordstorm } = dm.m6

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('mirage'),
        metadata: cond.mirage,
        fields: [agentField(buff.core_mirage_ult_crit_dmg_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('sunflare'),
        metadata: cond.sunflare,
        fields: [
          fieldForBuff(buff.core_sunflare_enerGenRate_),
          agentField(buff.core_sunflare_common_dmg_),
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
        agentField(buff.core_contamination_addlMult_),
        agentField(buff.core_totalize_addlMult_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [agentField(buff.ability_crit_dmg_)],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [agentField(buff.m1_crit_)],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [agentField(Pyrois.formulas.m4_shield)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('sunsHaloShield'),
        metadata: cond.sunsHaloShield,
        fields: [agentField(buff.m4_dazeInc_)],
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
    contaminatedAttributeDocument,
    {
      type: 'fields',
      fields: [
        agentField(buff.m6_radiantEdge_addlMult_),
        agentField(buff.m6_contamination_addlMult_),
      ],
    },
  ],
})

export default sheet
