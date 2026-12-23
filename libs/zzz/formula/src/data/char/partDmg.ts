import {
  cmpEq,
  type NumNode,
  prod,
  sum,
  sumfrac,
  tag,
} from '@genshin-optimizer/pando/engine'
import type { SkillKey } from '@genshin-optimizer/zzz/consts'
import type { SkillParam } from '@genshin-optimizer/zzz/stats/character'
import type { DmgTag } from '../util'
import {
  customAnomalyBuildup,
  customDaze,
  listingItem,
  own,
  ownBuff,
  percent,
  reader,
  type TagMapNodeEntries,
} from '../util'
import { skillHitBases } from './util'

/** The name under which a hit row reads the DMG of one of its parts */
export const hitPartName = (row: string, part: number) => `${row}_part${part}`

/** The index of the part of `row` that `name` stands for, if it is one */
export function hitPartIndex(row: string, name: string): number | undefined {
  const prefix = hitPartName(row, 0).slice(0, -1)
  return name.startsWith(prefix) ? Number(name.slice(prefix.length)) : undefined
}

/**
 * Like `dmgDazeAndAnomOverride`, for a hit row that scales with ATK and has
 * several buffs that cover only one of its `parts`. Each part's DMG is
 * calculated on its own and they are added up, so buffs that multiply each
 * other stay exact. For a single such buff, `partShare` is enough.
 *
 * The DMG stays one listing, and Daze and Anomaly Buildup stay whole. Additions
 * to the DMG Multiplier (`addlMult_`) go to the buffed part only. Flat DMG
 * counts once in total, as on every hit row, and is split between the parts by
 * their DMG Multipliers. Whether the game adds it to each part instead is
 * unverified.
 * @param buffed Index in `row.parts` of the part that `extra` covers
 * @param extra Buffs that should only apply to that part
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function partBuffsOverride<
  Stats extends Record<SkillKey, Record<string, SkillParam[]>>,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag & Required<Pick<DmgTag, 'attribute'>>,
  buffed: number,
  ...extra: TagMapNodeEntries
) {
  const row: SkillParam = mappedStats[skillType][ability][hitNumber]
  const { parts = [], potential0 } = row
  // `parts` only splits the Lv. 1+ version
  if (potential0)
    throw new Error('Skill row has another version at Potential Lv. 0')
  if (!parts[buffed]) throw new Error(`Skill row has no part ${buffed}`)

  const name = `${ability as string}_${hitNumber}`
  const hitTag: DmgTag = { skillType1: `${skillType}Skill`, ...dmgTag }
  const partNames = parts.map((_, part) => hitPartName(name, part))
  const mults = parts.map((part, i): NumNode => {
    const { dmgMulti } = skillHitBases(part, 'atk', skillType)
    if (i !== buffed) return dmgMulti
    // Every part reads this to split flat DMG, so it names the buffed one
    return sum(dmgMulti, tag(own.final.addlMult_, { name: partNames[buffed] }))
  })
  const { mv_mult_ } = own.dmg
  const { flat_dmg } = own.final
  const bases = mults.map((mult, i) => {
    const base = prod(
      own.final.atk,
      mult,
      cmpEq(mv_mult_, 0, percent(1), mv_mult_)
    )
    // The formula adds all flat DMG to each part, so take off the others' share
    const others = sumfrac(sum(...mults.filter((_, j) => j !== i)), mult)
    return cmpEq(flat_dmg, 0, base, sum(base, prod(-1, others, flat_dmg)))
  })

  const target = reader
    .name(name)
    .withTag({ et: 'display', qt: 'formula', q: 'standardDmg', ...hitTag })
  const { dazeBase, anomBase } = skillHitBases(row, 'atk', skillType)
  return {
    [skillType]: {
      [ability]: {
        [hitNumber]: [
          [
            ownBuff.listing.formulas.add(listingItem(target)),
            target.add(
              sum(
                ...partNames.map((name) =>
                  tag(own.formula.standardDmg, { name })
                )
              )
            ),
            ...partNames.map((name, i) =>
              ownBuff.formula.standardDmgBase.name(name).add(bases[i])
            ),
            ...extra.map(({ tag, value }) => ({
              tag: { ...tag, name: partNames[buffed] },
              value,
            })),
          ],
          customDaze(name, hitTag, dazeBase),
          customAnomalyBuildup(name, hitTag, anomBase),
        ],
      },
    },
  }
}
