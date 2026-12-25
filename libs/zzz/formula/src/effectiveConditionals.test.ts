import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { potential as potentials } from '@genshin-optimizer/zzz/stats/shared'
import { beforeAll, expect, it } from 'vitest'
import { squadCalculator } from './data/char/testSquad'
import { loadFormulaSheets } from './data/runtime'
import { conditionalEntries, own, teamBuff } from './data/util'
import { effectiveConditionals } from './effectiveConditionals'
import { conditionals } from './meta'

beforeAll(() => loadFormulaSheets(allCharacterKeys, []) as Promise<void>)

type Setting = { name: string; max?: number; list?: readonly string[] }
const settings = (key: CharacterKey) =>
  Object.values(conditionals[key] as Record<string, Setting>).map(
    ({ name, max, list }) => ({ name, max: max ?? list?.length ?? 1 })
  )

/** Everything that an Agent's sheet lists, as one text to compare */
function listed(
  key: CharacterKey,
  mindscape: number,
  potential: number,
  conds: Record<string, number>
) {
  const calc = squadCalculator(
    [{ key, mindscape, potential, conds }],
    [conditionalEntries('anomaly', key, null)('windswept', 1)]
  ).withTag({ src: key, dst: key })
  const { formulas, buffs } = own.listing
  return [formulas, buffs, teamBuff.listing.buffs]
    .flatMap((listing) => calc.listFormulas(listing))
    .map((read) => `${JSON.stringify(read.tag)} ${calc.compute(read).val}`)
    .join('\n')
}

const agents = allCharacterKeys.flatMap((key) =>
  (potentials[key].length ? [0, 6] : [0]).map((potential) => ({
    key,
    potential,
  }))
)

// An effect that a Mindscape adds changes something from that Mindscape on, and
// nothing before it.
it.each(agents)(
  'knows which settings of $key count at each Mindscape with Potential $potential',
  ({ key, potential }) => {
    const all = settings(key)
    const on = Object.fromEntries(all.map(({ name, max }) => [name, max]))
    const first = Object.fromEntries(all.map(({ name }) => [name, 1]))
    const known = new Map<string, string>()
    const texts = (mindscape: number, conds: Record<string, number>) => {
      const id = JSON.stringify([mindscape, conds])
      const text = known.get(id) ?? listed(key, mindscape, potential, conds)
      known.set(id, text)
      return text
    }
    /** Whether a setting changes anything, with the others on, off or at 1 */
    const counts = (mindscape: number, name: string) =>
      [on, { [name]: on[name]! }, first].some(
        (conds) =>
          texts(mindscape, conds) !== texts(mindscape, { ...conds, [name]: 0 })
      )
    let before = effectiveConditionals(key, { mindscape: 0, potential })
    for (const mindscape of [1, 2, 3, 4, 5, 6]) {
      const now = effectiveConditionals(key, { mindscape, potential })
      for (const name of before) expect(now, name).toContain(name)
      for (const name of now) {
        if (before.has(name)) continue
        expect.soft(counts(mindscape - 1, name), `${name} below`).toBe(false)
        expect.soft(counts(mindscape, name), name).toBe(true)
      }
      before = now
    }
  }
)
