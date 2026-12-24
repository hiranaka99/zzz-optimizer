import type { CandidateGroup } from '@genshin-optimizer/game-opt/solver'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { OptConfig } from '@genshin-optimizer/zzz/db'
import type { CreateSolverConfigArgs } from './config'

export function rainbowFilter({
  setFilter2,
  setFilter4,
  wengines,
  discsBySlot,
  allowRainbow = false,
}: Pick<
  CreateSolverConfigArgs,
  'discsBySlot' | 'wengines' | 'setFilter2' | 'setFilter4'
> & { allowRainbow?: boolean }): CandidateGroup<string>[] {
  const pairs = new Set(setFilter2.length ? setFilter2 : allDiscSetKeys)
  const fours = new Set(setFilter4.length ? setFilter4 : allDiscSetKeys)
  const masks = new Map<DiscSetKey, number>()
  const slots = allDiscSlotKeys.map((slot, i) => {
    const bySet = new Map<DiscSetKey, string[]>()
    const discs = discsBySlot[slot]
    for (const { id, setKey } of discs) {
      let ids = bySet.get(setKey)
      if (!ids) {
        bySet.set(setKey, (ids = []))
        masks.set(setKey, (masks.get(setKey) ?? 0) | (1 << i))
      }
      ids.push(id)
    }
    const others = new Map<DiscSetKey, string[]>()
    return {
      bySet,
      offSet(key: DiscSetKey) {
        let ids = others.get(key)
        if (!ids) {
          ids = discs.filter((d) => d.setKey !== key).map((d) => d.id)
          others.set(key, ids)
        }
        return ids
      },
    }
  })

  const engineIds = wengines.map((e) => e.id)
  const result: CandidateGroup<string>[] = []
  const full = (1 << slots.length) - 1
  // Pick the two off-slots. The other four must all contain the target.
  for (let a = slots.length - 2; a >= 0; a--)
    for (let b = slots.length - 1; b > a; b--) {
      const off = (1 << a) | (1 << b)
      const four = full ^ off
      const availablePairs = (
        allowRainbow ? allDiscSetKeys : [...pairs]
      ).filter((key) => ((masks.get(key) ?? 0) & off) === off)
      for (const key of fours) {
        if (((masks.get(key) ?? 0) & four) !== four) continue
        const free = allowRainbow && (!setFilter2.length || pairs.has(key))
        function add(left?: string[], right?: string[], distinct = false) {
          if (left?.length && right?.length) {
            const group: CandidateGroup<string> = [
              engineIds,
              ...slots.map(({ bySet }, i) =>
                i === a ? left : i === b ? right : bySet.get(key)!
              ),
            ]
            if (distinct) group.different = [a + 1, b + 1]
            result.push(group)
          }
        }
        for (const pair of availablePairs)
          if (pair !== key && (free || pairs.has(pair)))
            add(slots[a].bySet.get(pair), slots[b].bySet.get(pair))
        if (!free) continue
        // Assign the first four occurrences. Only later slots may supply
        // additional matches. Two non-matching singles must differ.
        const last = 31 - Math.clz32(four)
        const left = slots[a].offSet(key)
        const right = slots[b].offSet(key)
        const sameLeft = slots[a].bySet.get(key)
        const sameRight = slots[b].bySet.get(key)
        add(left, right, true)
        if (a > last) add(sameLeft, right)
        if (b > last) add(left, sameRight)
        if (a > last) add(sameLeft, sameRight)
      }
    }
  return result
}

/**
 * The sets that a build can contain under the set rules, whichever discs are
 * owned. `rainbowFilter` applies the same rules to an inventory.
 */
export function setsInBuilds({
  setFilter2,
  setFilter4,
  allowRainbow,
}: Pick<
  OptConfig,
  'setFilter2' | 'setFilter4' | 'allowRainbow'
>): ReadonlySet<DiscSetKey> {
  const all = new Set(allDiscSetKeys)
  const pairs = setFilter2.length ? setFilter2 : allDiscSetKeys
  const fours = setFilter4.length ? setFilter4 : allDiscSetKeys
  if (allowRainbow) {
    // One rule alone leaves discs of any set, and so does one set that meets
    // both. Otherwise the four and the pair take all six slots.
    const free =
      !setFilter2.length ||
      !setFilter4.length ||
      fours.some((key) => pairs.includes(key))
    return free ? all : new Set([...fours, ...pairs])
  }
  // Four of one set and a pair of another.
  return new Set(
    fours.flatMap((four) => {
      const others = pairs.filter((pair) => pair !== four)
      return others.length ? [four, ...others] : []
    })
  )
}
