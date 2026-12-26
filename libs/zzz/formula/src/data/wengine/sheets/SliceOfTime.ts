import type { WengineKey } from '@genshin-optimizer/zzz/consts'

import { entriesForWengine, registerWengine } from '../util'

const key: WengineKey = 'SliceOfTime'

const sheet = registerWengine(
  key,
  entriesForWengine(key)

  // TODO: decibal
  // TODO: energy
)
export default sheet
