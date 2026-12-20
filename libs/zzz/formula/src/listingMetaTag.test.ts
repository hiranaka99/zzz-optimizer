import { constant, prod, read, sum, tag } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  loadFormulaSheets,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '.'
import type { Tag } from './data/util'
import { enemy, own, ownBuff, teamBuff } from './data/util'

function calc(key: CharacterKey) {
  return zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        key,
        level: 60,
        promotion: 5,
        mindscape: 6,
        potential: 6,
        basic: 12,
        dodge: 12,
        special: 12,
        assist: 12,
        chain: 12,
        core: 6,
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
  ]).withTag({ src: key, dst: key })
}

/** `tag` without its `dst`, which the context adds when computing */
function withoutDst({ dst: _, ...tag }: Tag) {
  return tag
}

describe('listed formulas and buffs', () => {
  beforeAll(async () => {
    await loadFormulaSheets(allCharacterKeys, [])
  })
  it('reuses a listing across equivalent views without crossing presets or teams', () => {
    const c = calc('Anby')
    const formulas = c.listFormulas(own.listing.formulas)
    expect(formulas.length).toBeGreaterThan(0)
    expect(c.withTag({ dst: 'Ben' }).listFormulas(own.listing.formulas)).toBe(
      formulas
    )
    expect(
      c.withTag({ preset: 'preset1' }).listFormulas(own.listing.formulas)
    ).not.toBe(formulas)
    expect(calc('Anby').listFormulas(own.listing.formulas)).not.toBe(formulas)
  })
  it('keeps a nested named zero in a multiplier and shares empty conditionals', () => {
    const c = calc('Anby')
    const named = tag(constant(0), { qt: 'initial', q: 'atk' })
    const zero = prod(2, named)
    const multiplier = c.compute(sum(1, zero, prod(0, 3)))
    expect(multiplier.val).toBe(1)
    expect(multiplier.meta.ops.map(({ val }) => val)).toEqual([1, 0])
    expect(multiplier.meta.mentionsName).toBe(true)
    expect(c.compute(sum(2, zero)).meta.mentionsName).toBe(false)
    expect(multiplier.meta.conds).toBe(c.compute(constant(0)).meta.conds)
  })
  // The UI titles a field and its tooltip from the computed value's tag, so a
  // value that collapses onto one operand must keep the tag it was listed with
  it.each(allCharacterKeys)('of %s compute with their listed tag', (key) => {
    const c = calc(key)
    for (const listing of [
      own.listing.formulas,
      ownBuff.listing.buffs,
      teamBuff.listing.buffs,
    ])
      for (const listed of c.listFormulas(listing)) {
        const { meta } = c.compute(read(listed.tag, listed.ex))
        expect(withoutDst(meta.tag!)).toEqual(withoutDst(listed.tag))
      }
  })
})
