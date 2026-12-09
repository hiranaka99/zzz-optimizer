import {
  compileTagMapValues,
  read,
  setDebugMode,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  conditionals,
  formulas,
  teamData,
  withMember,
} from '../..'
import { Calculator } from '../../calculator'
import { data, keys, values } from '..'
import {
  conditionalEntries,
  customDerivedDmg,
  customSharpDmg,
  enemy,
  enemyDebuff,
  hitDmg,
  own,
  percent,
  type Tag,
  type TagMapNodeEntries,
} from '../util'

setDebugMode(true)
// This is generally unnecessary, but without it, some tags in `DebugCalculator` will be missing
Object.assign(values, compileTagMapValues(keys, data))

function testCalculator(
  characterKey: CharacterKey,
  mindscape: number,
  conds: Record<string, number> = {},
  core = 6
) {
  const data: TagMapNodeEntries = [
    ...teamData([characterKey]),
    ...withMember(
      characterKey,
      ...charTagMapNodeEntries({
        level: 60,
        promotion: 5,
        key: characterKey,
        mindscape,
        potential: 0,
        basic: 11,
        dodge: 11,
        special: 11,
        assist: 11,
        chain: 11,
        core,
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.res_.fire.add(0.1),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(characterKey, characterKey, null)(name, value)
    ),
  ]
  return new Calculator(keys, values, compileTagMapValues(keys, data))
}

describe('hitDmg', () => {
  const hit = customSharpDmg(
    'TestHit_0',
    { attribute: 'fire', damageType1: 'ult', skillType1: 'chainSkill' },
    percent(1)
  )

  it('reads the hit with its own tags only', () => {
    expect(hitDmg(hit, 'TestHit_0').tag).toEqual({
      name: 'TestHit_0',
      et: 'own',
      qt: 'formula',
      q: 'sharpDmg',
      attribute: 'fire',
      damageType1: 'ult',
      damageType2: null,
      skillType1: 'chainSkill',
      skillType2: null,
    })
  })
  it('throws if the hit is not registered', () => {
    expect(() => hitDmg(hit, 'TestHit_1')).toThrowError('TestHit_1')
    // A formula that is not a hit's DMG
    const derived = customDerivedDmg('derived', hitDmg(hit, 'TestHit_0'))
    expect(() => hitDmg(derived, 'derived')).toThrowError('derived')
  })
})

describe('Gash Buildup Rate', () => {
  /**
   * Final Gash Buildup Rate, read with no damage type (`allDmgTypes`: only
   * the buffs that apply to every hit) and for Assist Follow-Ups.
   */
  function gashBuildup(
    key: CharacterKey,
    {
      mindscape,
      conds,
      core,
    }: { mindscape: number; conds?: Record<string, number>; core?: number }
  ) {
    const calc = testCalculator(key, mindscape, conds, core).withTag({
      src: key,
      dst: key,
    })
    const { gashBuildup_ } = own.final
    return {
      allDmgTypes: calc.compute(gashBuildup_).val,
      assistFollowUp: calc.compute(gashBuildup_.assistFollowUp[0]).val,
    }
  }

  it("is 15% for Sunbringer's Assist Follow-Ups from her Core Passive", () => {
    const { allDmgTypes, assistFollowUp } = gashBuildup('Sunbringer', {
      mindscape: 0,
    })
    expect(allDmgTypes).toEqual(0)
    expect(assistFollowUp).toBeCloseTo(0.15)
  })

  it('gains 10% at Sunbringer M1, for every damage type', () => {
    const { allDmgTypes, assistFollowUp } = gashBuildup('Sunbringer', {
      mindscape: 1,
    })
    expect(allDmgTypes).toBeCloseTo(0.1)
    expect(assistFollowUp).toBeCloseTo(0.25)
  })

  describe('Claret', () => {
    const cond = conditionals.Claret
    const crimsonInscription = { [cond.crimsonInscription.name]: 1 }
    const laceration = { [cond.lacerationTriggered.name]: 1 }
    const both = { ...crimsonInscription, ...laceration }
    const claret = (options: Parameters<typeof gashBuildup>[1]) =>
      gashBuildup('Claret', options).allDmgTypes

    it('is 0 outside the Crimson Inscription state', () => {
      expect(claret({ mindscape: 0 })).toEqual(0)
    })

    it('follows her Core Skill level in the Crimson Inscription state', () => {
      // Core Skill level F (highest, the default) and none (lowest)
      expect(claret({ mindscape: 0, conds: crimsonInscription })).toBeCloseTo(
        0.5
      )
      expect(
        claret({ mindscape: 0, conds: crimsonInscription, core: 0 })
      ).toBeCloseTo(0.2)
    })

    it('gains 20% at M1 when her attack triggers Laceration', () => {
      expect(claret({ mindscape: 1 })).toEqual(0)
      expect(claret({ mindscape: 1, conds: laceration })).toBeCloseTo(0.2)
      expect(claret({ mindscape: 1, conds: both })).toBeCloseTo(0.7)
      // Below M1 the conditional does nothing
      expect(claret({ mindscape: 0, conds: laceration })).toEqual(0)
      expect(claret({ mindscape: 0, conds: both })).toBeCloseTo(0.5)
    })
  })

  it('is in the stat listing of Armorers only', () => {
    const listedStats = (key: CharacterKey) =>
      testCalculator(key, 0)
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => !tag.name && tag.qt === 'final')
        .map(({ tag }) => tag.q)
    // Sunbringer is an Armorer, Anby is a Stun agent
    expect(listedStats('Sunbringer')).toContain('gashBuildup_')
    expect(listedStats('Anby')).toContain('atk')
    expect(listedStats('Anby')).not.toContain('gashBuildup_')
  })
})

describe('Sunbringer Emberburst', () => {
  const key: CharacterKey = 'Sunbringer'
  const cond = conditionals.Sunbringer
  const emberburstTag = formulas.Sunbringer.core_emberburst.tag as Tag
  const ult1 = 'UltimateFaceTheRoadAheadTogether'
  const ult2 = 'UltimateThisWishShallReshapeTheWorld'
  const torch = 'EXSpecialAttackKindledLightTorchOfEternalDay'

  function compute(mindscape: number, conds: Record<string, number> = {}) {
    // Same context as the UI. The solver has no `dst`.
    const calc = testCalculator(key, mindscape, conds).withTag({
      src: key,
      dst: key,
    })
    const hit = (name: string) =>
      calc.compute(
        read(
          formulas.Sunbringer[
            `${name}:sharpDmg` as keyof typeof formulas.Sunbringer
          ].tag as Tag,
          undefined
        )
      ).val
    return {
      hit,
      emberburst: calc.compute(read(emberburstTag, undefined)).val,
    }
  }

  it('is 0 if nothing builds up Embermark', () => {
    expect(compute(6).emberburst).toEqual(0)
  })

  it('accumulates 60% of the DMG of the Core Passive skills', () => {
    const skills = [
      'BasicAttackFlagbearerGatheringBlades',
      'EXSpecialAttackNightburnEternalDarknesssDemise',
      torch,
      ult1,
      ult2,
    ] as const
    for (const skill of skills) {
      const { hit, emberburst } = compute(0, {
        [cond[`${skill}_uses`].name]: 1,
      })
      expect(hit(`${skill}_0`)).toBeGreaterThan(0)
      expect(emberburst).toBeCloseTo(0.6 * hit(`${skill}_0`))
    }
  })

  it('sums the uses of every skill', () => {
    const { hit, emberburst } = compute(0, {
      [cond[`${ult1}_uses`].name]: 1,
      [cond[`${torch}_uses`].name]: 3,
    })
    expect(emberburst).toBeCloseTo(
      0.6 * (hit(`${ult1}_0`) + 3 * hit(`${torch}_0`))
    )
  })

  it('accumulates 40% of Maim DMG', () => {
    const { hit, emberburst } = compute(0, { [cond.maimInstances.name]: 3 })
    expect(hit('BasicAttackThornbreak_4')).toBeGreaterThan(0)
    expect(hit('BasicAttackThornbreak_4')).toBeCloseTo(
      hit('BasicAttackFlagbearer_4')
    )
    expect(emberburst).toBeCloseTo(3 * 0.4 * hit('BasicAttackThornbreak_4'))
  })

  it('only accumulates from other skills at M2, at 30% of their DMG', () => {
    const conds = {
      [cond.m2_BasicAttackThornbreak_uses.name]: 2,
      [cond.m2_AssistFollowUpUnfalteringZeal_uses.name]: 1,
    }
    expect(compute(1, conds).emberburst).toEqual(0)

    const { hit, emberburst } = compute(2, conds)
    // A use is every hit of the skill. Maim is counted by `maimInstances`
    const basic =
      hit('BasicAttackThornbreak_0') +
      hit('BasicAttackThornbreak_1') +
      hit('BasicAttackThornbreak_2') +
      hit('BasicAttackThornbreak_3')
    // Includes the Core Passive DMG bonus that only applies to this hit
    const assist = hit('AssistFollowUpUnfalteringZeal_0')
    expect(assist).toBeGreaterThan(
      (hit('CounterAssistBastionOfHope_0') * 5.276) / 8.421
    )
    expect(emberburst).toBeCloseTo(0.3 * 1.35 * (2 * basic + assist))
  })

  it("accumulates 40% of the other squad members' Maim DMG", () => {
    const conds = { [cond.teammateMaimDmg.name]: 10000 }
    expect(compute(0, conds).emberburst).toBeCloseTo(0.4 * 10000)
    // M2 also applies to any squad member's Maim
    expect(compute(2, conds).emberburst).toBeCloseTo(0.4 * 1.35 * 10000)
  })

  it('accumulates 35% more at M2', () => {
    const { hit, emberburst } = compute(2, {
      [cond[`${ult1}_uses`].name]: 1,
      [cond.maimInstances.name]: 1,
    })
    expect(emberburst).toBeCloseTo(
      1.35 * (0.6 * hit(`${ult1}_0`) + 0.4 * hit('BasicAttackThornbreak_4'))
    )
  })

  it('adds the M4 bonus to one use of the chosen skill', () => {
    const uses = {
      [cond[`${torch}_uses`].name]: 2,
      [cond[`${ult2}_uses`].name]: 2,
    }
    // devoteesPhantom: 1 = torchOfEternalDay, 2 = reshapeTheWorld
    const none = compute(4, uses)
    expect(none.emberburst).toBeCloseTo(
      0.6 * 1.35 * 2 * (none.hit(`${torch}_0`) + none.hit(`${ult2}_0`))
    )
    const onTorch = compute(4, { ...uses, [cond.devoteesPhantom.name]: 1 })
    expect(onTorch.emberburst).toBeCloseTo(
      0.6 *
        ((2 * 1.35 + 0.65) * onTorch.hit(`${torch}_0`) +
          2 * 1.35 * onTorch.hit(`${ult2}_0`))
    )
    const onUlt = compute(4, { ...uses, [cond.devoteesPhantom.name]: 2 })
    expect(onUlt.emberburst).toBeCloseTo(
      0.6 *
        (2 * 1.35 * onUlt.hit(`${torch}_0`) +
          (2 * 1.35 + 0.65) * onUlt.hit(`${ult2}_0`))
    )
    // Needs the skill to be used, and M4
    expect(compute(4, { [cond.devoteesPhantom.name]: 1 }).emberburst).toEqual(0)
    const m3 = compute(3, { ...uses, [cond.devoteesPhantom.name]: 1 })
    expect(m3.emberburst).toBeCloseTo(
      0.6 * 1.35 * 2 * (m3.hit(`${torch}_0`) + m3.hit(`${ult2}_0`))
    )
  })

  it('applies 80% of the Embermark of the second Ultimate again at M6', () => {
    const { hit, emberburst } = compute(6, {
      [cond[`${ult2}_uses`].name]: 1,
      [cond[`${ult1}_uses`].name]: 1,
      [cond.devoteesPhantom.name]: 2,
    })
    expect(emberburst).toBeCloseTo(
      0.6 * (1.35 * hit(`${ult1}_0`) + (1.35 + 0.65) * 1.8 * hit(`${ult2}_0`))
    )
  })

  it('is the same without a target, as read by the solver', () => {
    const conds = {
      [cond[`${ult2}_uses`].name]: 1,
      [cond.m2_AssistFollowUpUnfalteringZeal_uses.name]: 2,
      [cond.maimInstances.name]: 3,
    }
    const calc = testCalculator(key, 6, conds).withTag({ src: key })
    const { emberburst } = compute(6, conds)
    expect(emberburst).toBeGreaterThan(0)
    expect(calc.compute(read(emberburstTag, undefined)).val).toBeCloseTo(
      emberburst
    )
  })
})
