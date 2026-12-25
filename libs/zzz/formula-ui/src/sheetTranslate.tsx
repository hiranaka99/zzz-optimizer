import type {
  BangbooKey,
  CharacterKey,
  DiscSetKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import type { ReactNode } from 'react'
import './sheetLocales.mjs'

export function st(strKey: string, values?: Record<string, string | number>) {
  return <Translate ns="sheet" key18={strKey} values={values} />
}

export function stg(strKey: string) {
  return <Translate ns="characters_gen" key18={strKey} />
}

type Translated = [
  trg: (i18key: string, values?: Record<string, string | number>) => ReactNode,
  tr: (i18key: string, values?: Record<string, string | number>) => ReactNode,
]

export function trans(typeKey: 'char', key: CharacterKey): Translated
export function trans(typeKey: 'wengine', key: WengineKey): Translated
export function trans(typeKey: 'disc', key: DiscSetKey): Translated
export function trans(typeKey: 'bangboo', key: BangbooKey): Translated
export function trans(
  typeKey: 'char' | 'wengine' | 'disc' | 'bangboo',
  key: CharacterKey | WengineKey | DiscSetKey | BangbooKey
): Translated {
  return [
    (strKey: string, values?: Record<string, string | number>) => (
      <Translate ns={`${typeKey}_${key}_gen`} key18={strKey} values={values} />
    ),
    (strKey: string, values?: Record<string, string | number>) => (
      <Translate
        ns={typeKey === 'char' ? `char_${key}` : 'equipment'}
        key18={typeKey === 'char' ? strKey : `${typeKey}_${key}.${strKey}`}
        values={values}
      />
    ),
  ]
}
