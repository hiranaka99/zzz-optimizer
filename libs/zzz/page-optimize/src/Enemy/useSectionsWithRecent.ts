import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type EnemyOption, enemyOptionKey } from './EnemyOption'
import type { EnemySection } from './EnemyPicker'
import { readRecentEnemies } from './recentEnemies'
import { useEnemies } from './useEnemies'

const shownLimit = 5

/**
 * Puts the recent picks before the other sections. They are read once, so the
 * list stays as it is while the picker closes after a pick. A search finds an
 * enemy in its own section, so it only looks through the recent picks for those
 * that no other section has, such as one at a lower level.
 */
export function useSectionsWithRecent(
  sections: readonly EnemySection[],
  searching: boolean
): readonly EnemySection[] {
  const { t } = useTranslation('page_optimize')
  const { enemies } = useEnemies(true)
  const [presets] = useState(readRecentEnemies)
  const recent = useMemo(() => {
    const options = new Map<string, EnemyOption>()
    for (const { level, ...id } of presets) {
      const enemy = enemies?.getEnemy(id, level)
      if (!enemy) continue
      const option = { enemy, level }
      const key = enemyOptionKey(option)
      if (!options.has(key)) options.set(key, option)
      if (options.size === shownLimit) break
    }
    return options
  }, [presets, enemies])
  return useMemo(() => {
    const listed = new Set(
      searching
        ? sections.flatMap(({ options }) => options.map(enemyOptionKey))
        : []
    )
    const options = [...recent]
      .filter(([key]) => !listed.has(key))
      .map(([, option]) => option)
    return [
      { id: 'recent', title: t('enemyPicker.recent'), options },
      ...sections,
    ]
  }, [sections, recent, searching, t])
}
