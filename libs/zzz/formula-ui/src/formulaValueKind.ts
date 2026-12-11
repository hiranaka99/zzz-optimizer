import { valueString } from '@genshin-optimizer/common/util'
import type { Tag } from '@genshin-optimizer/zzz/formula'

/**
 * How the damage tooltip prints a value:
 * - `percent`: percentage stats (CRIT Rate, DMG Bonus, PEN Ratio, RES …)
 * - `multiplier`: glossary multipliers, as decimals with three places
 * - `flat`: everything else (ATK, Enemy DEF, PEN, levels …)
 */
export type FormulaValueKind = 'percent' | 'multiplier' | 'flat'

/**
 * Keys whose kind the naming convention gets wrong. By convention a `q`
 * ending in `_mult_` is a multiplier, any other `q` ending in `_` is a
 * percentage stat, and the rest are flat. Register new keys here when they
 * break that convention.
 */
export const formulaValueKindOverrides: Partial<
  Record<string, FormulaValueKind>
> = {
  // "DMG Multiplier Increase" is a percentage buff, not a factor of the hit
  mv_mult_: 'percent',
  // A skill's DMG Multiplier reads as a percentage, like the game's skill table
  hit_dmg_mult_: 'percent',
  // Enemy Stun / Unstun DMG Multipliers
  stun_: 'multiplier',
  unstun_: 'multiplier',
}

export function formulaValueKind(tag: Tag | undefined): FormulaValueKind {
  const q = tag?.q
  if (!q) return 'flat'
  const override = formulaValueKindOverrides[q]
  if (override) return override
  if (q.endsWith('_mult_')) return 'multiplier'
  if (q.endsWith('_')) return 'percent'
  return 'flat'
}

export function formulaValueString(val: number, kind: FormulaValueKind) {
  switch (kind) {
    case 'percent':
      return valueString(val, '%')
    case 'multiplier':
      return Number.isFinite(val) ? val.toFixed(3) : valueString(val)
    case 'flat':
      return valueString(val)
  }
}
