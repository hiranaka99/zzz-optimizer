import type { WengineKey } from '@genshin-optimizer/zzz/consts'

import { entriesForWengine, registerWengine } from '../util'

const key: WengineKey = 'MagneticStormCharlie'

const sheet = registerWengine(key, entriesForWengine(key))
export default sheet
