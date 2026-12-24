import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getTeamEnemy } from '@genshin-optimizer/zzz/db'
import { useTeamSlice } from '@genshin-optimizer/zzz/db-ui'
import { useCallback, useEffect, useState } from 'react'
import { isEnemyChanged } from './enemyPreset'

type Enemies = typeof import('@genshin-optimizer/zzz/stats/enemies')

let loaded: Enemies | undefined

/** The table of enemies, which is only downloaded once it is needed. */
export function useEnemies(needed: boolean): {
  enemies?: Enemies
  failed: boolean
  retry: () => void
} {
  const [, setEnemies] = useState(loaded)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!needed || failed || loaded) return
    let ignore = false
    import('@genshin-optimizer/zzz/stats/enemies').then(
      (enemies) => {
        loaded = enemies
        if (!ignore) setEnemies(enemies)
      },
      () => {
        if (!ignore) setFailed(true)
      }
    )
    return () => {
      ignore = true
    }
  }, [needed, failed])
  return {
    enemies: needed ? loaded : undefined,
    failed,
    retry: useCallback(() => setFailed(false), []),
  }
}

/**
 * The enemy that the player picked for this squad, and whether its values were
 * changed since. Nothing without one, until its name is loaded, or if the
 * table doesn't have it.
 */
export function usePickedEnemy(characterKey: CharacterKey) {
  const enemy = useTeamSlice(characterKey, getTeamEnemy)
  const preset = enemy?.enemyPreset
  const { enemies } = useEnemies(!!preset)
  const choice = preset && enemies?.getEnemy(preset, preset.level)
  if (!choice) return undefined
  return { choice, changed: isEnemyChanged(enemy, choice.values) }
}
