import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { conditionalEntries, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Trigger'

// 3.4 char_Trigger_gen.json core (Core Passive) and mindscapes.1 (M1). The game
// adds the two together:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/TriggerAbility/Trigger_UniqueSkill.json#L506-L512
// It applies the sum to a Stunned and to a non-Stunned enemy alike, without
// naming a damage type (#511):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/TriggerAbility/Trigger_UniqueSkill.json#L2720-L2787
describe('Trigger — Soul-Searching Gaze', () => {
  type TriggerSetup = Omit<SquadMember, 'key'>
  const hit = { aftershock_hit: 1 }

  function build(trigger: TriggerSetup, stunned: number, mates: SquadMember[]) {
    const members = [{ key, ...trigger }, ...mates] as const
    return squad(
      members,
      members.map(({ key }) =>
        conditionalEntries('enemy', key, null)('isStunned', stunned)
      )
    ).formula
  }

  /** Every kind of squad damage, by name */
  function squadDmg(trigger: TriggerSetup, stunned: number) {
    const formula = build(trigger, stunned, [
      { key: 'Evelyn' },
      { key: 'Yanagi' },
    ])
    // Velina consumes the Shock that Yanagi built up
    const vortexContributor = Number(getCharacterMeta('Yanagi').id)
    const vortex = build(trigger, stunned, [
      { key: 'Yanagi' },
      { key: 'Velina', conds: { vortexContributor } },
    ])
    return {
      'Evelyn’s Chain Attack': formula(
        'Evelyn',
        'ChainAttackLunaluxSnare_0:standardDmg'
      ),
      'Evelyn’s Ultimate': formula(
        'Evelyn',
        'UltimateLunaluxGarroteTimbre_0:standardDmg'
      ),
      'Trigger’s Chain Attack': formula(
        key,
        'ChainAttackStygianGuide_0:standardDmg'
      ),
      'Trigger’s Basic Attack': formula(
        key,
        'BasicAttackColdBoreShot_0:standardDmg'
      ),
      'Trigger’s Aftershock': formula(
        key,
        'BasicAttackHarmonizingShot_0:standardDmg'
      ),
      Anomaly: formula('Yanagi', 'anomalyDmgInst'),
      Disorder: formula('Yanagi', 'disorderDmgInst_electric'),
      Vortex: vortex('Velina', 'vortexDmgInst_electric'),
    }
  }

  type Dmg = ReturnType<typeof squadDmg>
  function expectRatio(on: Dmg, off: Dmg, ratio: number) {
    for (const name of Object.keys(off) as (keyof Dmg)[]) {
      expect(off[name], name).toBeGreaterThan(0)
      expect(on[name] / off[name], name).toBeCloseTo(ratio, 6)
    }
  }

  it('raises all squad damage by 35% at Core F on a non-Stunned enemy', () => {
    expectRatio(squadDmg({ conds: hit }, 0), squadDmg({}, 0), 1.35)
  })

  it('raises it by 20% at the lowest Core Skill level', () => {
    expectRatio(
      squadDmg({ core: 0, conds: hit }, 0),
      squadDmg({ core: 0 }, 0),
      1.2
    )
  })

  it('raises it by 55% with M1', () => {
    expectRatio(
      squadDmg({ mindscape: 1, conds: hit }, 0),
      squadDmg({ mindscape: 1 }, 0),
      1.55
    )
  })

  // 150% while Stunned, and 35% from the Core Passive
  it('raises 185% to 205% with M1 for all squad damage on a Stunned enemy', () => {
    const m0 = squadDmg({ conds: hit }, 1)
    expectRatio(m0, squadDmg({}, 1), 1.85 / 1.5)
    expectRatio(squadDmg({ mindscape: 1, conds: hit }, 1), m0, 2.05 / 1.85)
  })

  // Kafka raises Disorder by 35% on a non-Stunned enemy, and to no less than
  // 135% on a Stunned one (char_Kafka_gen.json core)
  it.each([
    [0, 1.35 + 0.35],
    [1, 1.85],
  ])(
    'combines with Kafka’s special multiplier for Disorder (Stunned: %i)',
    (stunned, multiplier) => {
      const disorder = (conds: Record<string, number>, third: SquadMember) =>
        build({ conds }, stunned, [{ key: 'Yanagi' }, third])(
          'Yanagi',
          'disorderDmgInst_electric'
        )
      expect(
        disorder(hit, { key: 'Kafka' }) / disorder({}, { key: 'Anby' })
      ).toBeCloseTo(multiplier / (stunned ? 1.5 : 1), 6)
    }
  )

  // Her Veil Vulnerability copies the Stun DMG Multiplier (150% + 35% + 20%),
  // capped at 210%, and replaces it whether the enemy is Stunned or not
  // (char_YeShunguang_gen.json core)
  it.each([
    [0, 0, 1.85],
    [0, 1, 1.85],
    [1, 0, 2.05],
    [1, 1, 2.05],
  ])(
    'raises Ye Shunguang’s Veil Vulnerability at M%i (Stunned: %i)',
    (mindscape, stunned, multiplier) => {
      const damage = (conds: Record<string, number>) =>
        build({ mindscape, conds }, stunned, [{ key: 'YeShunguang' }])(
          'YeShunguang',
          'BasicAttackEnlightenedMindSplittingCurrents_0:standardDmg'
        )
      expect(damage(hit) / damage({})).toBeCloseTo(multiplier / 1.5, 6)
    }
  )
})

// 3.4 char_Trigger_gen.json ability. The game compares CRIT Rate with 40%
// first:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/TriggerAbility/Trigger_MathSkill.json#L60-L112
describe('Trigger — Silver Lantern’s Gaze', () => {
  /** Trigger's Daze at this CRIT Rate. Evelyn (Attack) turns the ability on. */
  function daze(critRate: number, mate: 'Evelyn' | 'Nicole') {
    const at = (crit_: number) =>
      squad([{ key, stats: [ownBuff.initial.crit_.add(crit_)] }, { key: mate }])
    const trigger = at(critRate - at(0).final(key, 'crit_'))
    expect(trigger.final(key, 'crit_')).toBeCloseTo(critRate)
    return {
      aftershock: trigger.formula(
        key,
        'BasicAttackHarmonizingShot_0:dazeBuildup'
      ),
      basic: trigger.formula(key, 'BasicAttackColdBoreShot_0:dazeBuildup'),
    }
  }

  it.each([
    [0.05, 0],
    [0.25, 0],
    [0.4, 0],
    [0.65, 0.375],
    [0.9, 0.75],
    [1, 0.75],
  ])('at %d CRIT Rate, raises Aftershock Daze by %d', (critRate, bonus) => {
    const on = daze(critRate, 'Evelyn')
    const off = daze(critRate, 'Nicole')
    expect(off.aftershock).toBeGreaterThan(0)
    expect(on.aftershock / off.aftershock).toBeCloseTo(1 + bonus, 6)
    expect(on.basic / off.basic).toBeCloseTo(1, 6)
  })
})
