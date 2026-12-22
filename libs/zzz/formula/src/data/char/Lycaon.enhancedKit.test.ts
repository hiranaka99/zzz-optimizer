import type { AttributeKey, CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  anomalySquad,
  anomalySquadHits,
  characterId,
  resGain,
  windswept,
} from '../directIgnore/testIgnoreTable'
import type { formulas } from '../testFormulas'
import { conditionalEntries, enemyDebuff, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { squad, squadCalculator } from './testSquad'

const key = 'Lycaon'
type Hit = keyof (typeof formulas)[typeof key] & string

// Core Passive: HakushinData c89ce79, character/1141.json:2049 (Potential Lv. 0)
// and :2147 (Lv. 1+)
describe('Lycaon’s Core Passive debuff', () => {
  /** An Agent and Lycaon, with the debuff on or off */
  const gain = (
    agent: CharacterKey,
    potential: number,
    name = 'standardDmgInst',
    dmg_ = 0
  ) => {
    const damage = (exSpecial_assistFollowUp_hit: number) => {
      const members = [
        ...anomalySquad({
          key: agent,
          stats: [ownBuff.combat.common_dmg_.add(dmg_)],
        }).slice(0, /^(vortex|ultAbloom)/.test(name) ? 3 : 1),
        { key, potential, conds: { exSpecial_assistFollowUp_hit } } as const,
      ]
      const calc = squadCalculator(members, [
        // Cancels the 10% Fire RES of `squadCalculator`
        enemyDebuff.common.resRed_.fire.add(0.1),
        windswept,
      ])
      return listedTargetValue(calc, agent, name)
    }
    const off = damage(0)
    expect(off, name).toBeGreaterThan(0)
    return damage(1) / off
  }

  // Severian's own Core Passive gives him 25% DMG (character/1631.json:1683). A
  // combat log in #490 shows 1 + 0.25 + 0.3 = 1.55 on his Wind hits.
  it.each([
    ['fire', 'Burnice', 1],
    ['electric', 'Grace', 1],
    ['ether', 'Nicole', 1],
    ['physical', 'Piper', 1],
    ['wind', 'Severian', 1.25],
  ] as const)(
    'adds 30%% to the DMG Bonus of direct %s hits',
    (_, agent, own) => {
      const hit = 'standardDmgInst'
      expect(gain(agent, 0)).toBeCloseTo(1, 8)
      expect(gain(agent, 1)).toBeCloseTo((own + 0.3) / own, 8)
      expect(gain(agent, 1, hit, 0.8)).toBeCloseTo((own + 1.1) / (own + 0.8), 8)
      expect(gain(agent, 6)).toBeCloseTo((own + 0.3) / own, 8)
    }
  )

  // The game adds it in `OnBeingHit`, which Anomaly damage doesn't reach
  it.each<[CharacterKey, AttributeKey]>([
    ['Burnice', 'fire'],
    ['Grace', 'electric'],
    ['Vivian', 'ether'],
    ['Piper', 'physical'],
  ])(
    'leaves %s’s Anomaly, Disorder, Vortex and Abloom alone',
    (agent, attr) => {
      for (const [, name] of anomalySquadHits(agent, attr))
        expect(gain(agent, 1, name), name).toBeCloseTo(1, 8)
    }
  )

  it('leaves Windswept and Wind Disorder alone', () => {
    for (const name of ['anomalyDmgInst', 'disorderDmgInst_wind'])
      expect(gain('Severian', 1, name), name).toBeCloseTo(1, 8)
  })

  // "Deals Attribute Anomaly DMG": HakushinData c89ce79, tooltip 1000034
  it('leaves Remielle’s Luminize alone, but not her direct hits', () => {
    const [off, on] = [0, 1].map((exSpecial_assistFollowUp_hit) =>
      squadCalculator([
        {
          key: 'Remielle',
          mindscape: 1, // Special Voidflares
          conds: { voidflareContributor: characterId('Burnice') },
        },
        { key: 'Burnice' },
        { key, potential: 1, conds: { exSpecial_assistFollowUp_hit } },
      ])
    )
    for (const [name, ratio] of [
      ['ult_luminize_dmg', 1],
      ['ult_specialLuminize_dmg', 1],
      ['ult_fullStoreLuminize_dmg', 1],
      ['standardDmgInst', 1.3], // Fire, from Burnice
    ] as const) {
      const before = listedTargetValue(off, 'Remielle', name)
      expect(before, name).toBeGreaterThan(0)
      expect(
        listedTargetValue(on, 'Remielle', name) / before,
        name
      ).toBeCloseTo(ratio, 8)
    }
  })

  it.each([0, 1, 6])(
    'only lowers Ice RES for Ice hits, at Potential Lv. %i',
    (potential) => {
      for (const name of ['standardDmgInst', 'anomalyDmgInst'])
        for (const dmg_ of [0, 0.8])
          expect(gain('Ellen', potential, name, dmg_), name).toBeCloseTo(
            resGain(0.25),
            8
          )
    }
  )
})

describe('Lycaon’s enhanced kit', () => {
  const daze = (potential: number, hit: Hit, conds = {}) =>
    squad([{ key, potential, conds }]).formula(key, hit)

  // Core F raises Daze by 80%: character/1141.json:2147
  it.each<[Hit, number]>([
    ['BasicAttackMoonHunter_1:dazeBuildup', 1], // Charged
    ['DodgeCounterEtiquetteManual_0:dazeBuildup', 1.8],
    ['DashAttackKeepItClean_0:dazeBuildup', 1.8],
    ['BasicAttackMoonHunter_0:dazeBuildup', 1], // Not charged
    ['QuickAssistWolfPack_0:dazeBuildup', 1],
  ])('Potential Lv. 1 raises the Daze of %s ×%d', (hit, ratio) => {
    const base = daze(0, hit)
    expect(base).toBeGreaterThan(0)
    expect(daze(1, hit) / base).toBeCloseTo(ratio, 8)
    expect(daze(6, hit) / base).toBeCloseTo(ratio, 8)
  })

  it.each([0, 1])(
    'raises the Daze of charged Basic Attacks at Potential Lv. %i',
    (potential) => {
      const hit = 'BasicAttackMoonHunter_1:dazeBuildup'
      // Core 0 is 40% (character/1141.json:1965). Core levels also raise Impact.
      const perImpact = (core: number) => {
        const calc = squad([{ key, potential, core }])
        return calc.formula(key, hit) / calc.final(key, 'impact')
      }
      expect(perImpact(6) / perImpact(0)).toBeCloseTo(1.8 / 1.4, 8)
    }
  )

  // 6% per second left: character/1141.json:2147
  it.each([
    [0, 1],
    [1, 1.48],
  ])(
    'at Potential Lv. %i, 8s of Encircle Prey left raises Glacial Waltz’s Daze ×%d',
    (potential, ratio) => {
      const waltz =
        'AssistFollowUpVengefulCounterattackGlacialWaltz_0:dazeBuildup'
      expect(
        daze(potential, waltz, { durationLeft: 8 }) / daze(potential, waltz)
      ).toBeCloseTo(ratio, 8)
    }
  )

  // HakushinData c89ce79, character/1141.json:2050 and :2148
  it.each<[string, CharacterKey, number, number]>([
    ['Anomaly', 'Grace', 0, 0],
    ['Anomaly', 'Grace', 1, 0.35],
    ['Ice', 'Soukaku', 0, 0.35],
    ['Victoria Housekeeping Co.', 'Rina', 0, 0.35],
    ['no condition', 'Koleda', 1, 0],
  ])(
    'with a teammate for %s (%s) at Potential Lv. %i, adds %d Stun DMG Multiplier',
    (_, mate, potential, stun_) => {
      const damage = (stunned_enemy_hit: number) =>
        squad(
          [{ key, potential, conds: { stunned_enemy_hit } }, { key: mate }],
          [conditionalEntries('enemy', key, null)('isStunned', 1)]
        ).formula(key, 'BasicAttackMoonHunter_0:standardDmg')
      expect(damage(1) / damage(0)).toBeCloseTo((1.5 + stun_) / 1.5, 8)
    }
  )
})
