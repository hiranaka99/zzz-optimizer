import { SortByButton } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSetKeys } from '@genshin-optimizer/zzz/consts'
import {
  type DiscSortKey,
  discSortKeys,
  type ICachedDisc,
  type IDisplayDisc,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useDisplayDisc,
} from '@genshin-optimizer/zzz/db-ui'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** Compares discs in the chosen order. */
export function useDiscSort({
  sortType,
  ascending,
}: Pick<IDisplayDisc, 'sortType' | 'ascending'>) {
  const { t, i18n } = useTranslation('discNames_gen')
  const setOrder = useMemo(() => {
    const names = objKeyMap(allDiscSetKeys, (key) => t(key))
    const { compare } = new Intl.Collator(i18n.language)
    const sorted = [...allDiscSetKeys].sort((a, b) =>
      compare(names[a], names[b])
    )
    return objKeyMap(allDiscSetKeys, (key) => sorted.indexOf(key))
  }, [t, i18n.language])
  return useMemo(() => {
    const sortValue: Record<DiscSortKey, (disc: ICachedDisc) => number> = {
      newest: (disc) => disc.addedDate ?? 0,
      level: (disc) => disc.level,
      set: (disc) => setOrder[disc.setKey],
      slot: (disc) => Number(disc.slotKey),
    }
    const value = sortValue[sortType]
    const direction = ascending ? 1 : -1
    // The same tie-breaks in both directions. The last is unique to the disc
    // and puts _2 before _10, so the inventory's own order never shows.
    return (a: ICachedDisc, b: ICachedDisc) =>
      direction * (value(a) - value(b)) ||
      b.level - a.level ||
      setOrder[a.setKey] - setOrder[b.setKey] ||
      Number(a.slotKey) - Number(b.slotKey) ||
      a.id.length - b.id.length ||
      (a.id < b.id ? -1 : 1)
  }, [sortType, ascending, setOrder])
}

/** Changes the order that the Discs page and the swap dialog share. */
export function DiscSortButton({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('disc')
  const { database } = useDatabaseContext()
  const { sortType, ascending } = useDisplayDisc()
  return (
    <SortByButton
      aria-label={t('sortBy')}
      size="small"
      compact={compact}
      focusMenu
      sortKeys={[...discSortKeys]}
      value={sortType}
      onChange={(sortType) => database.displayDisc.set({ sortType })}
      ascending={ascending}
      onChangeAsc={(ascending) => database.displayDisc.set({ ascending })}
    />
  )
}
