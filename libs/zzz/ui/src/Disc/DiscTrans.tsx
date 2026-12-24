import { objKeyMap } from '@genshin-optimizer/common/util'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export function useDiscInventoryLabels() {
  const { t } = useTranslation(['disc', 'discNames_gen', 'ui'])
  return useMemo(
    () => ({
      names: objKeyMap(allDiscSetKeys, (key) => t(`discNames_gen:${key}`)),
      slots: objKeyMap(allDiscSlotKeys, (slotKey) =>
        t('slotName', { slotKey })
      ),
      location: t('filterLocation.location'),
      rank: t('rank'),
      level: t('editor.level'),
      locked: t('ui:locked'),
      unlocked: t('ui:unlocked'),
      edit: t('edit'),
      select: t('selection.select'),
    }),
    [t]
  )
}

export type DiscInventoryLabels = ReturnType<typeof useDiscInventoryLabels>

export function DiscSetName({ setKey }: { setKey: DiscSetKey }) {
  return <Translate ns="discNames_gen" key18={setKey} />
}
export function DiscSet2p({ setKey }: { setKey: DiscSetKey }) {
  return <Translate ns={`disc_${setKey}_gen`} key18="desc2" />
}

export function DiscSet4p({ setKey }: { setKey: DiscSetKey }) {
  return <Translate ns={`disc_${setKey}_gen`} key18="desc4" />
}
