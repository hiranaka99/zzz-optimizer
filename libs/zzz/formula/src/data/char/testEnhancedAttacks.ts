import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect } from 'vitest'
import { fireRes } from '../directIgnore/testIgnoreTable'
import { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { squad } from './testSquad'

export function expectOtherFormulasUnchanged(
  key: CharacterKey,
  before: ReturnType<typeof squad>,
  after: ReturnType<typeof squad>,
  changed: readonly string[],
  controls: readonly string[]
) {
  const others = Object.keys(formulas[key]).filter(
    (name) => !changed.includes(name)
  )
  for (const name of controls) {
    expect(others).toContain(name)
    expect(before.formula(key, name), name).toBeGreaterThan(0)
  }
  for (const name of others)
    expect(after.formula(key, name), name).toBeCloseTo(
      before.formula(key, name),
      6
    )
}

export function expectExistingResultsUnchanged(
  key: CharacterKey,
  locked: ReturnType<typeof squad>,
  unlocked: ReturnType<typeof squad>,
  newHits: string[]
) {
  for (const name of Object.keys(formulas[key])) {
    if (newHits.includes(name.split(':')[0])) continue
    expect(unlocked.formula(key, name), name).toEqual(locked.formula(key, name))
  }
}

export function expectEnhancedFlatDmg(
  key: CharacterKey,
  hits: string[],
  conds?: Record<string, number>
) {
  // Remove DEF, Fire RES and CRIT to measure the flat DMG contribution
  // directly.
  const stats = [
    ownBuff.combat.defIgn_.add(1),
    ownBuff.combat.resIgn_.fire.add(fireRes),
  ]
  const buffed = [...stats, ownBuff.combat.flat_dmg.add(100)]
  const locked = squad([{ key, conds, stats: buffed }], [], 'nonCrit')
  const inactive =
    conds && squad([{ key, potential: 1, stats: buffed }], [], 'nonCrit')
  const active = { key, potential: 1, conds }
  const base = squad([{ ...active, stats }], [], 'nonCrit')
  const boosted = squad([{ ...active, stats: buffed }], [], 'nonCrit')
  for (const hit of hits) {
    const name = `${hit}:standardDmg`
    expect.soft(locked.formula(key, name), `${hit} locked`).toBe(0)
    if (inactive)
      expect.soft(inactive.formula(key, name), `${hit} inactive`).toBe(0)
    expect(
      boosted.formula(key, name) - base.formula(key, name),
      hit
    ).toBeCloseTo(100)
  }
}
