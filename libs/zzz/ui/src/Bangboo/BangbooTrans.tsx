import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'

export function BangbooName({ bangbooKey }: { bangbooKey: BangbooKey }) {
  return <Translate ns="bangbooNames_gen" key18={bangbooKey} />
}
