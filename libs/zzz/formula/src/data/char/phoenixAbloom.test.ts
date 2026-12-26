import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { describe, expect, it } from 'vitest'
import { wengineTagMapNodeEntries } from '../..'
import {
  conditionalEntries,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squadCalculator } from './testSquad'
import { anomalyMultipliers } from './util'

const settings = {
  basicAbloom: 'basicAbloomDmg',
  ultAbloom: 'ultAbloomDmg',
  m4Abloom: 'm4AbloomDmg',
} as const
type Setting = keyof typeof settings
const allSettings = Object.keys(settings) as Setting[]

const id = (key: CharacterKey) => Number(getCharacterMeta(key).id)

function phoenix(on: Setting[], mindscape = 4): SquadMember {
  return {
    key: 'Phoenix',
    mindscape,
    skills: { basic: 1, chain: 1 },
    conds: Object.fromEntries(on.map((setting) => [setting, 1])),
  }
}

function squad(
  members: SquadMember[],
  critMode: CritMode = 'nonCrit',
  extra: TagMapNodeEntries = []
) {
  const calc = squadCalculator(members, extra, critMode)
  return {
    dmg: (key: CharacterKey, name: string) =>
      listedTargetValue(calc, key, name),
    /** Phoenix's Abloom hits on `key`'s page, in listing order */
    listed: (key: CharacterKey) =>
      calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .map(({ tag }) => tag.name!)
        .filter((name) => Object.values<string>(settings).includes(name)),
  }
}

// #300. Phoenix's triggers set OverrideFinalDamageRatio, one value for every
// attribute (HakushinData character/1641.json gives 225%, 300% and M4 600%).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pheony_UniqueSkill.json#L196-L330
// Basic and Ultimate gain 20% and 27% per level. Mindscape 3 raises them to 3.
const multipliers = {
  basicAbloom: 2.25 + 0.4,
  ultAbloom: 3 + 0.54,
  m4Abloom: 6,
}

describe('Phoenix’s Abloom hits', () => {
  it.each([
    ['Phoenix', 'fire'],
    ['Piper', 'physical'],
    ['Vivian', 'ether'],
    ['Miyabi', 'ice'],
    ['Anton', 'electric'],
    ['Roxy', 'wind'],
  ] as const)('each deal a fixed multiplier for %s', (key, attribute) => {
    const mates = key === 'Phoenix' ? [] : [{ key }]
    const all = squad([phoenix(allSettings), ...mates])
    expect(all.listed(key)).toHaveLength(3)
    for (const setting of allSettings) {
      const name = settings[setting]
      const only = squad([phoenix([setting]), ...mates])
      expect(only.listed(key)).toEqual([name])
      expect(all.dmg(key, name)).toBe(only.dmg(key, name))
      expect(
        all.dmg(key, name) / all.dmg(key, 'anomalyDmgInst'),
        name
      ).toBeCloseTo(multipliers[setting] / anomalyMultipliers[attribute], 8)
    }
  })

  it('start at 225% and 300% at skill level 1', () => {
    const { dmg } = squad([phoenix(allSettings, 0)])
    const burn = dmg('Phoenix', 'anomalyDmgInst') / anomalyMultipliers.fire
    expect(dmg('Phoenix', 'basicAbloomDmg') / burn).toBeCloseTo(2.25, 8)
    expect(dmg('Phoenix', 'ultAbloomDmg') / burn).toBeCloseTo(3, 8)
  })

  it('are listed only while their own setting is on and unlocked', () => {
    const none = squad([phoenix([]), { key: 'Piper' }])
    const locked = squad([phoenix(['m4Abloom'], 3), { key: 'Piper' }])
    for (const key of ['Phoenix', 'Piper'] as const) {
      expect(none.listed(key)).toEqual([])
      expect(locked.listed(key)).toEqual([])
    }
  })

  it('scale with the stats of the member whose Anomaly was triggered', () => {
    const atk = [ownBuff.combat.atk_.add(1)]
    const base = squad([phoenix(allSettings), { key: 'Piper' }])
    const mate = squad([phoenix(allSettings), { key: 'Piper', stats: atk }])
    const own = squad([
      { ...phoenix(allSettings), stats: atk },
      { key: 'Piper' },
    ])
    for (const name of Object.values(settings)) {
      expect(mate.dmg('Piper', name)).toBeGreaterThan(base.dmg('Piper', name))
      expect(mate.dmg('Phoenix', name)).toBe(base.dmg('Phoenix', name))
      expect(own.dmg('Piper', name)).toBe(base.dmg('Piper', name))
    }
  })

  it('aren’t listed for an Agent without an Attribute Anomaly', () => {
    const { listed } = squad([phoenix(allSettings), { key: 'Remielle' }])
    expect(listed('Remielle')).toEqual([])
  })

  // 3.4 char_Phoenix_gen.json basic.BasicAttackPurifyingFlame,
  // chain.SoulSearchingBlaze. M4's Abloom has no such line.
  it('crit for 40% more on the Basic and Ultimate hits only', () => {
    const members = [phoenix(allSettings), { key: 'Piper' as const }]
    const crit = squad(members, 'crit')
    const nonCrit = squad(members, 'nonCrit')
    for (const key of ['Phoenix', 'Piper'] as const) {
      const ratio = (name: string) =>
        crit.dmg(key, name) / nonCrit.dmg(key, name)
      expect(ratio('basicAbloomDmg')).toBeCloseTo(1.4, 8)
      expect(ratio('ultAbloomDmg')).toBeCloseTo(1.4, 8)
      expect(ratio('m4AbloomDmg')).toBeCloseTo(1, 8)
      expect(ratio('anomalyDmgInst')).toBeCloseTo(1, 8)
    }
  })

  // #302. Sear covers all Anomaly DMG, so it stacks with the hits' own bonus.
  it('gain Sear’s CRIT like any other Abloom', () => {
    const sear = { ...phoenix(allSettings) }
    sear.conds = { ...sear.conds, sear: 1 }
    const on = squad([sear, { key: 'Piper' }], 'crit')
    const nonCrit = squad([sear, { key: 'Piper' }], 'nonCrit')
    const ratio = (name: string) =>
      on.dmg('Piper', name) / nonCrit.dmg('Piper', name)
    const shared = ratio('anomalyDmgInst')
    expect(shared).toBeGreaterThan(1)
    expect(ratio('m4AbloomDmg')).toBeCloseTo(shared, 8)
    expect(ratio('basicAbloomDmg')).toBeCloseTo(shared + 0.4, 8)
    expect(ratio('ultAbloomDmg')).toBeCloseTo(shared + 0.4, 8)
  })
})

describe('Phoenix’s Abloom bonuses', () => {
  // 3.4 char_Phoenix_gen.json mindscapes.6. Lv60 attackers against 953 DEF.
  it('ignore 40% DEF at M6 on the three hits only', () => {
    const members = (mindscape: number): SquadMember[] => [
      phoenix(allSettings, mindscape),
      { key: 'Piper' },
      { key: 'Vivian', conds: { abloom: 1 } },
    ]
    const [m5, m6] = [5, 6].map((mindscape) => squad(members(mindscape)))
    const defIgn = (794 + 953) / (794 + 953 * 0.6)
    // M6 also gives Phoenix 15% RES ignore on all of Phoenix's own damage
    // (3.4 char_Phoenix_gen.json mindscapes.6). The enemy has 10% Fire RES.
    const ownResIgn = (0.9 + 0.15) / 0.9
    for (const [key, attribute, resIgn] of [
      ['Phoenix', 'fire', ownResIgn],
      ['Piper', 'physical', 1],
    ] as const) {
      const ratio = (name: string) => m6.dmg(key, name) / m5.dmg(key, name)
      for (const name of Object.values(settings))
        expect(ratio(name), `${key} ${name}`).toBeCloseTo(defIgn * resIgn, 8)
      for (const name of [
        'coreAbloomDmg',
        'anomalyDmgInst',
        `disorderDmgInst_${attribute}`,
        'standardDmgInst',
      ])
        expect(ratio(name), `${key} ${name}`).toBeCloseTo(resIgn, 8)
    }
  })

  it.each([
    [
      'Velina',
      'windAbloomDmg',
      { windAbloom: 1, windContributor: id('Velina') },
    ],
    ['Aria', 'perfectPitchAbloomDmg', { abloomContributor: id('Aria') }],
  ] as const)(
    'stay off %s’s own Abloom, which Sear still raises',
    (key, name, conds) => {
      const windswept = conditionalEntries('anomaly', key, null)('windswept', 1)
      const damage = (on: string[], mindscape: number) =>
        squad(
          [
            {
              key: 'Phoenix',
              mindscape,
              conds: Object.fromEntries(on.map((setting) => [setting, 1])),
            },
            { key, conds: { ...conds } },
            { key: 'Vivian' },
          ],
          'crit',
          [windswept]
        ).dmg(key, name)
      const off = damage([], 4)
      expect(off).toBeGreaterThan(0)
      expect(damage(allSettings, 4)).toBe(off)
      expect(damage(allSettings, 6)).toBe(off)
      expect(damage(['sear'], 4)).toBeGreaterThan(off)
    }
  )
})

describe('Phoenix’s Abloom hits next to other sources', () => {
  it.each([
    ['Vivian', 'coreAbloomDmg'],
    ['Burnice', 'exSpecialAbloomDmg'],
    ['Grace', 'grenadeAbloomDmg'],
  ] as const)('stay separate from %s’s Abloom', (key, hit) => {
    const damage = (on: Setting[], abloom: number) =>
      squad([
        phoenix(on),
        { key, potential: 1, conds: { abloom } },
        { key: 'Piper' },
      ])
    const both = damage(allSettings, 1)
    const phoenixOnly = damage(allSettings, 0)
    const otherOnly = damage([], 1)
    for (const member of ['Phoenix', key, 'Piper'] as const) {
      for (const name of Object.values(settings))
        expect(both.dmg(member, name)).toBe(phoenixOnly.dmg(member, name))
      expect(both.dmg(member, hit)).toBe(otherOnly.dmg(member, hit))
      expect(() => phoenixOnly.dmg(member, hit)).toThrow(
        'Missing Optimize target'
      )
    }
  })

  // Phoenix is the attacker, and Tea Party checks for Velina (velinaTeaParty.ts)
  it('don’t gain Velina’s Tea Party on Wind', () => {
    const damage = (mindscape: number) =>
      squad([phoenix(allSettings), { key: 'Velina', mindscape }])
    const [m1, m2] = [1, 2].map(damage)
    const wind = (team: typeof m1) => team.dmg('Velina', 'anomalyDmgInst')
    // Mindscape 2 strengthens Tea Party
    expect(wind(m2)).toBeGreaterThan(wind(m1))
    for (const name of Object.values(settings))
      expect(m2.dmg('Velina', name), name).toBe(m1.dmg('Velina', name))
    // Tea Party raises Velina's Windswept by 10% (3.4 char_Velina_gen.json)
    expect(m1.dmg('Velina', 'm4AbloomDmg') / wind(m1)).toBeCloseTo(
      multipliers.m4Abloom / anomalyMultipliers.wind / 1.1,
      8
    )
  })

  // Today's behaviour: the bonuses of the member whose Anomaly was triggered
  // apply. It isn't confirmed in game that the W-Engine of an Agent who didn't
  // trigger the Abloom raises it. #406 will check.
  it('rise with Frostfall Sickle’s Abloom bonus on the wearer', () => {
    const damage = (stacks: number) =>
      squad(
        [
          phoenix(allSettings),
          {
            key: 'Miyabi',
            stats: wengineTagMapNodeEntries({
              key: 'FrostfallSickle',
              level: 60,
              modification: 5,
              phase: 1,
            }),
          },
        ],
        'nonCrit',
        [
          conditionalEntries(
            'FrostfallSickle',
            'Miyabi',
            null
          )('specialUsed', stacks),
        ]
      )
    const off = damage(0)
    const on = damage(2)
    const ratio = (name: string) =>
      on.dmg('Miyabi', name) / off.dmg('Miyabi', name)
    // The Ice DMG of the same stacks raises Freeze as well
    for (const name of Object.values(settings)) {
      expect(ratio(name), name).toBeGreaterThan(ratio('anomalyDmgInst'))
      expect(on.dmg('Phoenix', name)).toBe(off.dmg('Phoenix', name))
    }
  })
})
