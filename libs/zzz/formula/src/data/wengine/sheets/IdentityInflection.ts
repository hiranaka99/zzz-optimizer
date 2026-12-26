import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { registerWengine } from '../util'

const key: WengineKey = 'IdentityInflection'

const sheet = registerWengine(key)
export default sheet
