import {
  cmpEq,
  cmpGE,
  cmpGT,
  prod,
  sum,
  tag,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { defMult } from '../common/dmg'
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
  { length: mappedStats.char.Remielle.core.maxVoidflares },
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

export function voidflareSources(members: readonly CharacterKey[]) {
  return members.flatMap((key) => {
    const { id, attribute } = allStats.char[key]
    return attribute === 'lumiflux' ? [] : [{ key, id: Number(id), attribute }]
  })
}

// 3.4 tooltips_gen.json 1000023, 1000031, 1000033-34. Only the buildup
// stats are stored. The skill replaces the original Anomaly multiplier.
// https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide#luminize
export function ordinaryLuminizeTeamData(
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  if (!members.includes('Remielle')) return []
  const sources = voidflareSources(members)
  const entries: TagMapNodeEntries = []
  if (sources.length === 1) entries.push(inferredSource.add(sources[0].id))
  for (const { key: src, attribute, id } of sources) {
    // 3.4 char_Aria_gen.json:192-216 and char_Promeia_gen.json:221-275.
    // As in Vortex, withhold sources missing a Core AP conversion.
    if (src === 'Aria') continue
    // Neither level factor has an independently verified owner.
    const supported = prod(
      cmpEq(own.char.lvl, own.char.lvl.withTag({ src }), 1),
      src === 'Promeia'
        ? cmpGT(
            own.initial.anomMas.withTag({ src }),
            allStats.char.Promeia.coreParams[0][0],
            0,
            1
          )
        : 1
    )
    // Resolve enemy factors once, at hit time. PEN and PEN Ratio come from
    // buildup, DEF/RES ignore and Anomaly bonuses come from Remielle.
    // https://a.4399.cn/gl/53681368_359313.html (modifier ownership only)
    // Keep the generic Anomaly tag for CRIT and DEF ignore. A Physical
    // Voidflare is not Assault, including for Jane's M2 Gnawed bonus.
    const hit = prod(
      tag(
        prod(
          own.final.atk,
          own.dmg.ap_mult_,
          // Common and attribute DMG only. Grace's Shock bonus, for example,
          // belongs to the original Anomaly rather than buildup.
          own.dmg.dmg_mult_.withTag({ damageType1: null }),
          own.dmg.anom_lvl_mult_,
          defMult(
            own.final.defIgn_.withTag({ src: 'Remielle', attribute: null })
          )
        ),
        { src, attribute }
      ),
      own.dmg.anomaly_crit_mult_,
      own.dmg.buff_mult_,
      sum(
        own.dmg.res_mult_.withTag({ attribute }),
        cmpGE(
          own.char.mindscape,
          1,
          percent(mappedStats.char.Remielle.m1.luminize_resIgn_)
        )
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
