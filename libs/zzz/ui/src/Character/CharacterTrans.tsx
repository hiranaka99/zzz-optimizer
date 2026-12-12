import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  type AttributeKey,
  allCharacterKeys,
  type CharacterKey,
  elementalData,
} from '@genshin-optimizer/zzz/consts'
// use client due to hydration difference between client rendering and server in translation
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export function useCharacterNames() {
  const { t, i18n } = useTranslation('charNames_gen')
  return useMemo(() => {
    const names = objKeyMap(allCharacterKeys, (key) => t(key))
    const collator = new Intl.Collator(i18n.language)
    const alphabetical = [...allCharacterKeys].sort((a, b) =>
      collator.compare(names[a], names[b])
    )
    // Numeric positions follow the same sort direction as level and rarity.
    const nameOrder = objKeyMap(alphabetical, (_, index) => index)
    return { names, nameOrder }
  }, [t, i18n.language])
}

export function CharacterName({
  characterKey,
}: {
  characterKey: CharacterKey
}) {
  return <Translate ns="charNames_gen" key18={characterKey} />
}

export function AttributeName({ attribute }: { attribute: AttributeKey }) {
  // TODO: L10n
  return elementalData[attribute]
}
