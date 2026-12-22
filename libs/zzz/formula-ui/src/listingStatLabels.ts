import type { StatKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'

/** The stats shown under the name of the stat that they cap. */
export const cappedStats: Partial<Record<string, StatKey>> = {
  cappedCrit_: 'crit_',
  anom_cappedCrit_: 'anom_crit_',
}

/** Stat highlight key for listing stat rows (not named formula hits). */
export function statKeyFromListingTag(tag: Tag): StatKey | '' {
  if (tag.name) return ''
  if (tag.attribute) return `${tag.attribute}_${tag.q}` as StatKey
  return cappedStats[tag.q!] ?? ((tag.q ?? '') as StatKey)
}
