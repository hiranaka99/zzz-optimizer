import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squadCalculator } from './testSquad'
import { anomalyMultipliers } from './util'

const settings = {
  mercilessJudgmentAbloom: 'mercilessJudgmentAbloomDmg',
  hangingJudgmentAbloom: 'hangingJudgmentAbloomDmg',
  glaciatingImpalementAbloom: 'glaciatingImpalementAbloomDmg',
} as const
type Setting = keyof typeof settings
const allSettings = Object.keys(settings) as Setting[]
const m6Hit = 'promeiaM6AbloomDmg'
const allHits: string[] = [...Object.values(settings), m6Hit]

const promeia = (
  on: readonly Setting[],
  mindscape = 0,
  core = 6
): SquadMember => ({
  key: 'Promeia',
  mindscape,
  core,
  conds: Object.fromEntries(on.map((setting) => [setting, 1])),
})

function squad(members: SquadMember[]) {
  const calc = squadCalculator(members, [], 'nonCrit')
  const dmg = (key: CharacterKey, name: string) =>
    listedTargetValue(calc, key, name)
  return {
    dmg,
    /** A hit's multiplier, from `key`'s Attribute Anomaly of `attribute` */
    multiplier: (
      key: CharacterKey,
      attribute: keyof typeof anomalyMultipliers,
      name: string
    ) =>
      (dmg(key, name) / dmg(key, 'anomalyDmgInst')) *
      anomalyMultipliers[attribute],
    /** Promeia's Abloom hits on `key`'s page, in listing order */
    listed: (key: CharacterKey) =>
      calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .map(({ tag }) => tag.name!)
        .filter((name) => allHits.includes(name)),
  }
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json: Core Passive #L1633
// to #L1717 by Core level,
// Chain Attack #L1132, Ultimate #L1137, M2 #L1743 and M6 #L1767. Promeia's
// triggers set OverrideFinalDamageRatio, one value for every attribute:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_UniqueSkill.json#L117-L230
/** Multipliers at Core F, below Mindscape 2 */
const multipliers = {
  mercilessJudgmentAbloomDmg: 6.35,
  hangingJudgmentAbloomDmg: 1,
  glaciatingImpalementAbloomDmg: 2.5,
}

describe('Promeia’s Abloom hits', () => {
  it.each([
    ['Promeia', 'ice'],
    ['Piper', 'physical'],
    ['Vivian', 'ether'],
    ['Burnice', 'fire'],
    ['Anton', 'electric'],
    ['Roxy', 'wind'],
  ] as const)('each deal a fixed multiplier for %s', (key, attribute) => {
    const mates = key === 'Promeia' ? [] : [{ key }]
    const expectMultipliers = (
      mindscape: number,
      expected: Record<string, number>
    ) => {
      const { listed, multiplier } = squad([
        promeia(allSettings, mindscape),
        ...mates,
      ])
      expect(new Set(listed(key))).toEqual(new Set(Object.keys(expected)))
      for (const [name, value] of Object.entries(expected))
        expect(
          multiplier(key, attribute, name),
          `M${mindscape} ${name}`
        ).toBeCloseTo(value, 8)
    }
    expectMultipliers(1, multipliers)
    // M2 adds 120% to the Abloom from Trial by Cold, which is Merciless Judgment's
    const m2 = { ...multipliers, mercilessJudgmentAbloomDmg: 7.55 }
    expectMultipliers(2, m2)
    expectMultipliers(6, { ...m2, promeiaM6AbloomDmg: 2 })
  })

  it.each(
    [3.3, 3.85, 4.35, 4.85, 5.35, 5.85, 6.35].map(
      (value, core) => [core, value] as const
    )
  )(
    'follow the Core Skill for Merciless Judgment only, at level %i',
    (core, mercilessJudgmentAbloomDmg) => {
      const { multiplier } = squad([promeia(allSettings, 0, core)])
      for (const [name, value] of Object.entries({
        ...multipliers,
        mercilessJudgmentAbloomDmg,
      }))
        expect(multiplier('Promeia', 'ice', name), name).toBeCloseTo(value, 8)
    }
  )

  it.each(allSettings)('are listed only while %s is on', (setting) => {
    const at = (on: readonly Setting[], mindscape: number) =>
      squad([promeia(on, mindscape), { key: 'Piper' }])
    const all = at(allSettings, 6)
    const only = at([setting], 6)
    // M6's extra Abloom comes with Merciless Judgment's
    const hits =
      setting === 'mercilessJudgmentAbloom'
        ? [settings[setting], m6Hit]
        : [settings[setting]]
    for (const key of ['Promeia', 'Piper'] as const) {
      expect(at([], 6).listed(key)).toEqual([])
      expect(at([setting], 5).listed(key)).toEqual([settings[setting]])
      expect(only.listed(key)).toEqual(hits)
      // The other settings don't change them
      for (const name of hits)
        expect(all.dmg(key, name), name).toBe(only.dmg(key, name))
    }
  })

  it('scale with the stats of the member whose Anomaly was triggered', () => {
    const stats = [ownBuff.combat.atk_.add(1)]
    const source = promeia(allSettings, 6)
    const base = squad([source, { key: 'Piper' }])
    const mate = squad([source, { key: 'Piper', stats }])
    const owner = squad([{ ...source, stats }, { key: 'Piper' }])
    for (const name of allHits) {
      expect(mate.dmg('Piper', name)).toBeGreaterThan(base.dmg('Piper', name))
      expect(owner.dmg('Piper', name)).toBe(base.dmg('Piper', name))
    }
  })

  it.each([
    [
      'Phoenix',
      { basicAbloom: 1, ultAbloom: 1, m4Abloom: 1 },
      ['basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg'],
    ],
    [
      'Vivian',
      { abloom: 1, guard_feathers_consumed: 5 },
      ['coreAbloomDmg', 'm6_guard_feather_abloom_dmg'],
    ],
    ['Burnice', { abloom: 1 }, ['exSpecialAbloomDmg']],
    ['Grace', { abloom: 1 }, ['grenadeAbloomDmg']],
  ] as const)('stay separate from %s’s', (key, conds, hits) => {
    const damage = (on: readonly Setting[], other: Record<string, number>) =>
      squad([
        promeia(on, 6),
        { key, mindscape: 6, potential: 1, conds: other },
        { key: 'Piper' },
      ])
    const both = damage(allSettings, conds)
    const promeiaOnly = damage(allSettings, {})
    const otherOnly = damage([], conds)
    for (const member of ['Promeia', key, 'Piper'] as const) {
      for (const name of allHits)
        expect(both.dmg(member, name), name).toBe(promeiaOnly.dmg(member, name))
      for (const name of hits)
        expect(both.dmg(member, name), name).toBe(otherOnly.dmg(member, name))
    }
  })
})
