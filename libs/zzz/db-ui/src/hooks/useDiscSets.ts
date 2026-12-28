import type { DiscSetKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { useMemo } from 'react'
export function useDiscSets(
  discs: Record<DiscSlotKey, ICachedDisc | undefined>
) {
  return useMemo(() => {
    const counts: Partial<Record<DiscSetKey, number>> = {}
    for (const disc of Object.values(discs)) {
      if (!disc) continue
      counts[disc.setKey] = (counts[disc.setKey] ?? 0) + 1
    }
    const sets: Partial<Record<DiscSetKey, 2 | 4>> = {}
    for (const [key, count] of Object.entries(counts)) {
      if (count >= 2) sets[key] = count >= 4 ? 4 : 2
    }
    return sets
  }, [discs])
}
