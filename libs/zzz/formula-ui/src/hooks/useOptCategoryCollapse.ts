import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { useMemo } from 'react'
import type { TalentSheetElementKey } from '../char/consts'

export type OptFieldSectionKey = TalentSheetElementKey | 'stats' | 'other'

/** Collapsed opt field sections for the current character, persisted in charMeta. */
export function useOptCategoryCollapse() {
  const key = useCharacterContext()?.key
  const { charMeta } = useDatabaseContext().database
  const current = useDataManagerBase(charMeta, key)?.collapsedOptCategories
  return useMemo(() => {
    if (!key || !current) return null
    const collapsed = new Set(current)
    return {
      isCollapsed: (section: OptFieldSectionKey) => collapsed.has(section),
      toggleCollapsed(section: OptFieldSectionKey) {
        charMeta.set(key, {
          collapsedOptCategories: collapsed.has(section)
            ? current.filter((entry) => entry !== section)
            : [...current, section],
        })
      },
    }
  }, [key, charMeta, current])
}
