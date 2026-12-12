import {
  cmpEq,
  cmpGT,
  type NumNode,
  prod,
  tag,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, type CharacterDatum } from '@genshin-optimizer/zzz/stats'
import {
  allNumConditionals,
  allStatics,
  own,
  type TagMapNodeEntries,
} from '../util'
import { anomalyDamage } from './dmg'

const {
  vortexSquad,
  vortexAvailable,
  vortexResult,
  inferredOwner,
  inferredContributor,
  ownerId,
  contributorId,
  promeiaConversion,
} = allStatics('Velina')

// CNPRODWin3.4.0 stats/Data/Characters/Promeia.json coreParams[0] and
// dm-localization/assets/locales/en/char_Promeia_gen.json:221–275.
// The unimplemented conversion affects her own AP and the squad's Abloom.
export const missingPromeiaConversion = promeiaConversion.sum

// Persist game IDs rather than squad positions, which change on a swap.
const { vortexOwner, vortexContributor, windContributor } = allNumConditionals(
  'Velina',
  true,
  0
)
const velina = { src: 'Velina', dst: null } as const
// The contributor's base damage reads the addition from Velina's Core.
export const { windbiteMult_ } = allStatics('Velina')
export const vortexAddition = windbiteMult_.withTag(velina).sum
// An Abloom comparison can use a different Windswept from the Vortex comparison.
export const windContributorId = cmpEq(
  inferredOwner.sum,
  0,
  windContributor.withTag(velina),
  inferredOwner.sum
)
export const vortexSelection = {
  vortexOwner: ownerId.sum,
  vortexContributor: contributorId.sum,
}
export const vortexInputs = [
  ownerId.add(
    cmpEq(inferredOwner.sum, 0, vortexOwner.withTag(velina), inferredOwner.sum)
  ),
  contributorId.add(
    cmpEq(
      inferredContributor.sum,
      0,
      vortexContributor.withTag(velina),
      inferredContributor.sum
    )
  ),
]

export const vortexListing = cmpEq(
  vortexSquad.sum,
  0,
  'infer',
  cmpEq(vortexAvailable.sum, 1, 'infer', '')
)

export function withVortexAttribution(damage: NumNode) {
  return cmpEq(
    tagVal('damageType1'),
    'vortex',
    cmpEq(vortexSquad.sum, 1, vortexResult.sum, damage),
    damage
  )
}

// Miyabi builds Frost, which deals Ice DMG and has a separate Vortex target.
export function buildupAttribute({ id, attribute }: CharacterDatum) {
  if (attribute === 'lumiflux') return undefined
  return id === allStats.char.Miyabi.id ? 'frost' : attribute
}

export function vortexChoices(members: readonly CharacterKey[]) {
  const owners = [],
    contributors = []
  for (const key of members) {
    const { id } = allStats.char[key]
    const attribute = buildupAttribute(allStats.char[key])
    if (attribute === 'wind') owners.push({ key, id: Number(id) })
    else if (attribute)
      contributors.push({
        key,
        id: Number(id),
        attribute,
      })
  }
  return { owners, contributors }
}

// CNPRODWin3.4.0 rev. 21230404, #141 evidence for Vortex ownership:
// https://www.hoyolab.com/article/45484490
// https://wikiwiki.jp/zenless/ヴェリナ
// Both listings resolve the same hit using the non-Wind buildup stats.
export function vortexTeamData(
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  // With Remielle, the Wind owner and the consumed Anomaly must also be
  // identified when Velina isn't present. Lumiflux leaves room for one of each.
  if (!members.includes('Velina') && !members.includes('Remielle')) return []
  const entries = [vortexSquad.add(1)]
  if (members.includes('Promeia'))
    entries.push(
      promeiaConversion.add(
        cmpGT(
          own.initial.anomMas.withTag({ src: 'Promeia', dst: 'Promeia' }),
          allStats.char.Promeia.coreParams[0][0],
          1
        )
      )
    )
  const { owners, contributors } = vortexChoices(members)
  if (owners.length === 1) entries.push(inferredOwner.add(owners[0].id))
  if (contributors.length === 1)
    entries.push(inferredContributor.add(contributors[0].id))
  for (const owner of owners) {
    for (const contributor of contributors) {
      // 3.4 char_Aria_gen.json:192–216 and AS_ElementMysteryDeltaFinal:
      // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15927-L16048
      // Her missing Core AP applies at every rank.
      // Keep her in the choices so another contributor is never inferred instead.
      if (contributor.key === 'Aria') continue
      const selected = prod(
        contributor.key === 'Promeia'
          ? cmpEq(missingPromeiaConversion, 0, 1)
          : 1,
        cmpEq(ownerId.sum, owner.id, 1),
        cmpEq(contributorId.sum, contributor.id, 1)
      )
      const result = cmpEq(
        selected,
        1,
        tag(anomalyDamage(owner.key), { src: contributor.key })
      )
      for (const src of [owner.key, contributor.key]) {
        const target = { src, name: `vortexDmgInst_${contributor.attribute}` }
        entries.push(
          vortexAvailable.withTag(target).add(selected),
          vortexResult.withTag(target).add(result)
        )
      }
    }
  }
  return entries
}
