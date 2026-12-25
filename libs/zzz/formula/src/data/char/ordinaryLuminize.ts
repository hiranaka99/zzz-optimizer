import { cmpEq, cmpGE, prod, sum, tag } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/char/team/Remielle'
import { anomalySources } from '../common/anomaly'
import { buildupApMult, defMult, independentDmgMult } from '../common/dmg'
import {
  allNumConditionals,
  allStatics,
  own,
  percent,
  type TagMapNodeEntries,
} from '../util'
import { remielleStoredCount } from './remielleVoidflares'

const contributors = allNumConditionals('Remielle', true, 0)
const { voidflareContributor } = contributors
const { voidflareAnomalyDmg } = allNumConditionals('Remielle', false, 0)
const statics = allStatics('Remielle')
const { inferredSource, sourceId, legacyVoidflareDamage, ordinaryHit } = statics

export { ordinaryHit }
export const ordinarySourceId = sourceId.sum
export const legacyVoidflareDmg = legacyVoidflareDamage.sum
// 3.4 tooltip 1000033. Unconfigured slots inherit the whole-store choice.
export const ordinarySlots = Array.from(
  { length: dm.core.maxVoidflares },
  (_, index) => {
    const number = index + 1
    const name = `voidflareContributor${number}`
    const source = statics[`ordinarySource${number}`]
    const available = statics[`ordinaryAvailable${number}`]
    return { number, name, source, available }
  }
)
export const ordinaryAvailable = cmpEq(
  sum(...ordinarySlots.map(({ available }) => available.sum)),
  remielleStoredCount,
  1
)
// An explicit ID survives reordering and replacement. Never infer over it.
export const ordinaryInputs = [
  sourceId.add(
    cmpEq(voidflareContributor, 0, inferredSource.sum, voidflareContributor)
  ),
  legacyVoidflareDamage.add(voidflareAnomalyDmg),
  ...ordinarySlots.map(({ name, source }) =>
    source.add(
      cmpEq(contributors[name], 0, ordinarySourceId, contributors[name])
    )
  ),
]

// 3.4 tooltips_gen.json 1000023, 1000031, 1000033-34. Only the buildup
// stats are stored. The skill replaces the original Anomaly multiplier.
// https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide#luminize
/** @param roster The members who have stats, which the hit scales with */
export function ordinaryLuminizeTeamData(
  members: readonly CharacterKey[],
  roster: readonly CharacterKey[]
): TagMapNodeEntries {
  if (!members.includes('Remielle')) return []
  const sources = anomalySources(roster)
  const entries: TagMapNodeEntries = []
  if (sources.length === 1) entries.push(inferredSource.add(sources[0].id))
  for (const { key: src, attribute, id } of sources) {
    // Neither level factor has an independently verified owner.
    const supported = cmpEq(own.char.lvl, own.char.lvl.withTag({ src }), 1)
    // Resolve enemy factors once, at hit time. PEN and PEN Ratio come from
    // buildup, DEF/RES ignore and Anomaly bonuses come from Remielle.
    // https://a.4399.cn/gl/53681368_359313.html (modifier ownership only)
    // Keep the generic Anomaly tag for CRIT and DEF ignore. A Physical
    // Voidflare is not Assault, including for Jane's M2 Gnawed bonus.
    const hit = prod(
      tag(
        prod(
          own.final.atk,
          // Inferred, unmeasured with Joyau Dore: ordinary Voidflares
          // inherit the AP stored by the contributor's Anomaly.
          buildupApMult,
          // Common and attribute DMG only. A bonus to Anomaly DMG belongs to
          // the original Anomaly rather than buildup.
          own.dmg.dmg_mult_.withTag({ damageType1: null, buildup: 'luminize' }),
          own.dmg.anom_lvl_mult_,
          defMult(
            own.final.defIgn_.withTag({ src: 'Remielle', attribute: null })
          )
        ),
        { src, attribute }
      ),
      own.dmg.anomaly_crit_mult_,
      // Read without an attribute, which keeps out bonuses to one Anomaly,
      // such as Grace's to Shock
      own.dmg.buff_mult_,
      independentDmgMult,
      sum(
        own.dmg.res_mult_.withTag({ attribute }),
        cmpGE(own.char.mindscape, 1, percent(dm.m1.luminize_resIgn_))
      ),
      own.dmg.dmg_taken_mult_.withTag({ attribute }),
      own.dmg.stunned_mult_
    )
    for (const { number, source, available } of ordinarySlots) {
      const selected = cmpGE(
        remielleStoredCount,
        number,
        cmpEq(source.sum, id, supported)
      )
      entries.push(
        available.add(selected),
        ordinaryHit.add(cmpEq(selected, 1, hit))
      )
    }
  }
  return entries
}
