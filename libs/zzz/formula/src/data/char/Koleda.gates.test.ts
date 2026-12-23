import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { conditionalEntries } from '../util'
import { squad } from './testSquad'

const key = 'Koleda'

const chainHits = {
  Koleda: 'ChainAttackNaturalDisaster_0',
  Soldier11: 'ChainAttackUpliftingFlame_0',
} as const

/**
 * How much Koleda's 2 debuff stacks multiply `attacker`'s Chain Attack DMG.
 * The Stunned setting is saved on the Agent being optimized, listed first.
 */
function chainGain(
  attacker: keyof typeof chainHits,
  members: CharacterKey[],
  { stunned = 1, potential = 0 } = {}
) {
  const damage = (exSpecial_debuff: number) =>
    squad(
      members.map((member) =>
        member === key
          ? { key, potential, conds: { exSpecial_debuff } }
          : { key: member }
      ),
      [conditionalEntries('enemy', members[0], null)('isStunned', stunned)]
    ).formula(attacker, `${chainHits[attacker]}:standardDmg` as never)
  expect(damage(0)).toBeGreaterThan(0)
  return damage(2) / damage(0)
}

// Each of the 2 stacks adds 35% Chain Attack DMG against a Stunned target
// (HakushinData c89ce79, character/1101.json, Passive 1101501-1101514). The
// debuff is on the enemy, so it raises every squad member's Chain Attacks:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_MathSkill.json#L49-L73
describe('Koleda — Additional Ability: Belobog Management', () => {
  it("raises an optimized teammate's Chain Attacks by 70% on a Stunned enemy", () => {
    // Soldier 11's Additional Ability already gives 32.5% Fire DMG on a
    // Stunned enemy: (1 + 0.325 + 0.7) / (1 + 0.325)
    const members: CharacterKey[] = ['Soldier11', key]
    expect(chainGain('Soldier11', members)).toBeCloseTo(1.5283, 4)
    expect(chainGain('Soldier11', members, { stunned: 0 })).toBeCloseTo(1)
  })

  it("raises Koleda's own Chain Attacks by 70% when she is optimized", () => {
    const members: CharacterKey[] = [key, 'Soldier11']
    expect(chainGain(key, members)).toBeCloseTo(1.7)
    expect(chainGain(key, members, { stunned: 0 })).toBeCloseTo(1)
  })

  // Fire, Belobog Heavy Industries and Rupture match in both kits; the base kit
  // (1101501-1101507) doesn't list Armorer, the enhanced kit (1101508-1101514)
  // does. Claret is an Electric Armorer, Anton an Electric Belobog agent, Yixuan
  // an Ether Rupture agent, and Anby matches nothing.
  it.each([
    { teammate: 'Claret', potential: 0, gain: 1 },
    { teammate: 'Claret', potential: 1, gain: 1.7 },
    { teammate: 'Soldier11', potential: 0, gain: 1.7 },
    { teammate: 'Anton', potential: 0, gain: 1.7 },
    { teammate: 'Yixuan', potential: 0, gain: 1.7 },
    { teammate: 'Anby', potential: 0, gain: 1 },
    { teammate: 'Anby', potential: 1, gain: 1 },
  ] as const)(
    'multiplies Chain Attack DMG by $gain with $teammate at Potential Lv. $potential',
    ({ teammate, potential, gain }) => {
      expect(chainGain(key, [key, teammate], { potential })).toBeCloseTo(gain)
    }
  )
})

type Setup = { potential?: number; mindscape?: number; quick_use?: number }

const boilingFurnace = 'EXSpecialAttackBoilingFurnace'
const hammerTime = 'SpecialAttackHammerTime'

/** The Daze of a hit, over its Daze without Core F's 60% on EX Special Attacks */
function dazeMult(
  hit: number,
  { quick_use = 0, ...member }: Setup,
  ability = boilingFurnace
) {
  const daze = (member: Omit<Setup, 'quick_use'>, quick_use = 0) =>
    squad([{ key, ...member, conds: { quick_use } }]).formula(
      key,
      `${ability}_${hit}:dazeBuildup` as never
    )
  const base = daze({}) / (ability === boilingFurnace ? 1.6 : 1)
  expect(base).toBeGreaterThan(0)
  return daze(member, quick_use) / base
}

// Rows 0, 1 and 2 of both skills are the Strike, the Explosion and the Explosion
// (Teamwork): HakushinData c89ce79, character/1101.json, skills 1101101-1101103
// and 1101104-1101106. The Quick Detonations (1101003 and 1101005) have no rows
// of their own. Row 1 stands for them, since the text says that quick use
// directly triggers the explosion.
//
// Core F gives +60% EX Special Daze. At Potential Lv. 1+, "Explosions triggered
// this way", by quick use after a Basic Attack, inflict 10% more, and Mindscape
// 1 gives quick use another 15% (HakushinData c89ce79, character/1101.json).
// Both check the same quick-use explosion states:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/OokumaMari_Upgrade_01.json#L140-L179
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/OokumaMariAbility/OokumaMari_Talent_01.json#L12-L56
// The Teamwork Explosion only happens on quick use, so both are always on for it.
// Neither the 10% nor the 15% is given to hits outside the explosion states, so
// the Strike gets neither.
describe('Koleda — EX Special Attack: Boiling Furnace Daze', () => {
  it.each([
    { potential: 0, mindscape: 0, quick_use: 0, explosion: 1.6, teamwork: 1.6 },
    { potential: 0, mindscape: 0, quick_use: 1, explosion: 1.6, teamwork: 1.6 },
    { potential: 1, mindscape: 0, quick_use: 0, explosion: 1.6, teamwork: 1.7 },
    { potential: 1, mindscape: 0, quick_use: 1, explosion: 1.7, teamwork: 1.7 },
    {
      potential: 0,
      mindscape: 1,
      quick_use: 1,
      explosion: 1.75,
      teamwork: 1.75,
    },
    {
      potential: 0,
      mindscape: 1,
      quick_use: 0,
      explosion: 1.6,
      teamwork: 1.75,
    },
    {
      potential: 1,
      mindscape: 1,
      quick_use: 0,
      explosion: 1.6,
      teamwork: 1.85,
    },
    {
      potential: 1,
      mindscape: 1,
      quick_use: 1,
      explosion: 1.85,
      teamwork: 1.85,
    },
  ])(
    'is x1.6 (Strike), x$explosion (Explosion) and x$teamwork (Teamwork) at Potential Lv. $potential, M$mindscape, quick use $quick_use',
    ({ explosion, teamwork, ...setup }) => {
      expect(dazeMult(0, setup)).toBeCloseTo(1.6)
      expect(dazeMult(1, setup)).toBeCloseTo(explosion)
      expect(dazeMult(2, setup)).toBeCloseTo(teamwork)
    }
  )
})

// Mindscape 1 covers the Special Attack's explosions too. It has no other Daze bonus.
describe('Koleda — Special Attack: Hammer Time Daze', () => {
  it.each([
    { mindscape: 0, quick_use: 0, explosion: 1, teamwork: 1 },
    { mindscape: 0, quick_use: 1, explosion: 1, teamwork: 1 },
    { mindscape: 1, quick_use: 0, explosion: 1, teamwork: 1.15 },
    { mindscape: 1, quick_use: 1, explosion: 1.15, teamwork: 1.15 },
  ])(
    'is x1 (Strike), x$explosion (Explosion) and x$teamwork (Teamwork) at M$mindscape, quick use $quick_use',
    ({ explosion, teamwork, ...setup }) => {
      expect(dazeMult(0, setup, hammerTime)).toBeCloseTo(1)
      expect(dazeMult(1, setup, hammerTime)).toBeCloseTo(explosion)
      expect(dazeMult(2, setup, hammerTime)).toBeCloseTo(teamwork)
    }
  )
})
