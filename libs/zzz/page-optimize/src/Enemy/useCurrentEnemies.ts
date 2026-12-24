import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type EndgameMode,
  endgameModes,
  type FightBuff,
  fetchCurrentPeriods,
  isCurrent,
  type Period,
} from './currentPeriods'
import type { EnemyOption, UnknownEnemy } from './EnemyOption'
import type { EnemySection } from './EnemyPicker'
import { useEnemies } from './useEnemies'

type Enemies = NonNullable<ReturnType<typeof useEnemies>['enemies']>
/** Without an entry while it loads, and `null` if it failed. */
type Periods = Partial<Record<EndgameMode, Period | null>>

/** The current period of each mode, requested when the picker opens. */
function useCurrentPeriods(open: boolean) {
  const [periods, setPeriods] = useState<Periods>({})
  const known = useRef(periods)
  useEffect(() => {
    if (!open) return undefined
    const isKnown = (mode: EndgameMode) => {
      const period = known.current[mode]
      return !!period && isCurrent(period)
    }
    // Picking for another Agent needs no new request until a period ends.
    if (endgameModes.every(isKnown)) return undefined
    let ignore = false
    const update = (periods: Periods) => {
      if (ignore) return
      known.current = periods
      setPeriods(periods)
    }
    update({})
    const { periods, cancel } = fetchCurrentPeriods()
    for (const mode of endgameModes) {
      const add = (period: Period | null) =>
        update({ ...known.current, [mode]: period })
      periods[mode].then(add, () => add(null))
    }
    return () => {
      ignore = true
      cancel()
    }
  }, [open])
  return periods
}

/** One section per mode, its hardest fights first. */
function toSection(
  mode: EndgameMode,
  title: string,
  { fights }: Period,
  { getEnemy }: Enemies
): EnemySection {
  // Fights share enemies, and some enemies have several IDs.
  const options = new Map<string, EnemyOption>()
  const unknown = new Map<string, UnknownEnemy>()
  const sorted = [...fights].sort((a, b) => b.level - a.level)
  for (const { name, level, enemies } of sorted)
    for (const id of enemies) {
      const enemy = getEnemy(id, level)
      const key = `${enemy?.key ?? id.name}:${level}`
      const known = options.get(key) ?? unknown.get(key)
      const fight = known?.fight ?? { level, names: [] }
      if (name && name !== id.name && !fight.names.includes(name))
        fight.names.push(name)
      if (known) continue
      if (!enemy) unknown.set(key, { name: id.name, fight })
      else {
        // The DEF only depends on the level in the easier fights.
        const sameDef = getEnemy(id)?.values.def === enemy.values.def
        options.set(key, { enemy, fight, ...(!sameDef && { level }) })
      }
    }
  const all = [...options.values()]
  return {
    id: mode,
    title,
    options: all,
    unknown: [...unknown.values()],
    shown: all.filter(({ fight }) => fight?.level === sorted[0].level).length,
  }
}

export type CurrentEnemies = {
  /** Without those that are missing. Undefined until the table is there. */
  sections?: EnemySection[]
  buffs: { mode: EndgameMode; title: string; buffs: FightBuff[] }[]
  loading: boolean
  /** The names of the modes that could not be loaded. */
  missing: string[]
}

/** The enemies of the current Deadly Assault and Shiyu Defense. */
export function useCurrentEnemies(open: boolean): CurrentEnemies {
  const { t, i18n } = useTranslation('page_optimize')
  const { enemies } = useEnemies(open)
  const periods = useCurrentPeriods(open)
  return useMemo(() => {
    const dates = new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'medium',
    })
    const nameOf = (mode: EndgameMode) => t(`enemyPicker.modes.${mode}`)
    const current = endgameModes.flatMap((mode) => {
      const period = periods[mode]
      return period ? { mode, period } : []
    })
    return {
      sections:
        enemies &&
        current.map(({ mode, period }) =>
          toSection(
            mode,
            `${nameOf(mode)} · ${dates.formatRange(period.begin, period.end)}`,
            period,
            enemies
          )
        ),
      buffs: current
        .filter(({ period }) => period.buffs.length)
        .map(({ mode, period: { buffs } }) => ({
          mode,
          title: nameOf(mode),
          buffs,
        })),
      loading: endgameModes.some((mode) => periods[mode] === undefined),
      missing: endgameModes
        .filter((mode) => periods[mode] === null)
        .map(nameOf),
    }
  }, [enemies, periods, t, i18n.language])
}
