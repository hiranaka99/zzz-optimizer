import {
  cmpEq,
  type NumNode,
  prod,
  tag,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { CharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { allNumConditionals, allStatics, type TagMapNodeEntries } from '../util'
import type { ConsumedAnomaly } from './anomaly'
import { anomalyDamage } from './dmg'

const {
  vortexSquad,
  vortexAvailable,
  vortexResult,
  inferredOwner,
  inferredContributor,
  ownerId,
  contributorId,
} = allStatics('Velina')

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
export function buildupAttribute({ id, attribute }: CharacterMeta) {
  if (attribute === 'lumiflux') return undefined
  return id === getCharacterMeta('Miyabi').id ? 'frost' : attribute
}

/**
 * The Anomaly an agent triggers. Sunbringer's Genesis Flare builds up and
 * lists its targets as Fire, but its multipliers differ from Burn's.
 */
export function triggeredAnomaly(
  meta: CharacterMeta
): ConsumedAnomaly | undefined {
  return meta.id === getCharacterMeta('Sunbringer').id
    ? 'genesisFlare'
    : buildupAttribute(meta)
}

export function vortexChoices(members: readonly CharacterKey[]) {
  const owners = [],
    contributors = []
  for (const key of members) {
    const meta = getCharacterMeta(key)
    const { id } = meta
    const attribute = buildupAttribute(meta)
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

// Both listings resolve the same hit using the non-Wind buildup stats.
// Paired 3.4 captures support using Burnice's AP for Fire Vortex after
// adjusting for remaining Burn duration. The second AP value was inferred.
// The comparison didn't isolate other stats or mixed buildup.
// https://github.com/hiranaka99/zzz-optimizer/issues/286#issuecomment-7867285423
/**
 * @param roster The members who have stats. A Vortex scales with its
 * contributor, so nobody else can be one, and a squad without one lists none.
 */
export function vortexTeamData(
  members: readonly CharacterKey[],
  roster: readonly CharacterKey[]
): TagMapNodeEntries {
  const squad = vortexChoices(members)
  const hasVortexSelectors = members.includes('Velina')
  // Keep standalone previews outside squads that can resolve a Vortex.
  if (
    !hasVortexSelectors &&
    !members.includes('Remielle') &&
    (!squad.owners.length || !squad.contributors.length)
  )
    return []
  const { owners: known, contributors } = vortexChoices(roster)
  // Without a Wind Agent in the roster, one outside it can still own the Vortex.
  // They add no bonuses, so it doesn't matter which one.
  const owners = known.length ? known : squad.owners.slice(0, 1)
  const entries: TagMapNodeEntries = [vortexSquad.add(1)]
  if (owners.length === 1) entries.push(inferredOwner.add(owners[0].id))
  if (contributors.length === 1)
    entries.push(inferredContributor.add(contributors[0].id))
  for (const owner of owners) {
    for (const contributor of contributors) {
      // Without Velina's selectors, the listing and consumed attribute
      // must identify the pair before checking whether we can score it.
      const listings: CharacterKey[] = []
      if (hasVortexSelectors || owners.length === 1)
        listings.push(contributor.key)
      if (
        hasVortexSelectors ||
        contributors.filter((c) => c.attribute === contributor.attribute)
          .length === 1
      )
        listings.push(owner.key)
      const selected = prod(
        hasVortexSelectors ? cmpEq(ownerId.sum, owner.id, 1) : 1,
        hasVortexSelectors ? cmpEq(contributorId.sum, contributor.id, 1) : 1
      )
      const result = cmpEq(
        selected,
        1,
        tag(anomalyDamage(owner.key), { src: contributor.key })
      )
      for (const src of listings) {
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
