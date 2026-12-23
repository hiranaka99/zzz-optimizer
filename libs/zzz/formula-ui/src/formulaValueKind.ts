import { valueString } from '@genshin-optimizer/common/util'
import type { Tag } from '@genshin-optimizer/zzz/formula'

/**
 * How the damage tooltip prints a value:
 * - `percent`: percentage stats (CRIT Rate, DMG Bonus, PEN Ratio, RES …)
 * - `multiplier`: glossary multipliers, as decimals with three places
 * - `seconds`: remaining duration of an anomaly
 * - `flat`: everything else (ATK, Enemy DEF, PEN, levels …)
 */
export type FormulaValueKind = 'percent' | 'multiplier' | 'flat' | 'seconds'

/**
 * Keys that end in `_mult_` but name a stat, not a multiplier of the hit
 */
const multiplierLikeStats: ReadonlySet<string> = new Set([
  // "DMG Multiplier Increase" is a percentage buff
  'mv_mult_',
])

/**
 * Whether `q` names a multiplier of the hit: by convention a `q` ending in
 * `_mult_`, but for the stats in `multiplierLikeStats`
 */
export function isMultiplierQ(q: string): boolean {
  return q.endsWith('_mult_') && !multiplierLikeStats.has(q)
}

/**
 * Keys whose kind the naming convention gets wrong. By convention a
 * multiplier (see `isMultiplierQ`) is a decimal, any other `q` ending in `_`
 * is a percentage stat, and the rest are flat. Register new keys here when
 * they break that convention.
 */
const formulaValueKindOverrides: Partial<Record<string, FormulaValueKind>> = {
  // A hit's DMG Multiplier reads as a percentage, like the game's skill table
  hit_dmg_mult_: 'percent',
  hit_remaining_time: 'seconds',
  // Enemy Stun / Unstun DMG Multipliers, and what direct hits add to them
  stun_: 'multiplier',
  unstun_: 'multiplier',
  direct_stun_: 'multiplier',
}

export function formulaValueKind(tag: Tag | undefined): FormulaValueKind {
  const q = tag?.q
  if (!q) return 'flat'
  const override = formulaValueKindOverrides[q]
  if (override) return override
  if (isMultiplierQ(q)) return 'multiplier'
  if (q.endsWith('_')) return 'percent'
  return 'flat'
}

export function formulaValueString(val: number, kind: FormulaValueKind) {
  switch (kind) {
    case 'percent':
      return valueString(val, '%')
    case 'multiplier':
      return Number.isFinite(val) ? val.toFixed(3) : valueString(val)
    case 'seconds':
      return `${valueString(val)}s`
    case 'flat':
      return valueString(val)
  }
}
