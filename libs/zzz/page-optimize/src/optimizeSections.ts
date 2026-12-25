import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

export type OptimizeTab = 'setup' | 'optimize'

/** Keys of the Setup tab sections, in page order. Also the jump-row targets. */
export function setupSectionKeys(characterKey: CharacterKey): string[] {
  return [
    'eq',
    'Conditionals',
    'bonusStats',
    'teammates',
    'enemyStats',
    'anomaly',
    ...(characterKey === 'Sunbringer' ? ['emberburst'] : []),
    'charSheet',
  ]
}

export const setupSectionId = (key: string) => `opt-section-${key}`
export const searchControlsId = 'opt-search-controls'
export const hitModeId = 'opt-hit-mode'
export const targetOptionsId = 'opt-target-options'
export const targetButtonId = 'opt-target'
export const enemyPickerId = 'opt-enemy-picker'

/** For controls that go away or disable themselves once they are used. */
export function focusSearchControls() {
  document.getElementById(searchControlsId)?.focus({ preventScroll: true })
}

/** For what changes whose target is used, as that button names it. */
export function focusTargetButton() {
  document.getElementById(targetButtonId)?.focus({ preventScroll: true })
}

/** Opens the hit mode menu, or on phones the options that it is folded into. */
export function openHitMode() {
  const button =
    document.getElementById(hitModeId) ??
    document.getElementById(targetOptionsId)
  button?.focus()
  button?.click()
}

/** Rough relative heights of the Setup sections, used to balance board columns. */
const sectionWeight: Record<string, number> = {
  eq: 3,
  Conditionals: 3,
  bonusStats: 1,
  teammates: 2,
  enemyStats: 1,
  anomaly: 1,
  emberburst: 2,
}

/** The long section that runs as a full-width band under the board columns. */
const bandKey = 'charSheet'

/**
 * Splits the Setup sections into `count` board columns, read top to bottom
 * then left to right, so the jump-row order still matches reading order.
 * Character Mechanics leaves the columns and becomes a full-width band below
 * them (it lays out its own cards in columns). The rest are cut into runs of
 * roughly equal height. The split depends only on the column count, so
 * toggling a conditional never moves a section to another column.
 */
export function setupBoardLayout(
  keys: string[],
  count: number
): { columns: string[][]; band: string[] } {
  if (count <= 1) return { columns: [keys], band: [] }
  const rest = keys.filter((key) => key !== bandKey)
  const band = rest.length === keys.length ? [] : [bandKey]
  const weightOf = (key: string) => sectionWeight[key] ?? 1
  const target = rest.reduce((sum, key) => sum + weightOf(key), 0) / count
  const columns: string[][] = [[]]
  let height = 0
  for (const key of rest) {
    const weight = weightOf(key)
    const current = columns[columns.length - 1]
    // Start the next column once adding this section overshoots the target
    // by more than stopping short of it would undershoot.
    if (
      columns.length < count &&
      current.length &&
      Math.abs(height + weight - target) > Math.abs(height - target)
    ) {
      columns.push([key])
      height = weight
    } else {
      current.push(key)
      height += weight
    }
  }
  return { columns: columns.filter((column) => column.length), band }
}

/** For when the focused control is taken away. Stay in the same bar. */
export function focusSelectedTab() {
  if (document.activeElement === document.body)
    document
      .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      ?.focus()
}
