import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  conditionalEntries,
  own,
  ownBuff,
  type TagMapNodeEntries,
  wengineTagMapNodeEntries,
  withMember,
} from '../..'
import { squadCalculator } from './testSquad'

function squad(
  members: CharacterKey[],
  extra: TagMapNodeEntries = [],
  levels: Partial<Record<CharacterKey, number>> = {}
) {
  const calc = squadCalculator(
    members.map((key) => ({ key, level: levels[key] })),
    extra
  )
  return (key: CharacterKey) => {
    const view = calc.withTag({ src: key, dst: key })
    return Object.fromEntries(
      view
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.damageType1 === 'vortex')
        .map((read) => [read.tag.name!, view.compute(read).val])
    )
  }
}

it('lists the same Fire Vortex for the only Wind owner and Burn contributor', () => {
  const targets = squad(['Velina', 'Burnice'])
  expect(targets('Burnice').vortexDmgInst_fire).toBeGreaterThan(0)
  expect(targets('Velina')).toEqual(targets('Burnice'))
})

// 3.4 stats/Data/Characters/Promeia.json and char_Promeia_gen.json core.
// Core F gives 148 Mastery and 114 AP. Each point above 150 adds 1.5 AP.
it('uses Promeia’s AP with the Core conversion for Roxy’s Ice Vortex on both lists', () => {
  const targets = (members: CharacterKey[], extra: number) =>
    squad(members, withMember('Promeia', ownBuff.initial.anomMas.add(extra)))
  const at = targets(['Roxy', 'Promeia'], 2)
  const over = targets(['Roxy', 'Promeia'], 12)
  expect(at('Roxy').vortexDmgInst_ice).toBeGreaterThan(0)
  expect(at('Promeia')).toEqual(at('Roxy'))
  expect(
    over('Roxy').vortexDmgInst_ice / at('Roxy').vortexDmgInst_ice
  ).toBeCloseTo(129 / 114, 8)
  expect(over('Promeia')).toEqual(over('Roxy'))
  // With two possible sources of Freeze, only the contributors list theirs.
  const mixed = targets(['Roxy', 'Promeia', 'Ellen'], 12)
  expect(mixed('Roxy')).toEqual({})
  expect(mixed('Promeia')).toEqual(over('Promeia'))
  expect(mixed('Ellen').vortexDmgInst_ice).toBeGreaterThan(0)
})

// 3.4 stats/Data/Characters/{Roxy,Severian,Piper,Jane}.json:4.
it('keeps individual Vortex targets without summing ambiguous sources when Velina is absent', () => {
  const shared = squad(['Roxy', 'Piper', 'Jane'])
  expect(shared('Roxy')).toEqual({})
  for (const key of ['Piper', 'Jane'] as const)
    expect(shared(key).vortexDmgInst_physical).toBeGreaterThan(0)

  const owners = squad(['Roxy', 'Severian', 'Jane'])
  expect(owners('Jane')).toEqual({})
  for (const key of ['Roxy', 'Severian'] as const)
    expect(owners(key).vortexDmgInst_physical).toBeGreaterThan(0)
})

// 3.4 tooltips_gen.json 3000004. Windswept settles the other Anomaly
// regardless of which Wind agent owns the hit. Lumiflux cannot supply it.
it('keeps Refringed Burn on both Vortex lists with Roxy as the Wind owner', () => {
  const active = conditionalEntries(
    'Remielle',
    'Remielle',
    null
  )('refringed', 1)
  const targets = squad(['Remielle', 'Roxy', 'Burnice'], [active])
  expect(targets('Burnice').vortexDmgInst_fire).toBeGreaterThan(0)
  expect(targets('Roxy')).toEqual(targets('Burnice'))
  const missing = squad(['Remielle', 'Roxy'], [active])
  expect(missing('Roxy')).toEqual({})
  const noWind = squad(['Remielle', 'Burnice'], [active])
  expect(noWind('Burnice')).toEqual({})
})

const select = conditionalEntries('Velina', 'Velina', null)

// 3.4 stats/Data/Characters/Aria.json and char_Aria_gen.json core, ability.
// #141 Ether Vortex: 650% + 125% × 13s, including Collaborative Stage once.
// char_Velina_gen.json ability, Tea Party grants another 10% at M0.
it('uses Aria’s Corruption when inferred or selected alongside Nicole', () => {
  const solo = squad(['Velina', 'Aria'])
  const atk = 124 + 59 * 7.4992 + 222 + 75
  const expected = atk * 2.06 * 2 * (794 / (794 + 953)) * 22.75 * 1.1
  expect(solo('Aria').vortexDmgInst_ether).toBeCloseTo(expected, 6)
  expect(solo('Velina')).toEqual(solo('Aria'))
  const members: CharacterKey[] = ['Velina', 'Aria', 'Nicole']
  const ambiguous = squad(members)
  expect(ambiguous('Velina')).toEqual({})
  const choose = (key: CharacterKey) =>
    squad(members, [
      select('vortexContributor', Number(getCharacterMeta(key).id)),
    ])
  const aria = choose('Aria')
  expect(aria('Velina')).toEqual(solo('Aria'))
  expect(aria('Aria')).toEqual(solo('Aria'))
  expect(aria('Nicole')).toEqual({})
  const supported = choose('Nicole')
  expect(supported('Nicole').vortexDmgInst_ether).toBeGreaterThan(0)
  expect(supported('Velina')).toEqual(supported('Nicole'))
})

it('requires a Wind owner independently of who enabled shared Windswept', () => {
  const members: CharacterKey[] = ['Roxy', 'Piper', 'Velina']
  for (const toggler of ['Roxy', 'Velina'] as const) {
    const windswept = conditionalEntries(
      'anomaly',
      toggler,
      null
    )('windswept', 1)
    const ambiguous = squad(members, [windswept])
    for (const member of members) expect(ambiguous(member)).toEqual({})
    for (const owner of ['Roxy', 'Velina'] as const) {
      const targets = squad(members, [
        windswept,
        select('vortexOwner', Number(getCharacterMeta(owner).id)),
      ])
      expect(targets(owner).vortexDmgInst_physical).toBeGreaterThan(0)
      expect(targets('Piper')).toEqual(targets(owner))
      expect(targets(owner === 'Roxy' ? 'Velina' : 'Roxy')).toEqual({})
    }
  }
})

it('binds the consumed attribute to the chosen agent and rejects a replaced contributor', () => {
  const members: CharacterKey[] = ['Velina', 'Miyabi', 'Ellen']
  const choose = select(
    'vortexContributor',
    Number(getCharacterMeta('Miyabi').id)
  )
  const ambiguous = squad(members)
  expect(ambiguous('Velina')).toEqual({})
  const frost = squad(members, [choose])
  expect(Object.keys(frost('Velina'))).toEqual(['vortexDmgInst_frost'])
  expect(frost('Miyabi')).toEqual(frost('Velina'))
  expect(frost('Ellen')).toEqual({})
  const replaced = squad(['Velina', 'Burnice', 'Ellen'], [choose])
  expect(replaced('Velina')).toEqual({})
  const ice = squad(['Velina', 'Ellen'], [choose])
  expect(Object.keys(ice('Velina'))).toEqual(['vortexDmgInst_ice'])
})

// 3.4 in-game phase 1 text, dm-localization/assets/locales/en/wengine_JoyauDore_gen.json.
// One stack grants the equipper 7% Vortex DMG before the squad AP threshold.
// With Anby alone, Tea Party cannot increase the baseline.
it('resolves Joyau Dore on the selected owner only, on both target lists', () => {
  for (const owner of ['Velina', 'Roxy'] as const) {
    const compare = (stacks: number) =>
      squad(
        owner === 'Velina' ? ['Velina', 'Anby'] : ['Velina', 'Anby', 'Roxy'],
        [
          ...withMember(
            'Velina',
            ...wengineTagMapNodeEntries({
              key: 'JoyauDore',
              level: 1,
              modification: 0,
              phase: 1,
            })
          ),
          select('vortexOwner', Number(getCharacterMeta(owner).id)),
          conditionalEntries(
            'JoyauDore',
            'Velina',
            null
          )('windExSpecialUsed', stacks),
        ]
      )
    const base = compare(0)
    const active = compare(1)
    expect(
      active(owner).vortexDmgInst_electric / base(owner).vortexDmgInst_electric
    ).toBeCloseTo(owner === 'Velina' ? 1.07 : 1, 8)
    expect(active('Anby')).toEqual(active(owner))
  }
})

// Compare a single synthetic stat change with the same Burn, including when
// both agents can build it. Nothing about squad order implies a share.
it('scales only with the selected Fire contributor’s buildup stats', () => {
  const members: CharacterKey[] = ['Velina', 'Burnice', 'Soldier11']
  const chosen = select(
    'vortexContributor',
    Number(getCharacterMeta('Soldier11').id)
  )
  const damage = (extra: TagMapNodeEntries = [], levels = {}) => {
    const targets = squad(members, [chosen, ...extra], levels)
    expect(targets('Velina')).toEqual(targets('Soldier11'))
    expect(targets('Burnice')).toEqual({})
    return targets('Velina').vortexDmgInst_fire
  }
  const base = damage()
  expect(base).toBeGreaterThan(0)
  for (const change of [
    ownBuff.initial.atk.add(100),
    ownBuff.initial.anomProf.add(100),
    ownBuff.initial.dmg_.fire.add(0.25),
    ownBuff.initial.pen.add(100),
    ownBuff.initial.pen_.add(0.25),
  ]) {
    expect(damage(withMember('Soldier11', change))).toBeGreaterThan(base)
    expect(damage(withMember('Velina', change))).toBe(base)
    expect(damage(withMember('Burnice', change))).toBe(base)
  }
  expect(damage([], { Soldier11: 55 })).toBeLessThan(base)
  expect(damage([], { Velina: 55 })).toBe(base)
})

// CNPRODWin3.4.0 rev. 21230404, #141 timing examples. Five seconds of
// Burn left gives 1,400%, a fresh Burn gives 1,900%.
// https://www.hoyolab.com/article/45484490
it('uses Soldier 11’s Burn from either target list in both application orders', () => {
  const compare = (windFirst: boolean) => {
    const targets = squad(
      ['Soldier11', 'Velina'],
      [
        conditionalEntries('anomaly', 'Velina', null)('anomTimePassed', 5),
        conditionalEntries(
          'anomaly',
          'Soldier11',
          null
        )('vortexWindsweptFirst', +windFirst),
      ]
    )
    expect(targets('Velina')).toEqual(targets('Soldier11'))
    return targets('Velina').vortexDmgInst_fire
  }
  expect(compare(true) / compare(false)).toBeCloseTo(19 / 14, 8)
})
