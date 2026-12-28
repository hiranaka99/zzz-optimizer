import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { formulas, sheetSettings } from '../testFormulas'
import { ownBuff } from '../util'
import { listedTargetNames } from './listedTargetValue'
import { squad } from './testSquad'

/** Every setting of an Agent, turned on or to its highest value */
const settingsOn = (key: CharacterKey) =>
  Object.fromEntries(sheetSettings(key).map(({ name, max = 1 }) => [name, max]))

/** The formulas named after each Mindscape, e.g. `m6_dmg` */
const rows = allCharacterKeys.flatMap((key) =>
  [1, 2, 3, 4, 5, 6].flatMap((level) => {
    const names = Object.keys(formulas[key]).filter((name) =>
      name.startsWith(`m${level}_`)
    )
    return names.length ? [{ key, level, names }] : []
  })
)

it.each(rows)(
  '$key unlocks $names at Mindscape $level',
  ({ key, level, names }) => {
    const conds = settingsOn(key)
    // Flat DMG can leak through a lock on Base DMG alone.
    const flat = [
      ownBuff.combat.flat_dmg.add(1000),
      ownBuff.combat.anom_flat_dmg.add(1000),
    ]
    for (let mindscape = 0; mindscape <= level; mindscape++) {
      const unlocked = mindscape === level
      const { calc, formula } = squad(
        [{ key, mindscape, potential: 6, conds, stats: unlocked ? [] : flat }],
        [],
        'nonCrit'
      )
      const listed = new Set(listedTargetNames(calc, key))
      for (const name of names) {
        const label = `${name} at M${mindscape}`
        expect.soft(listed.has(name), label).toBe(unlocked)
        const value = expect.soft(formula(key, name), label)
        if (unlocked) value.toBeGreaterThan(0)
        else value.toBe(0)
      }
    }
  }
)
