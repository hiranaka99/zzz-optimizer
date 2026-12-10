import {
  cmpGE,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { disorderBase } from '../../common/anomaly'
import { customAnomalyDmg, own, ownBuff, percent, register } from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Kafka'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own

/**
 * Hand-typed numbers. These exist only in skill description text, as `{CAL:…}`
 * expressions the stats generator keeps as formula strings (`calcedParams`),
 * so no data map holds them. Source: HakushinData 3.4 `character/1651.json`
 * skill descriptions (also in `char_Kafka_gen.json`). Re-check them after a
 * data bump. Every other number on this sheet is read from the data map.
 */
const desc = {
  // Basic Attack: Torture: "...1% of the original Disorder DMG, plus additional
  // DMG equal to {CAL:110+AvatarSkillLevel(0)*10,1,2}% of Kafka's Anomaly Proficiency."
  basic_lightningSurge: {
    disorder_: 0.01,
    anomProf_: 1.1,
    anomProf_perLvl_: 0.1,
  },
  // EX Special Attack: Nocturne Hunt - Recitative: "...15% of the original
  // Disorder DMG, plus additional DMG equal to
  // {CAL:1040+AvatarSkillLevel(1)*80,1,2}% of Kafka's Anomaly Proficiency."
  exSpecial_lightningSurge: {
    disorder_: 0.15,
    anomProf_: 10.4,
    anomProf_perLvl_: 0.8,
  },
  // Basic Attack: Discordant Echo: "...Polarity Disorder, dealing DMG equal to
  // 25% of the original Disorder DMG, plus additional DMG equal to
  // {CAL:14.2+AvatarSkillLevel(0)*1.15,100,2}% of Kafka's Anomaly Proficiency."
  // Ultimate: Requiem for Yesterday: same, with AvatarSkillLevel(3) (Chain Attack).
  polarityDisorder: {
    disorder_: 0.25,
    anomProf_: 14.2,
    anomProf_perLvl_: 1.15,
  },
} as const

/** `anomProf_ + anomProf_perLvl_ × level`, for the skill's level */
function byLevel(
  level: NumNode,
  {
    anomProf_,
    anomProf_perLvl_,
  }: { anomProf_: number; anomProf_perLvl_: number }
) {
  return sum(anomProf_, prod(level, anomProf_perLvl_))
}

/**
 * One of her Disorder hits (Lightning Surge, Polarity Disorder): `disorder_` of
 * her own Electric Disorder, plus `anomProf_` of her Anomaly Proficiency as
 * flat anomaly DMG on this hit only, so anomaly base DMG bonuses don't scale it.
 * Counts as Electric Disorder DMG. Bounces are not modelled.
 * @param mindscape The Mindscape it needs: zero and hidden below it
 */
function disorderHit(
  name: string,
  disorder_: number | NumNode,
  anomProf_?: NumNode,
  mindscape = 0
) {
  const gate = (node: NumNode) =>
    mindscape ? cmpGE(char.mindscape, mindscape, node) : node
  return customAnomalyDmg(
    name,
    { attribute: 'electric', damageType1: 'disorder' },
    gate(prod(percent(disorder_), disorderBase('electric'))),
    mindscape ? { cond: cmpGE(char.mindscape, mindscape, 'infer', '') } : {},
    ...(anomProf_
      ? [
          ownBuff.combat.anom_flat_dmg.add(
            gate(prod(percent(anomProf_), own.final.anomProf))
          ),
        ]
      : [])
  )
}

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),
  ...disorderHit(
    'core_lightningSurge_dmg',
    dm.core.lightningSurge_disorder_,
    subscript(char.core, dm.core.lightningSurge_anomProf_)
  ),
  ...disorderHit(
    'basic_lightningSurge_dmg',
    desc.basic_lightningSurge.disorder_,
    byLevel(char.basic, desc.basic_lightningSurge)
  ),
  ...disorderHit(
    'exSpecial_lightningSurge_dmg',
    desc.exSpecial_lightningSurge.disorder_,
    byLevel(char.special, desc.exSpecial_lightningSurge)
  ),
  ...disorderHit(
    'basic_polarityDisorder_dmg',
    desc.polarityDisorder.disorder_,
    byLevel(char.basic, desc.polarityDisorder)
  ),
  ...disorderHit(
    'ult_polarityDisorder_dmg',
    desc.polarityDisorder.disorder_,
    byLevel(char.chain, desc.polarityDisorder)
  ),
  ...disorderHit(
    'm4_lightningSurge_dmg',
    dm.m4.lightningSurge_disorder_,
    undefined,
    4
  )
)
export default sheet
