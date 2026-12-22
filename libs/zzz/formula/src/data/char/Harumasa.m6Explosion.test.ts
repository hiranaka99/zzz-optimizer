import { expect, it } from 'vitest'
import { own, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Harumasa'
const explosion = 'm6_dmg'

function harumasa(build: Omit<SquadMember, 'key'>) {
  // Remove DEF and CRIT to read flat DMG directly.
  const stats = [ownBuff.combat.defIgn_.add(1), ...(build.stats ?? [])]
  return squad([{ key, ...build, stats }], [], 'nonCrit')
}

const targets = ({ calc }: ReturnType<typeof squad>) =>
  calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag.name)

it.each([0, 1, 2, 3, 4, 5])(
  'has no electromagnetic explosion at M%i, even with flat DMG',
  (mindscape) => {
    const flat = harumasa({
      mindscape,
      stats: [ownBuff.combat.flat_dmg.add(100)],
    })
    expect(flat.formula(key, explosion)).toBe(0)
    expect(targets(flat)).not.toContain(explosion)
  }
)

// "dealing 1,500% of Harumasa's ATK to the target as Electric DMG"
// (HakushinData c89ce79, character/1201.json, Mindscape 6)
it('deals 1,500% ATK as Electric DMG at M6', () => {
  const base = harumasa({ mindscape: 6 })
  expect(targets(base)).toContain(explosion)
  expect(base.formula(key, explosion)).toBeCloseTo(15 * base.final(key, 'atk'))

  const electric = harumasa({
    mindscape: 6,
    stats: [ownBuff.combat.dmg_.electric.add(0.5)],
  })
  expect(electric.formula(key, explosion)).toBeCloseTo(
    base.formula(key, explosion) * 1.5
  )

  const flat = harumasa({
    mindscape: 6,
    stats: [ownBuff.combat.flat_dmg.add(100)],
  })
  expect(
    flat.formula(key, explosion) - base.formula(key, explosion)
  ).toBeCloseTo(100)
})
