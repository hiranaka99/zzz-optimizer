import type { WengineKey } from '@genshin-optimizer/zzz/consts'

import { entriesForWengine, registerWengine } from '../util'

const key: WengineKey = 'LunarNoviluna'

const sheet = registerWengine(key, entriesForWengine(key))
export default sheet
