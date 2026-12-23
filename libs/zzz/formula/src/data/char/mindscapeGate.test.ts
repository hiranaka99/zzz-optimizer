import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { conditionals } from '../../meta'
import { formulas } from '../testFormulas'
import { own, ownBuff } from '../util'
import { squad } from './testSquad'

/** Every setting of an Agent, turned on or to its highest value */
const settingsOn = (key: CharacterKey) =>
  Object.fromEntries(
    Object.values<{ name: string; max?: number }>(conditionals[key]).map(
      ({ name, max = 1 }) => [name, max]
    )
  )

/** The formulas named after each Mindscape, e.g. `m6_dmg` */
const rows = allCharacterKeys.flatMap((key) =>
  [1, 2, 3, 4, 5, 6].flatMap((level) => {
    const names = Object.keys(formulas[key]).filter((name) =>
      name.startsWith(`m${level}_`)
    )
    return names.length ? [{ key, level, names }] : []
  })
)

// Flat DMG is added after Base DMG, so it reveals a lock on Base DMG alone
it.each(rows)(
  '$key unlocks $names at Mindscape $level',
  ({ key, level, names }) => {
    const targetsAt = (mindscape: number) => {
      const { calc, formula } = squad(
        [
          {
            key,
            mindscape,
            potential: 6,
            conds: settingsOn(key),
            stats: [ownBuff.combat.flat_dmg.add(1000)],
          },
        ],
        [],
        'nonCrit'
      )
      const listed = new Set(
        calc
          .withTag({ src: key, dst: key })
          .listFormulas(own.listing.formulas)
          .map(({ tag }) => tag.name)
      )
      return names.map((name) => ({
        name,
        listed: listed.has(name),
        value: formula(key, name as never),
      }))
    }

    for (const { name, listed, value } of targetsAt(level - 1)) {
      expect.soft(listed, `${name} listed below M${level}`).toBe(false)
      expect.soft(value, `${name} below M${level}`).toBe(0)
    }
    for (const { name, listed, value } of targetsAt(level)) {
      expect.soft(listed, `${name} listed at M${level}`).toBe(true)
      expect.soft(value, `${name} at M${level}`).toBeGreaterThan(0)
    }
  }
)
