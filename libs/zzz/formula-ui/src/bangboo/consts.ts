import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import type { BangbooSkillKey } from '@genshin-optimizer/zzz/consts'

/** Only has the skills with an effect that the app calculates. */
export type BangbooUISheet = UISheet<BangbooSkillKey>
