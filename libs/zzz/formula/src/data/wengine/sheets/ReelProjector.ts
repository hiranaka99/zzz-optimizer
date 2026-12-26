import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { registerWengine } from '../util'

const key: WengineKey = 'ReelProjector'

const sheet = registerWengine(key)
export default sheet
