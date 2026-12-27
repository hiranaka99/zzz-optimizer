import { allDiscSubStatKeys } from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { ICachedDisc } from '../../Interfaces'

export type DiscGroup = Pick<
  IDisc,
  'setKey' | 'slotKey' | 'rarity' | 'mainStatKey'
>

export function discGroup({ setKey, slotKey, rarity, mainStatKey }: DiscGroup) {
  return `${setKey}:${slotKey}:${rarity}:${mainStatKey}`
}

const statBits = Object.fromEntries(
  allDiscSubStatKeys.map((key, index) => [key, 1 << index])
)

export function statMask(disc: IDisc) {
  let mask = 0
  for (const stat of disc.substats) mask |= statBits[stat.key]
  return mask
}

function signature(disc: IDisc, length: number) {
  let key = String(disc.level)
  for (let i = 0; i < length; i++) {
    const stat = disc.substats[i]
    key += ':' + stat.key + '=' + stat.upgrades
  }
  return key
}

/** The same for discs that are identical, apart from their owner and flags. */
export const discKey = (disc: IDisc) =>
  `${discGroup(disc)}:${signature(disc, disc.substats.length)}`

export class DiscBucket {
  readonly ids = new Map<string, { disc: ICachedDisc; mask: number }>()
  private readonly prefixes = new Map<number, Map<string, string[]>>()
  private readonly repeatedKeys = new Set<number>()
  minLevel = Number.POSITIVE_INFINITY

  add(disc: ICachedDisc) {
    let mask = 0
    for (const stat of disc.substats) {
      const bit = statBits[stat.key]
      if (mask & bit) this.repeatedKeys.add(disc.level)
      mask |= bit
    }
    this.ids.set(disc.id, { disc, mask })
    this.minLevel = Math.min(this.minLevel, disc.level)
  }

  // A shorter editor row can match a longer copy. Index each requested
  // prefix length only once, in inventory order, across option changes.
  copies(disc: IDisc) {
    // Legacy repeated keys can match rolls on a different occurrence.
    if (this.repeatedKeys.has(disc.level)) return undefined
    const length = disc.substats.length
    let index = this.prefixes.get(length)
    if (!index) {
      index = new Map()
      for (const [id, { disc: candidate }] of this.ids) {
        if (candidate.substats.length < length) continue
        const key = signature(candidate, length)
        const copies = index.get(key)
        if (copies) copies.push(id)
        else index.set(key, [id])
      }
      this.prefixes.set(length, index)
    }
    return index.get(signature(disc, length)) ?? []
  }
}

export function indexDiscCandidates(discs: readonly ICachedDisc[]) {
  const buckets = new Map<string, DiscBucket>()
  for (const disc of discs) {
    const key = discGroup(disc)
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = new DiscBucket()
      buckets.set(key, bucket)
    }
    bucket.add(disc)
  }
  return buckets
}

export function sameGroup(a: DiscGroup, b: DiscGroup) {
  return (
    a.setKey === b.setKey &&
    a.slotKey === b.slotKey &&
    a.rarity === b.rarity &&
    a.mainStatKey === b.mainStatKey
  )
}

// Called only inside one set/slot/rarity/main stat group. The shorter
// substat list must be a prefix, whichever side of the match it is on.
export function matches(
  disc: IDisc,
  candidate: ICachedDisc,
  mask: number,
  other: number
) {
  if (disc.level < candidate.level) return false
  const stats = disc.substats
  const old = candidate.substats
  if (stats.length < old.length ? mask & ~other : other & ~mask) return false
  const duplicate = disc.level === candidate.level
  let extra = false
  for (let i = 0; i < stats.length; i++) {
    const stat = stats[i]
    const prev = old[i]
    if (!prev) {
      if (duplicate) return false
      if (stat.key) extra = true
      continue
    }
    if (stat.key !== prev.key || stat.upgrades < prev.upgrades) return false
    if (stat.upgrades > prev.upgrades) {
      if (
        duplicate &&
        !old.some((s) => s.key === stat.key && s.upgrades === stat.upgrades)
      )
        return false
      extra = true
    }
  }
  return (
    duplicate ||
    (Math.floor(disc.level / 3) === Math.floor(candidate.level / 3)
      ? !extra && stats.length <= old.length
      : extra)
  )
}
