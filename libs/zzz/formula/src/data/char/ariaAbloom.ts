import {
  cmpEq,
  cmpGE,
  cmpGT,
  max,
  min,
  prod,
  subscript,
  sum,
  tag,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  anomalyEffectMult,
  anomalySources,
  missingPromeiaConversion,
} from '../common/anomaly'
import { defMult } from '../common/dmg'
import { isStunned } from '../common/enemy'
import {
  allNumConditionals,
  allStatics,
  customDerivedDmg,
  hitDmgMult,
  own,
  ownBuff,
  percent,
  registerBuff,
  type TagMapNodeEntries,
} from '../util'
import { anomalyMultipliers } from './util'

const { core, m1 } = mappedStats.char.Aria
export const ariaAbloomHit = 'perfectPitchAbloomDmg'
// 3.4 char_Aria_gen.json:232. Only Aria_TriggerBuffAttack receives
// these stats. The normal Anomaly CRIT multiplier handles the selected mode.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_Talent_01.json#L24-L63
const m1Rate = cmpGE(
  own.char.mindscape,
  1,
  min(
    percent(1),
    sum(
      percent(m1.abloomCrit_),
      prod(
        max(sum(own.initial.anomMas, -m1.masteryThreshold), 0),
        percent(m1.critPerMastery_)
      )
    )
  )
)
const m1Damage = cmpGE(own.char.mindscape, 1, percent(m1.abloomCritDmg_))
const { abloomContributor } = allNumConditionals('Aria', true, 0)
const { inferredSource, sourceId, pitchShare, pitchAvailable, pitchDamage } =
  allStatics('Aria')
export const ariaAbloomSelection = {
  saved: abloomContributor,
  resolved: sourceId.sum,
}

export function ariaAbloomTeamData(
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  if (!members.includes('Aria')) return []
  const sources = anomalySources(members)
  const entries: TagMapNodeEntries = []
  if (sources.length === 1) entries.push(inferredSource.add(sources[0].id))
  for (const { key: src, attribute, id } of sources) {
    // OverrideAttackerBySelf does not establish which level supplies
    // either level factor. Both agree for same-level squad members.
    const supported = prod(
      cmpEq(own.char.lvl, own.char.lvl.withTag({ src }), 1),
      cmpEq(missingPromeiaConversion, 0, 1)
    )
    // 3.4 char_Aria_gen.json:192–217. The runtime ratios are per Mastery
    // point. Frost and Freeze both use Ice, including Miyabi's Frost.
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L73-L147
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L300-L369
    const perPoint = core.abloom[attribute].map(
      (ratio, i) => ratio / core.masteryDivisor[i]
    )
    const share = prod(
      own.initial.anomMas,
      subscript(own.char.core, perPoint),
      sum(
        percent(1),
        isStunned.ifOn(subscript(own.char.core, core.stunnedAbloomBonus))
      )
    )
    // 3.4 tooltips_gen.json:87–93,136–137,385–389. Store ATK, AP, DMG
    // bonuses, PEN and Refringe once. OverrideAttackerBySelf makes Aria
    // the attacker for CRIT, DEF ignore and other hit-time modifiers.
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L155-L588
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
    const damage = tag(
      prod(
        hitDmgMult(prod(anomalyMultipliers[attribute], share)),
        tag(
          prod(
            own.final.atk,
            own.dmg.ap_mult_,
            // Store Ice DMG, for example, without the equipper's Abloom
            // bonus (3.4 wengine_FrostfallSickle_gen.json:15).
            own.dmg.dmg_mult_.withTag({ damageType2: null }),
            anomalyEffectMult,
            defMult(
              own.final.defIgn_.withTag({ src: 'Aria', damageType2: null })
            )
          ),
          { src }
        ),
        own.dmg.anom_lvl_mult_,
        own.dmg.anom_base_mult_,
        // Phoenix's generic Abloom CRIT and DEF bonuses belong to her
        // triggers only. Keep Aria's hit name, Anomaly and attribute.
        own.dmg.anomaly_crit_mult_.withTag({ damageType2: null }),
        own.dmg.buff_mult_,
        own.dmg.res_mult_,
        own.dmg.dmg_taken_mult_,
        own.dmg.stunned_mult_
        // No Direct DMG Multiplier: Abloom isn't direct DMG (#293)
      ),
      { attribute }
    )
    entries.push(
      pitchShare.add(cmpEq(sourceId.sum, id, share)),
      pitchAvailable.add(cmpEq(sourceId.sum, id, supported)),
      pitchDamage.add(cmpEq(sourceId.sum, id, damage))
    )
  }
  return entries
}

export const ariaAbloom = [
  ...registerBuff(
    'm1_abloomCrit_',
    ownBuff.combat.anom_crit_.name(ariaAbloomHit).add(m1Rate),
    cmpGE(own.char.mindscape, 1, 'infer', '')
  ),
  ...registerBuff(
    'm1_abloomCritDmg_',
    ownBuff.combat.anom_crit_dmg_.name(ariaAbloomHit).add(m1Damage),
    cmpGE(own.char.mindscape, 1, 'infer', '')
  ),
  // Only an unconfigured frame may infer. Never replace a stale saved ID.
  sourceId.add(
    cmpEq(abloomContributor, 0, inferredSource.sum, abloomContributor)
  ),
  ...registerBuff(
    'perfectPitchAbloomShare',
    ownBuff.combat.anom_mv_mult_.add(pitchShare.sum),
    cmpGT(pitchShare.sum, 0, 'infer', ''),
    false,
    false
  ),
  // Keep the #228 catalog tag. Each hit resolves the active attribute above.
  ...customDerivedDmg(
    ariaAbloomHit,
    cmpEq(pitchAvailable.sum, 1, pitchDamage.sum),
    {
      cond: cmpEq(pitchAvailable.sum, 1, 'infer', ''),
      dmgTag: {
        attribute: 'ether',
        damageType1: 'anomaly',
        damageType2: 'abloom',
      },
    }
  ),
]
