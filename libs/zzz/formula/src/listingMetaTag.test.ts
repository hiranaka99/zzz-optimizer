import { constant, prod, read, sum, tag } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  loadFormulaSheets,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '.'
import type { Tag } from './data/util'
import { customHeal, enemy, own, ownBuff, teamBuff } from './data/util'

function calc(key: CharacterKey, ...others: CharacterKey[]) {
  const members = [key, ...others]
  return zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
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
      )
    ),
    enemy.common.unstun_.add(1),
    enemy.common.stun_.add(1.5),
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
  it('lists only the team heal for teammates and reads it from its owner', () => {
    const c = zzzCalculatorWithEntries([
      ...customHeal('sharedHeal', constant(1), { team: true }),
      ...customHeal('personalHeal', constant(2)),
    ])
    const heals = c.listFormulas(teamBuff.listing.formulas)
    expect(heals.map(({ tag }) => tag)).toMatchObject([
      { et: 'own', q: 'heal', name: 'sharedHeal' },
    ])
  })
  it('shares static stats across squad hits within each member and preset', () => {
    const c = calc('Sunbringer', 'Yuzuha', 'Miyabi')
    const hits = c
      .listFormulas(own.listing.formulas)
      .filter(
        ({ tag }) =>
          tag.q === 'sharpDmg' &&
          ['BasicAttackThornbreak_0', 'BasicAttackThornbreak_1'].includes(
            tag.name!
          )
      )
    // Computed with the unmodified squad calculator at ee1a45bed.
    expect(hits.map((hit) => c.compute(hit).val)).toEqual([
      963.3445647932076, 1102.1522037588447,
    ])
    const { usedCats, categoryBits } = c.compute(own.char.lvl).meta
    for (const key of [
      'name',
      'attribute',
      'damageType1',
      'damageType2',
      'skillType1',
      'skillType2',
    ])
      expect(usedCats & categoryBits[key]!).toBe(0)
    for (const stat of [own.base.atk, own.initial.atk]) {
      const expected = c.gather(stat.tag)
      for (const hit of hits)
        expect(c.withTag(hit.tag).gather(stat.tag)).toBe(expected)
      expect(c.withTag({ src: 'Miyabi' }).gather(stat.tag)).not.toBe(expected)
      expect(c.withTag({ preset: 'preset1' }).gather(stat.tag)).not.toBe(
        expected
      )
    }
  })
  it('shares unqualified stat gathers without dropping a hit-specific buff', () => {
    const name = 'BasicAttackThornbreak_0'
    const other = 'BasicAttackThornbreak_1'
    const c = zzzCalculatorWithEntries([
      ownBuff.combat.atk.add(4),
      ownBuff.combat.atk.name(name).add(7),
    ])
    const stat = own.combat.atk
    expect(c.withTag({ name }).compute(stat).val).toBe(11)
    expect(c.withTag({ name: other }).compute(stat).val).toBe(4)
    expect(c.withTag({ name: other }).gather(stat.tag)).toBe(c.gather(stat.tag))
  })
  it('resolves conditional provenance only when requested, even across presets', () => {
    const cond = conditionalEntries('Yuzuha', 'Yuzuha', 'Miyabi')
    const first = cond('tanuki_wish', 1)
    const second = cond('tanuki_wish', 0)
    const other = conditionalEntries(
      'Sunbringer',
      'Sunbringer',
      null
    )('eternalDay', 1)
    const c = zzzCalculatorWithEntries([
      { ...first, tag: { ...first.tag, preset: 'preset0' } },
      { ...second, tag: { ...second.tag, preset: 'preset1' } },
      other,
    ])
    const active = read({ ...first.tag, preset: 'preset0' }, 'max')
    const inactive = read({ ...second.tag, preset: 'preset1' }, 'max')
    const result = c.compute(sum(active, read(other.tag, 'max'), active))
    const conds = result.meta.conds
    expect(conds).toEqual({
      Miyabi: { Yuzuha: { Yuzuha: { tanuki_wish: 1 } } },
      All: { Sunbringer: { Sunbringer: { eternalDay: 1 } } },
    })
    expect(result.meta.conds).toBe(conds)
    // The four-level debug view cannot represent two values for the same key.
    const combined = c.compute(sum(active, inactive))
    expect(combined.val).toBe(1)
    expect(() => combined.meta.conds).toThrow(/cannot merge/)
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
    ]) {
      const visible = c.listFormulas(listing)
      expect(visible.map((x) => x.tag)).toEqual(
        c
          .gather(listing.tag)
          .filter((x) => x.val)
          .map((x) => x.meta.tag)
      )
      for (const listed of visible) {
        const { meta } = c.compute(read(listed.tag, listed.ex))
        expect(withoutDst(meta.tag!)).toEqual(withoutDst(listed.tag))
      }
    }
  })
})
