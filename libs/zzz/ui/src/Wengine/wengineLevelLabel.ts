import { ambiguousLevel, getLevelString } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'

/** At a promotion boundary, the cap distinguishes two valid levels. */
export function wengineLevelLabel({ level, modification }: ICachedWengine) {
  return ambiguousLevel(level)
    ? getLevelString(level, modification)
    : String(level)
}
