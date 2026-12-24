import { type EnemyPreset, enemyPresetSchema } from '@genshin-optimizer/zzz/db'

// For this device, whichever slot is open. Without the prefix of saved data
// ("zzz_"), so no slot, backup, upload or download of stored data has it.
const recentKey = 'zzzRecentEnemies'

// More than the picker shows: two of them can be the same choice there, and the
// table of this version may lack some.
const storedLimit = 20

/** The enemies that the player picked last, for any Agent. Newest first. */
export function readRecentEnemies(): EnemyPreset[] {
  let stored: unknown
  try {
    stored = JSON.parse(localStorage.getItem(recentKey) ?? '[]')
  } catch {
    // The browser blocks the storage, or the entry is damaged.
  }
  if (!Array.isArray(stored)) return []
  return stored.slice(0, storedLimit).flatMap((row) => {
    const { data } = enemyPresetSchema.safeParse(row)
    return data ? [data] : []
  })
}

/**
 * Only call this once the pick is saved. An outdated tab saves none, so it
 * doesn't write here either.
 */
export function addRecentEnemy(preset: EnemyPreset) {
  const others = readRecentEnemies().filter(
    ({ monsterId, variantId, level }) =>
      monsterId !== preset.monsterId ||
      variantId !== preset.variantId ||
      level !== preset.level
  )
  const recent = [preset, ...others].slice(0, storedLimit)
  try {
    localStorage.setItem(recentKey, JSON.stringify(recent))
  } catch {
    // Blocked or full. The pick itself is saved, and only the shortcut is lost.
  }
}
