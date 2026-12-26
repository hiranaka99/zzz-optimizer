import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import pyrois, {
  data_gen as pyroisStats,
} from '@genshin-optimizer/zzz/stats/char/Pyrois'
import remielle from '@genshin-optimizer/zzz/stats/char/Remielle'
import roxyMap from '@genshin-optimizer/zzz/stats/char/Roxy'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  discTagMapNodeEntries,
  listTeammateTeamBuffReads,
  remielleStoredVoidflares,
  toTag,
  wengineTagMapNodeEntries,
} from '../..'
import {
  Claret,
  FeatheredFate,
  Jane,
  JuFufu,
  Kafka,
  Lucia,
  OdeOfResurrectedWings,
  Phoenix,
  Remielle,
  Robin,
  Sunbringer,
  Vivian,
} from '../../meta'
import { formulas } from '../testFormulas'
import {
  conditionalEntries,
  customDerivedDmg,
  customSharpDmg,
  enemy,
  enemyDebuff,
  hitDmg,
  own,
  ownBuff,
  percent,
  type Tag,
  type TagMapNodeEntries,
  team,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import {
  type CritMode,
  type SquadMember,
  squad,
  squadCalculator,
} from './testSquad'
import { atSkillLevel } from './util'

function testCalculator(
  characterKey: CharacterKey,
  mindscape: number,
  conds: Record<string, number> = {},
  core = 6
) {
  return squadCalculator([{ key: characterKey, mindscape, conds, core }])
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
   * the buffs that apply to every hit).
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
    return { allDmgTypes: calc.compute(own.final.gashBuildup_).val }
  }

  describe('Sunbringer', () => {
    /** Final Gash Buildup Rate of one of Sunbringer's Assist Follow-Up hits */
    function assistFollowUpGash(mindscape: number, hit: string) {
      return testCalculator('Sunbringer', mindscape)
        .withTag({ src: 'Sunbringer', dst: 'Sunbringer', name: hit })
        .compute(own.final.gashBuildup_.assistFollowUp[0]).val
    }
    const eldredaAndLindverne = [
      'AssistFollowUpUnfalteringZeal_0',
      'AssistFollowUpUnwaveringDevotion_0',
    ]
    const dracaene = 'AssistFollowUpLighthouseInTheSky_0'

    it("is 15% for Eldreda's and Lindverne's Assist Follow-Ups from her Core Passive", () => {
      expect(gashBuildup('Sunbringer', { mindscape: 0 }).allDmgTypes).toEqual(0)
      for (const hit of eldredaAndLindverne)
        expect(assistFollowUpGash(0, hit)).toBeCloseTo(0.15)
    })

    it("does not apply the Core Passive to Dracaene's Assist Follow-Up", () => {
      expect(assistFollowUpGash(0, dracaene)).toEqual(0)
      expect(assistFollowUpGash(1, dracaene)).toBeCloseTo(0.1)
    })

    it('gains 10% at M1, for every damage type', () => {
      expect(
        gashBuildup('Sunbringer', { mindscape: 1 }).allDmgTypes
      ).toBeCloseTo(0.1)
      for (const hit of eldredaAndLindverne)
        expect(assistFollowUpGash(1, hit)).toBeCloseTo(0.25)
    })
  })

  describe('Claret', () => {
    const cond = Claret.conditionals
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

describe.each([
  ['Claret', 'BasicAttackBloodforgingFourForms_0:sharpDmg', 'electric'],
  ['Sunbringer', 'BasicAttackThornbreak_0:sharpDmg', 'fire'],
] as const)('%s Sharp DMG', (key, basic, attribute) => {
  function calculator(stats: TagMapNodeEntries = [], mode: CritMode = 'avg') {
    const conds =
      key === 'Sunbringer'
        ? {
            [Sunbringer.conditionals.BasicAttackFlagbearerGatheringBlades_uses
              .name]: 1,
          }
        : undefined
    return squadCalculator([{ key, stats, conds }], [], mode).withTag({
      src: key,
      dst: key,
    })
  }

  const generic = formulas[key].sharpDmgInst.tag
  const hits = [generic, formulas[key][basic].tag]
  if (key === 'Sunbringer') hits.push(formulas.Sunbringer.core_emberburst.tag)

  const damage = read(generic, undefined)
  it('uses 150% of final DEF for Base DMG, independent of ATK', () => {
    const base = read({ ...generic, q: 'sharpDmgBase' }, undefined)
    const plain = calculator()
    const def = calculator([ownBuff.combat.def.add(500)])
    const atk = calculator([ownBuff.combat.atk.add(500)])
    const expected = plain.compute(own.final.def).val * 1.5
    expect(plain.compute(base).val).toBeCloseTo(expected)
    expect(def.compute(base).val).toBeCloseTo(expected + 750)
    expect(atk.compute(base).val).toBeCloseTo(expected)
    expect(atk.compute(damage).val).toBeCloseTo(plain.compute(damage).val)
  })

  it('multiplies attribute and Sharp bonuses and adds both sources of DEF Ignore', () => {
    const calc = calculator([
      ownBuff.combat.dmg_[attribute].add(0.3),
      ownBuff.combat.sharp_dmg_.add(0.5),
      ownBuff.combat.defIgn_.add(0.1),
      ownBuff.combat.sharp_defIgn_.add(0.2),
    ])
    // At level 60, 30% DEF Ignore reduces the enemy's 953 DEF to 667.1.
    const ratio = calc.compute(damage).val / calculator().compute(damage).val
    expect(ratio).toBeCloseTo((1.3 * 1.5 * (794 + 953)) / (794 + 667.1))
  })

  it('applies Basic Attack bonuses only with the selection, keeping Sharp scaling', () => {
    const calc = calculator([
      ...ownBuff.combat.dmg_.addWithDmgType('basic', 0.4),
      ownBuff.combat.sharp_dmg_.add(0.5),
    ])
    const selected = toTag({
      sheet: key,
      name: 'sharpDmgInst',
      dim: 'sharpDmg',
      damageType1: 'basic',
    })!
    const plain = calculator().compute(damage).val
    expect(calc.compute(damage).val).toBeCloseTo(plain * 1.5)
    expect(calc.compute(read(selected, undefined)).val).toBeCloseTo(
      plain * 1.5 * 1.4
    )
  })

  it('converts only initial CRIT DMG to CRIT Rate and never multiplies by CRIT DMG', () => {
    const plain = calculator()
    const initial = calculator([ownBuff.initial.crit_dmg_.add(0.2)])
    const combat = calculator([ownBuff.combat.crit_dmg_.add(0.2)])
    const fixed = calculator([
      ownBuff.initial.crit_dmg_.add(0.2),
      ownBuff.combat.crit_.add(-0.07),
    ])
    expect(
      initial.compute(own.initial.crit_).val -
        plain.compute(own.initial.crit_).val
    ).toBeCloseTo(0.07)
    expect(initial.compute(damage).val).toBeGreaterThan(
      plain.compute(damage).val
    )
    expect(combat.compute(damage).val).toBeCloseTo(plain.compute(damage).val)
    expect(fixed.compute(damage).val).toBeCloseTo(plain.compute(damage).val)
  })

  it('uses buffed Laceration DMG on both checks', () => {
    const baseline = calculator([], 'nonCrit')
    const calc = calculator([
      ownBuff.combat.crit_.add(1.5 - baseline.compute(own.final.crit_).val),
      ownBuff.combat.laceration_dmg_.add(0.5),
    ])
    // 200% Laceration and 150% CRIT Rate give a guaranteed ×3 and an average ×2.
    expect(calc.compute(damage).val / baseline.compute(damage).val).toBeCloseTo(
      6
    )
  })

  it.each([
    ['avg', 0, 1],
    ['avg', 0.5, 1.75],
    ['avg', 1, 2.5],
    ['avg', 1.5, 4.375],
    ['avg', 2, 6.25],
    ['avg', 2.2, 6.25],
    ['nonCrit', 1.5, 1],
    ['crit', 1.5, 2.5],
    ['doubleCrit', 1.5, 6.25],
  ] as const)(
    'uses %s at %s CRIT Rate for a ×%s Laceration multiplier',
    (mode, rate, expected) => {
      const baseline = calculator([], 'nonCrit')
      const delta = rate - baseline.compute(own.final.crit_).val
      const calc = calculator([ownBuff.combat.crit_.add(delta)], mode)
      expect(calc.compute(own.final.crit_).val).toBeCloseTo(rate)
      for (const tag of hits) {
        const hit = read(tag, undefined)
        expect(
          calc.compute(hit).val / baseline.compute(hit).val,
          tag.name ?? undefined
        ).toBeCloseTo(expected)
      }
    }
  )
})

describe('Sunbringer Emberburst', () => {
  const key: CharacterKey = 'Sunbringer'
  const cond = Sunbringer.conditionals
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

const anbyHit = 'BasicAttackTurboVolt_0:standardDmg'

describe('squad', () => {
  const lucia = Lucia.conditionals

  it("gives a teammate the owner's squad buff only while it is on", () => {
    const off = squad([{ key: 'Lucia' }, { key: 'Anby' }])
    const on = squad([
      { key: 'Lucia', conds: { [lucia.etherVeil.name]: 1 } },
      { key: 'Anby' },
    ])
    // Core Passive: +5% HP for the squad
    expect(on.final('Anby', 'hp')).toBeCloseTo(1.05 * off.final('Anby', 'hp'))
    expect(on.final('Lucia', 'hp')).toBeCloseTo(1.05 * off.final('Lucia', 'hp'))
    const zero = squad([
      { key: 'Lucia', conds: { [lucia.etherVeil.name]: 0 } },
      { key: 'Anby' },
    ])
    expect(zero.final('Anby', 'hp')).toEqual(off.final('Anby', 'hp'))
  })

  it('adds initial stats to one member only', () => {
    const base = squad([{ key: 'Lucia' }, { key: 'Anby' }])
    const more = squad([
      { key: 'Lucia' },
      { key: 'Anby', stats: [ownBuff.initial.hp.add(1000)] },
    ])
    expect(more.final('Anby', 'hp')).toBeCloseTo(
      base.final('Anby', 'hp') + 1000
    )
    expect(more.final('Lucia', 'hp')).toEqual(base.final('Lucia', 'hp'))
  })

  it("reads a teammate's hit DMG with the owner's Core Skill level", () => {
    const rhyme = { [lucia.dreamersNurseryRhyme.name]: 1 }
    const off = squad([{ key: 'Lucia' }, { key: 'Anby' }])
    const core6 = squad([{ key: 'Lucia', conds: rhyme }, { key: 'Anby' }])
    const core3 = squad([
      { key: 'Lucia', core: 3, conds: rhyme },
      { key: 'Anby' },
    ])
    expect(off.formula('Anby', anbyHit)).toBeGreaterThan(0)
    // Core Passive: +20% DMG at Core Skill level 6, +15% at level 3
    expect(core6.formula('Anby', anbyHit)).toBeCloseTo(
      1.2 * off.formula('Anby', anbyHit)
    )
    expect(core3.formula('Anby', anbyHit)).toBeCloseTo(
      1.15 * off.formula('Anby', anbyHit)
    )
  })

  it("sets each member's level, Mindscape and skill levels", () => {
    const rhyme = { [lucia.dreamersNurseryRhyme.name]: 1 }
    const base = squad([{ key: 'Lucia', conds: rhyme }, { key: 'Anby' }])
    // M1: +18% RES Ignore for the squad
    expect(base.final('Anby', 'direct_resIgn_')).toEqual(0)
    const m1 = squad([
      { key: 'Lucia', mindscape: 1, conds: rhyme },
      { key: 'Anby' },
    ])
    expect(m1.final('Anby', 'direct_resIgn_')).toBeCloseTo(0.18)

    const lowLevel = squad([
      { key: 'Lucia', conds: rhyme },
      { key: 'Anby', level: 50, promotion: 4 },
    ])
    expect(lowLevel.final('Anby', 'hp')).toBeLessThan(base.final('Anby', 'hp'))
    expect(lowLevel.final('Lucia', 'hp')).toEqual(base.final('Lucia', 'hp'))

    const lowBasic = squad([
      { key: 'Lucia', conds: rhyme },
      { key: 'Anby', skills: { basic: 1 } },
    ])
    expect(lowBasic.final('Anby', 'atk')).toEqual(base.final('Anby', 'atk'))
    expect(lowBasic.formula('Anby', anbyHit)).toBeLessThan(
      base.formula('Anby', anbyHit)
    )
  })
})

describe('Pyrois Additional Ability and Mindscapes', () => {
  const key = 'Pyrois'

  it('gains Glorious Legion CRIT DMG once with a Stun or Support teammate', () => {
    const critDmg = (...teammates: CharacterKey[]) =>
      squad([{ key }, ...teammates.map((key) => ({ key }))]).final(
        key,
        'crit_dmg_'
      )
    expect(critDmg('Billy')).toBeCloseTo(0.5)
    expect(critDmg('Anby')).toBeCloseTo(0.9)
    expect(critDmg('Nicole')).toBeCloseTo(0.9)
    expect(critDmg('Anby', 'Nicole')).toBeCloseTo(0.9)
  })

  it('gains 8% CRIT Rate from M1 onward', () => {
    // At Core F Pyrois has 5% base CRIT Rate plus 14.4% from her Core.
    const crit = (mindscape: number) =>
      squad([{ key, mindscape }]).final(key, 'crit_')
    expect(crit(0)).toBeCloseTo(0.194)
    expect(crit(1)).toBeCloseTo(0.274)
    expect(crit(6)).toBeCloseTo(0.274)
  })

  it('shows the Sun’s Halo Perfect Block shield at 8% of Max HP from M4', () => {
    const locked = squad([{ key, mindscape: 3, conds: { sunsHaloShield: 1 } }])
    expect(locked.formula(key, 'm4_shield')).toBe(0)
    for (const mindscape of [4, 6]) {
      const base = squad([{ key, mindscape }])
      const boosted = squad([
        { key, mindscape, stats: [ownBuff.combat.hp.add(1000)] },
      ])
      const amount = base.formula(key, 'm4_shield')
      expect(amount / base.final(key, 'hp')).toBeCloseTo(0.08)
      expect(boosted.formula(key, 'm4_shield') - amount).toBeCloseTo(80)
    }
  })

  it('deals 10% more Daze only while shielded at M4 or higher', () => {
    const hit = 'BasicAttackEmberglow_0:dazeBuildup'
    for (const mindscape of [3, 4, 5, 6]) {
      const off = squad([{ key, mindscape }])
      const on = squad([{ key, mindscape, conds: { sunsHaloShield: 1 } }])
      expect(off.final(key, 'dazeInc_')).toBe(0)
      expect(on.formula(key, hit) / off.formula(key, hit)).toBeCloseTo(
        mindscape === 3 ? 1 : 1.1
      )
    }
  })
})

describe('Pyrois Core states', () => {
  const key = 'Pyrois'
  const stunned = conditionalEntries('enemy', key, null)('isStunned', 1)
  const ult = 'UltimateTotalAnnihilation_0:standardDmg'
  const basic = 'BasicAttackEmberglow_0:standardDmg'

  it('Mirage adds 40% CRIT DMG only to Ultimates against Stunned enemies', () => {
    const mirage = { key, conds: { mirage: 1 } } as const
    const active = squad([mirage], [stunned])
    const inactive = squad([{ key }], [stunned])
    const boosted = squad(
      [{ key, stats: [ownBuff.combat.crit_dmg_.add(0.4)] }],
      [stunned]
    )
    for (const hit of [
      ult,
      'UltimateTriumphantReturn_0:standardDmg',
      'UltimateUnboundSwordstorm_0:standardDmg',
      'UltimateEternalImprisonment_0:standardDmg',
    ] as const)
      expect(active.formula(key, hit), hit).toBeCloseTo(
        boosted.formula(key, hit)
      )
    for (const hit of [
      basic,
      'ChainAttackCeremonialMarch_0:standardDmg',
    ] as const)
      expect(active.formula(key, hit), hit).toEqual(inactive.formula(key, hit))
    expect(squad([mirage]).formula(key, ult)).toEqual(
      squad([{ key }]).formula(key, ult)
    )
  })

  it.each([
    { core: 0, bonus: 0.2, isStunned: true },
    { core: 3, bonus: 0.302, isStunned: false },
    { core: 6, bonus: 0.4, isStunned: true },
  ])(
    'Sunflare grants Energy Generation Rate and DMG Bonus independently of Mirage at Core $core',
    ({ core, bonus, isStunned }) => {
      for (const mirage of [0, 1]) {
        const state = (sunflare: number) =>
          squad(
            [{ key, core, conds: { mirage, sunflare } }],
            isStunned ? [stunned] : []
          )
        const off = state(0)
        const on = state(1)
        expect(off.final(key, 'enerGenRate_')).toEqual(0)
        expect(on.final(key, 'enerGenRate_')).toBeCloseTo(0.15)
        // Not part of Energy Regen (#773)
        for (const state of [off, on])
          expect(state.final(key, 'enerRegen')).toEqual(
            off.initial(key, 'enerRegen')
          )
        expect(off.final(key, 'common_dmg_')).toEqual(0)
        expect(on.final(key, 'common_dmg_')).toBeCloseTo(bonus)
        for (const hit of [basic, ult] as const)
          expect(on.formula(key, hit), hit).toBeCloseTo(
            off.formula(key, hit) * (1 + bonus)
          )
      }
    }
  )

  it.each([
    [0, 11.25],
    [3, 16.86],
    [6, 22.5],
  ])(
    'at Core %i Totalize adds %f × ATK only to Eternal Imprisonment DMG against a Stunned enemy',
    (core, bonus) => {
      const eternalImprisonment = 'UltimateEternalImprisonment_0:standardDmg'
      const pyrois = { key, core, skills: { chain: 1 } } as const
      const normal = squad([pyrois])
      // Cancel the squad's ordinary 50% Stun DMG increase to isolate Totalize.
      const active = squad(
        [pyrois],
        [stunned, enemyDebuff.common.stun_.add(-0.5)]
      )
      // Eternal Imprisonment at skill level 1 deals 997% ATK before Totalize.
      const base = normal.formula(key, eternalImprisonment)
      expect(active.formula(key, eternalImprisonment)).toBeCloseTo(
        base * ((9.97 + bonus) / 9.97)
      )

      for (const hit of [
        'UltimateUnboundSwordstorm_0:standardDmg',
        'BasicAttackCelestialLight_3:standardDmg',
        'UltimateEternalImprisonment_0:dazeBuildup',
        'UltimateEternalImprisonment_0:anomBuildup',
      ] as const)
        expect(active.formula(key, hit), hit).toEqual(normal.formula(key, hit))
    }
  )
})

describe('Pyrois Unbound Swordstorm and Radiant Edge', () => {
  const key = 'Pyrois'
  const basic = 'BasicAttackCelestialLight_3:standardDmg'
  const ult = 'UltimateUnboundSwordstorm_0:standardDmg'
  const { stacksFromContamination, stacksFromSwordstorm } = pyrois.m6
  const full = { radiantEdgeStacks: stacksFromSwordstorm, contamination: 1 }
  const windswept = conditionalEntries('anomaly', key, null)('windswept', 1)
  const radiantEdge = pyroisStats.mindscapeParams[5][6]
  // Core F (900% ATK) and M6 (1,000% ATK) apply once each.
  const combinedSwordstormBonus = 19

  it('stacks Mirage, Sunflare, Glorious Legion and Mindscapes once on each eligible hit', () => {
    const pyrois = { key, mindscape: 6 } as const
    const teammates = [{ key: 'Anby' }, { key: 'Nicole' }] as const
    const stunned = conditionalEntries('enemy', key, null)('isStunned', 1)
    const base = squad([pyrois, ...teammates])
    const active = (radiantEdgeStacks: number) =>
      squad(
        [
          {
            ...pyrois,
            conds: {
              mirage: 1,
              sunflare: 1,
              sunsHaloShield: 1,
              contamination: 1,
              radiantEdgeStacks,
            },
          },
          ...teammates,
        ],
        [stunned, windswept]
      )
    const noEdge = active(0)
    const fullEdge = active(3)
    expect(fullEdge.final(key, 'enerGenRate_')).toBeCloseTo(0.15)
    expect(fullEdge.final(key, 'enerRegen')).toBeCloseTo(
      base.initial(key, 'enerRegen')
    )

    // Level 60 vs 953 DEF, Sunflare and Stun. M1 gives 27.4% total CRIT
    // Rate, Glorious Legion gives 90% total CRIT DMG and Mirage adds 40%.
    const damage = base.final(key, 'atk') * (794 / (794 + 953)) * 1.4 * 1.5
    const ultimate = damage * (1 + 0.274 * 1.3)
    // Level 15 Chain and Ultimate DMG Multipliers include M3 and M5.
    expect(noEdge.formula(key, ult)).toBeCloseTo(
      ultimate * (22.123 + combinedSwordstormBonus)
    )
    expect(fullEdge.formula(key, ult)).toBeCloseTo(
      ultimate * (22.123 + combinedSwordstormBonus + 5.1)
    )
    expect(
      fullEdge.formula(key, 'UltimateEternalImprisonment_0:standardDmg')
    ).toBeCloseTo(ultimate * (22.668 + 22.5))
    expect(
      fullEdge.formula(key, 'ChainAttackCeremonialMarch_0:standardDmg')
    ).toBeCloseTo(damage * (1 + 0.274 * 0.9) * 24.065)

    for (const skill of [
      'UltimateUnboundSwordstorm',
      'UltimateEternalImprisonment',
    ] as const) {
      const daze = `${skill}_0:dazeBuildup` as const
      const anomaly = `${skill}_0:anomBuildup` as const
      expect(fullEdge.formula(key, daze), daze).toBeCloseTo(
        base.formula(key, daze) * 1.1
      )
      expect(fullEdge.formula(key, anomaly), anomaly).toEqual(
        base.formula(key, anomaly)
      )
    }
  })

  // Compare final hit DMG with the same amount of ATK added as flat DMG.
  function withExtraDamage(multiplier: number, mindscape = 6, core = 6) {
    const atk = squad([{ key, mindscape, core }]).final(key, 'atk')
    return squad([
      {
        key,
        mindscape,
        core,
        stats: [ownBuff.combat.flat_dmg.add(atk * multiplier)],
      },
    ])
  }

  it('scales the Contaminated heavy hit with the selected Core from M0', () => {
    for (const [core, multiplier] of [
      4.5, 5.25, 6, 6.75, 7.5, 8.25, 9,
    ].entries()) {
      const active = squad([{ key, core, conds: { contamination: 1 } }])
      expect(active.formula(key, ult)).toBeCloseTo(
        withExtraDamage(multiplier, 0, core).formula(key, ult)
      )
    }
  })

  it('spends one Radiant Edge on Celestial Light hit 4 or Unbound Swordstorm, even at full stacks', () => {
    const expected = withExtraDamage(radiantEdge)
    for (const radiantEdgeStacks of [
      stacksFromContamination,
      stacksFromSwordstorm,
    ]) {
      const active = squad([
        { key, mindscape: 6, conds: { radiantEdgeStacks } },
      ])
      for (const hit of [basic, ult] as const)
        expect(active.formula(key, hit), hit).toBeCloseTo(
          expected.formula(key, hit)
        )
    }
  })

  it('adds the Contamination bonus to Unbound Swordstorm independently of Radiant Edge', () => {
    for (const radiantEdgeStacks of [0, stacksFromContamination]) {
      const active = squad([
        { key, mindscape: 6, conds: { radiantEdgeStacks, contamination: 1 } },
      ])
      const expected = withExtraDamage(
        combinedSwordstormBonus + (radiantEdgeStacks ? radiantEdge : 0)
      )
      expect(active.formula(key, ult)).toBeCloseTo(expected.formula(key, ult))
      const noContamination = squad([
        { key, mindscape: 6, conds: { radiantEdgeStacks } },
      ])
      expect(active.formula(key, basic)).toEqual(
        noContamination.formula(key, basic)
      )
    }
  })

  it('ignores Windswept for the heavy hit below M6', () => {
    for (let mindscape = 0; mindscape < 6; mindscape++) {
      for (const contamination of [0, 1]) {
        const active = squad(
          [{ key, mindscape, conds: { contamination } }],
          [windswept]
        )
        expect(active.formula(key, ult)).toBeCloseTo(
          withExtraDamage(contamination ? 9 : 0, mindscape).formula(key, ult)
        )
      }
    }
  })

  it('forces Contamination at M6 without counting either bonus twice', () => {
    for (const radiantEdgeStacks of [0, stacksFromContamination]) {
      const expected = withExtraDamage(
        combinedSwordstormBonus + (radiantEdgeStacks ? radiantEdge : 0)
      )
      for (const contamination of [0, 1]) {
        const active = squad(
          [{ key, mindscape: 6, conds: { contamination, radiantEdgeStacks } }],
          [windswept]
        )
        expect(active.formula(key, ult)).toBeCloseTo(expected.formula(key, ult))
      }
    }
  })

  // Both bonuses raise direct Wind DMG only (#295), so Pyrois's Ether
  // Ultimate gets neither and Roxy's Wind hit gets each once.
  it('shares Windswept between Pyrois and Roxy and applies each bonus once', () => {
    const members = [{ key, mindscape: 6 }, { key: 'Roxy' }] as const
    const roxy = conditionalEntries('anomaly', 'Roxy', null)('windswept', 1)
    const roxyHit = 'standardDmgInst'
    const direct = 0.1 + roxyMap.ability.direct_dmg_
    const contaminated = squad(members, [
      conditionalEntries(key, key, null)('contamination', 1),
    ])
    for (const entries of [[roxy], [windswept], [windswept, roxy]]) {
      const active = squad(members, entries)
      expect(active.formula(key, ult)).toBeCloseTo(
        contaminated.formula(key, ult)
      )
      expect(active.formula('Roxy', roxyHit)).toBeCloseTo(
        contaminated.formula('Roxy', roxyHit) * (1 + direct)
      )
    }
  })

  it('allows only the Core bonus at M5 and requires active effects at M6', () => {
    const base = squad([{ key, mindscape: 5 }])
    const locked = squad([{ key, mindscape: 5, conds: full }])
    const inactive = squad([{ key, mindscape: 6 }])
    expect(locked.formula(key, basic)).toEqual(base.formula(key, basic))
    expect(locked.formula(key, ult)).toBeCloseTo(
      withExtraDamage(9, 5).formula(key, ult)
    )
    for (const hit of [basic, ult] as const)
      expect(inactive.formula(key, hit)).toEqual(base.formula(key, hit))
  })

  it('leaves other hits, Daze and Anomaly Buildup unchanged', () => {
    const base = squad([{ key, mindscape: 6 }])
    const active = squad([{ key, mindscape: 6, conds: full }])
    for (const hit of [
      'BasicAttackCelestialLight_2:standardDmg',
      'UltimateTotalAnnihilation_0:standardDmg',
      'BasicAttackCelestialLight_3:dazeBuildup',
      'UltimateUnboundSwordstorm_0:dazeBuildup',
      'UltimateUnboundSwordstorm_0:anomBuildup',
    ] as const)
      expect(active.formula(key, hit), hit).toEqual(base.formula(key, hit))
  })
})

describe('Robin', () => {
  // Every ability of her kit with its number of hits (#6, Mapped stats)
  const abilities = {
    BasicAttackGentleNotes: 3,
    DashAttackMusicalFeatherstep: 1,
    DodgeCounterTwinklingRhythm: 1,
    SpecialAttackAllVoicesSingWithMe: 1,
    SpecialAttackSongsInHarmony: 1,
    EXSpecialAttackSeismicChorus: 1,
    ChainAttackBoomingBeat: 1,
    UltimateStellarConcerto: 1,
    EntrySkillMomentOfStarglow: 1,
    QuickAssistLastMinuteEntrance: 1,
    DefensiveAssistSoundwaveReverb: 3,
    AssistFollowUpShiningAid: 1,
    CounterAssistNeverendingHarmony: 1,
    AssistFollowUpPerfectRhythm: 1,
  }
  const dazeOnly = ['DefensiveAssistSoundwaveReverb']
  const aftershocks = [
    'SpecialAttackSongsInHarmony',
    'EXSpecialAttackSeismicChorus',
    'AssistFollowUpPerfectRhythm',
  ]
  const hits = Object.entries(abilities).flatMap(([ability, count]) =>
    Array.from({ length: count }, (_, i) => ({
      ability,
      hit: `${ability}_${i}`,
    }))
  )
  const dmgHits = hits.filter(({ ability }) => !dazeOnly.includes(ability))
  type RobinFormula = keyof (typeof formulas)['Robin'] & string
  const formulaName = (hit: string, q = 'standardDmg') =>
    `${hit}:${q}` as RobinFormula
  const robinHit = formulaName('BasicAttackGentleNotes_0')
  const seismicChorus = formulaName('EXSpecialAttackSeismicChorus_0')
  const sunbringerHit = 'BasicAttackThornbreak_0:sharpDmg'

  const cond = Robin.conditionals
  const guardianAria = { [cond.guardianAria.name]: 1 }
  const accentBeat = { [cond.accentBeat.name]: 1 }

  /**
   * Names of the buffs on Robin's teammate card on `receiver`'s optimize page:
   * Robin gives, `receiver` receives
   */
  const listedBuffs = (
    { calc }: ReturnType<typeof squad>,
    receiver: CharacterKey,
    mindscape = 0
  ) =>
    listTeammateTeamBuffReads(
      calc.withTag({ src: 'Robin', dst: receiver }),
      'Robin',
      mindscape
    ).map(({ tag }) => tag.name)

  it('has DMG, Daze and Anomaly Buildup for every hit', () => {
    const robin = squad([{ key: 'Robin' }])
    for (const { ability, hit } of hits) {
      for (const q of ['standardDmg', 'dazeBuildup', 'anomBuildup'])
        expect(Object.keys(formulas.Robin)).toContain(formulaName(hit, q))
      expect(
        robin.formula('Robin', formulaName(hit, 'dazeBuildup')),
        hit
      ).toBeGreaterThan(0)
      if (dazeOnly.includes(ability))
        expect(robin.formula('Robin', formulaName(hit)), hit).toEqual(0)
      else
        expect(robin.formula('Robin', formulaName(hit)), hit).toBeGreaterThan(0)
    }
  })

  it('deals Ether DMG that scales on ATK with every hit', () => {
    const base = squad([{ key: 'Robin' }])
    const ether = squad([
      { key: 'Robin', stats: [ownBuff.combat.dmg_.ether.add(0.5)] },
    ])
    const physical = squad([
      { key: 'Robin', stats: [ownBuff.combat.dmg_.physical.add(0.5)] },
    ])
    const atk = squad([{ key: 'Robin', stats: [ownBuff.combat.atk.add(500)] }])
    const atkRatio = atk.final('Robin', 'atk') / base.final('Robin', 'atk')
    expect(atkRatio).toBeGreaterThan(1)
    for (const { ability, hit } of dmgHits) {
      const b = base.formula('Robin', formulaName(hit))
      expect(ether.formula('Robin', formulaName(hit)), hit).toBeCloseTo(1.5 * b)
      expect(physical.formula('Robin', formulaName(hit)), hit).toEqual(b)
      // Seismic Chorus also has an HP part (see "Seismic Chorus HP bonus")
      if (ability === 'EXSpecialAttackSeismicChorus') continue
      expect(atk.formula('Robin', formulaName(hit)), hit).toBeCloseTo(
        atkRatio * b
      )
    }
  })

  it('an Aftershock-only DMG bonus raises her Aftershocks and no other hit', () => {
    const base = squad([{ key: 'Robin' }])
    const bonus = squad([
      {
        key: 'Robin',
        stats: [...ownBuff.combat.dmg_.addWithDmgType('aftershock', 0.5)],
      },
    ])
    for (const { ability, hit } of dmgHits) {
      const b = base.formula('Robin', formulaName(hit))
      if (aftershocks.includes(ability))
        expect(bonus.formula('Robin', formulaName(hit)), hit).toBeCloseTo(
          1.5 * b
        )
      else expect(bonus.formula('Robin', formulaName(hit)), hit).toEqual(b)
    }
  })

  it('takes her core stat bonuses from her Core Skill level', () => {
    const core0 = squad([{ key: 'Robin', core: 0 }])
    const core6 = squad([{ key: 'Robin', core: 6 }])
    // Core Skill F: +18% HP and +75 ATK
    expect(core6.final('Robin', 'hp')).toBeCloseTo(
      1.18 * core0.final('Robin', 'hp')
    )
    expect(core6.final('Robin', 'atk')).toBeCloseTo(
      core0.final('Robin', 'atk') + 75
    )
  })

  it('raises her skill levels at Mindscapes 3 and 5', () => {
    const special = formulaName('SpecialAttackAllVoicesSingWithMe_0')
    const basic = formulaName('BasicAttackGentleNotes_0')
    const m0 = squad([{ key: 'Robin' }])
    const m3 = squad([{ key: 'Robin', mindscape: 3 }])
    const m5 = squad([{ key: 'Robin', mindscape: 5 }])
    const lv13 = squad([{ key: 'Robin', skills: { special: 13, basic: 13 } }])
    const lv15 = squad([{ key: 'Robin', skills: { special: 15, basic: 15 } }])
    expect(m0.formula('Robin', special)).toBeLessThan(
      m3.formula('Robin', special)
    )
    expect(m3.formula('Robin', special)).toBeCloseTo(
      lv13.formula('Robin', special)
    )
    expect(m3.formula('Robin', basic)).toBeCloseTo(lv13.formula('Robin', basic))
    // M5 also has the +10% DMG of M4
    expect(m5.formula('Robin', special)).toBeCloseTo(
      1.1 * lv15.formula('Robin', special)
    )
  })

  describe('Harmonic Shield', () => {
    // Share of Robin's initial Max HP, from the skill and Core Skill text
    const shields = {
      allVoices_shield: 0.02,
      songsInHarmony_shield: 0.04,
      seismicChorus_shield: 0.08,
      starglow_shield: 0.04,
      core_maxShield: 0.12,
    } as const
    const shieldNames = Object.keys(shields) as (keyof typeof shields)[]

    it('grants 2% / 4% / 8% / 4% of her initial Max HP, up to 12%', () => {
      const robin = squad([{ key: 'Robin' }])
      for (const name of shieldNames)
        expect(robin.formula('Robin', name), name).toBeCloseTo(
          shields[name] * robin.initial('Robin', 'hp')
        )
    })

    it('rises with her initial HP', () => {
      const base = squad([{ key: 'Robin' }])
      const more = squad([
        { key: 'Robin', stats: [ownBuff.initial.hp.add(1000)] },
      ])
      expect(more.initial('Robin', 'hp')).toBeCloseTo(
        base.initial('Robin', 'hp') + 1000
      )
      for (const name of shieldNames)
        expect(
          more.formula('Robin', name) - base.formula('Robin', name),
          name
        ).toBeCloseTo(shields[name] * 1000)
    })

    it('ignores HP that is not initial HP', () => {
      const base = squad([{ key: 'Robin' }])
      const combatHp = squad([
        { key: 'Robin', stats: [ownBuff.combat.hp_.add(0.5)] },
      ])
      expect(combatHp.final('Robin', 'hp')).toBeGreaterThan(
        base.final('Robin', 'hp')
      )
      for (const name of shieldNames)
        expect(combatHp.formula('Robin', name), name).toEqual(
          base.formula('Robin', name)
        )
    })

    // The game multiplies each shield she grants by her Shield bonus, then
    // caps the total at 12% of her initial Max HP with no bonus applied.
    it('raises each shield with her Shield bonus, but not the maximum', () => {
      const base = squad([{ key: 'Robin' }])
      const bonus = squad([
        { key: 'Robin', stats: [ownBuff.combat.shield_.add(0.15)] },
      ])
      for (const name of shieldNames) {
        const expected =
          name === 'core_maxShield'
            ? base.formula('Robin', name)
            : 1.15 * base.formula('Robin', name)
        expect(bonus.formula('Robin', name), name).toBeCloseTo(expected)
      }
    })
  })

  describe('Seismic Chorus HP bonus', () => {
    const moreHp = ownBuff.combat.hp_.add(0.5)
    /** DMG multipliers of a hit: the DMG that 1 flat DMG adds to it */
    const multipliers = (robin: SquadMember, hit: RobinFormula) =>
      squad([
        {
          ...robin,
          stats: [...(robin.stats ?? []), ownBuff.combat.flat_dmg.add(1)],
        },
      ]).formula('Robin', hit) - squad([robin]).formula('Robin', hit)

    it.each([1, 12, 16])(
      'adds (44% + 8% × Special Attack Lv %i) of her Max HP to its DMG',
      (special) => {
        const robin: SquadMember = { key: 'Robin', skills: { special } }
        const base = squad([robin])
        const hp = squad([{ ...robin, stats: [moreHp] }])
        expect(hp.final('Robin', 'atk')).toEqual(base.final('Robin', 'atk'))
        const addedHp = hp.final('Robin', 'hp') - base.final('Robin', 'hp')
        expect(addedHp).toBeGreaterThan(0)
        expect(
          hp.formula('Robin', seismicChorus) -
            base.formula('Robin', seismicChorus)
        ).toBeCloseTo(
          addedHp * (0.44 + 0.08 * special) * multipliers(robin, seismicChorus)
        )
      }
    )

    it('is doubled at M6', () => {
      /** Share of her Max HP added to the hit, before its DMG multipliers */
      const hpShare = (mindscape: number) => {
        const robin: SquadMember = { key: 'Robin', mindscape }
        const base = squad([robin])
        const hp = squad([{ ...robin, stats: [moreHp] }])
        return (
          (hp.formula('Robin', seismicChorus) -
            base.formula('Robin', seismicChorus)) /
          (hp.final('Robin', 'hp') - base.final('Robin', 'hp')) /
          multipliers(robin, seismicChorus)
        )
      }
      // M5: Special Attack Lv 11 + 4, so 44% + 8% × 15 = 164%
      expect(hpShare(5)).toBeCloseTo(1.64)
      expect(hpShare(6)).toBeCloseTo(3.28)
    })

    it('keeps the ATK part of its DMG scaling on ATK', () => {
      const robin: SquadMember = { key: 'Robin' }
      const base = squad([robin])
      const atk = squad([{ ...robin, stats: [ownBuff.combat.atk.add(500)] }])
      const atkRatio = atk.final('Robin', 'atk') / base.final('Robin', 'atk')
      const hpPart =
        base.final('Robin', 'hp') *
        (0.44 + 0.08 * 11) *
        multipliers(robin, seismicChorus)
      expect(atk.formula('Robin', seismicChorus) - hpPart).toBeCloseTo(
        atkRatio * (base.formula('Robin', seismicChorus) - hpPart)
      )
    })

    it('is not added to her other hits', () => {
      const base = squad([{ key: 'Robin' }])
      const hp = squad([{ key: 'Robin', stats: [moreHp] }])
      for (const { hit } of dmgHits) {
        if (formulaName(hit) === seismicChorus) continue
        expect(hp.formula('Robin', formulaName(hit)), hit).toEqual(
          base.formula('Robin', formulaName(hit))
        )
      }
    })
  })

  describe('Rousing Aria', () => {
    const on = { [cond.rousingAria.name]: 1 }

    it('raises the DMG of the whole squad by her Core Skill level', () => {
      const off = squad([{ key: 'Robin' }, { key: 'Anby' }])
      const core6 = squad([{ key: 'Robin', conds: on }, { key: 'Anby' }])
      // Core Skill F: +20% DMG
      expect(core6.formula('Anby', anbyHit)).toBeCloseTo(
        1.2 * off.formula('Anby', anbyHit)
      )
      expect(core6.formula('Robin', robinHit)).toBeCloseTo(
        1.2 * off.formula('Robin', robinHit)
      )
      // Lowest Core Skill level: +10% DMG
      const off0 = squad([{ key: 'Robin', core: 0 }, { key: 'Anby' }])
      const core0 = squad([
        { key: 'Robin', core: 0, conds: on },
        { key: 'Anby' },
      ])
      expect(core0.formula('Anby', anbyHit)).toBeCloseTo(
        1.1 * off0.formula('Anby', anbyHit)
      )
      expect(core0.formula('Robin', robinHit)).toBeCloseTo(
        1.1 * off0.formula('Robin', robinHit)
      )
    })

    it('gives no DMG while off, and is off by default', () => {
      const unset = squad([{ key: 'Robin' }, { key: 'Anby' }])
      const off = squad([
        { key: 'Robin', conds: { [cond.rousingAria.name]: 0 } },
        { key: 'Anby' },
      ])
      for (const key of ['Robin', 'Anby'] as const) {
        expect(unset.final(key, 'common_dmg_')).toEqual(0)
        expect(off.final(key, 'common_dmg_')).toEqual(0)
      }
      expect(off.formula('Anby', anbyHit)).toEqual(
        unset.formula('Anby', anbyHit)
      )
      expect(off.formula('Robin', robinHit)).toEqual(
        unset.formula('Robin', robinHit)
      )
    })
  })

  describe('Additional Ability', () => {
    // Anby is Stun, Sunbringer is Armorer, Lucia is Support
    const atk = (members: Parameters<typeof squad>[0], key: CharacterKey) =>
      squad(members).final(key, 'atk')
    const alone = (key: CharacterKey) => atk([{ key }], key)

    it('gives a Stun teammate ATK by her level, up to 800', () => {
      expect(atk([{ key: 'Robin' }, { key: 'Anby' }], 'Anby')).toBeCloseTo(
        alone('Anby') + 800
      )
      // Lv40: 80 + 12 × 40 = 560
      expect(
        atk(
          [{ key: 'Robin', level: 40, promotion: 3 }, { key: 'Anby' }],
          'Anby'
        )
      ).toBeCloseTo(alone('Anby') + 560)
    })

    it('gives no ATK to Robin or to a teammate who is not Stun', () => {
      const members = [
        { key: 'Robin' },
        { key: 'Anby' },
        { key: 'Lucia' },
      ] as const
      expect(atk(members, 'Anby')).toBeCloseTo(alone('Anby') + 800)
      expect(atk(members, 'Robin')).toEqual(alone('Robin'))
      expect(atk(members, 'Lucia')).toEqual(alone('Lucia'))
    })

    it('needs an Armorer or Stun teammate and a Stun agent to buff', () => {
      const armorer = [{ key: 'Robin' }, { key: 'Sunbringer' }] as const
      expect(atk(armorer, 'Sunbringer')).toEqual(alone('Sunbringer'))
      expect(atk(armorer, 'Robin')).toEqual(alone('Robin'))
      const support = [{ key: 'Robin' }, { key: 'Lucia' }] as const
      expect(atk(support, 'Lucia')).toEqual(alone('Lucia'))
      expect(atk(support, 'Robin')).toEqual(alone('Robin'))
    })

    it('gives Robin no ATK while she is alone in the squad', () => {
      // Reads the buff itself: her ATK next to `alone` would be compared with itself
      const abilityAtk = (
        members: Parameters<typeof squad>[0],
        key: CharacterKey
      ) =>
        squad(members)
          .calc.withTag({ src: key, dst: key })
          .compute(read(Robin.buffs.ability_atk.tag, undefined)).val
      expect(abilityAtk([{ key: 'Robin' }], 'Robin')).toEqual(0)
      // The same read sees the buff once a Stun teammate joins
      expect(abilityAtk([{ key: 'Robin' }, { key: 'Anby' }], 'Anby')).toEqual(
        800
      )
    })
  })

  it("lists Rousing Aria and the Additional Ability in a teammate's buff list", () => {
    const names = listedBuffs(
      squad([{ key: 'Robin' }, { key: 'Anby' }]),
      'Anby'
    )
    expect(names).toEqual(
      expect.arrayContaining(['core_common_dmg_', 'ability_atk'])
    )
  })

  describe('Guardian Aria', () => {
    const bothOn = { ...guardianAria, ...accentBeat }
    const baseInitialHp = squad([{ key: 'Robin' }]).initial('Robin', 'hp')

    /** Robin with exactly `hp` initial Max HP, next to a Sunbringer */
    function withHp(hp: number, conds: Record<string, number> = {}) {
      return squad([
        {
          key: 'Robin',
          stats: [ownBuff.initial.hp.add(hp - baseInitialHp)],
          conds,
        },
        { key: 'Sunbringer' },
      ])
    }
    /** Flat DEF that Guardian Aria gives `member` */
    function guardianAriaDef(
      hp: number,
      conds: Record<string, number>,
      member: CharacterKey = 'Robin'
    ) {
      return (
        withHp(hp, conds).final(member, 'def') - withHp(hp).final(member, 'def')
      )
    }

    // Special Attack level 11: 44 + 3 × 11 = 77 DEF per 1,000 HP, 440 + 30 × 11 = 770 at most
    it.each([
      [15000, 0],
      [16000, 0],
      [21000, 385],
      [26000, 770],
      [30000, 770],
    ])('gives DEF by initial Max HP (%i HP: %d DEF)', (hp, def) => {
      expect(guardianAriaDef(hp, guardianAria)).toBeCloseTo(def)
    })

    // Accent Beat: +25% DEF and +25% maximum
    it.each([
      [16000, 0],
      [21000, 481.25],
      [26000, 962.5],
      [30000, 962.5],
    ])(
      'gives 1.25 times the DEF with Accent Beat (%i HP: %d DEF)',
      (hp, def) => {
        expect(guardianAriaDef(hp, bothOn)).toBeCloseTo(def)
      }
    )

    it('gives no DEF with Accent Beat alone or with both toggles off', () => {
      expect(guardianAriaDef(30000, accentBeat)).toEqual(0)
      const off = { [cond.guardianAria.name]: 0, [cond.accentBeat.name]: 0 }
      expect(guardianAriaDef(30000, off)).toEqual(0)
      // Both toggles are off by default
      expect(withHp(30000).final('Robin', 'def')).toEqual(
        withHp(30000, off).final('Robin', 'def')
      )
    })

    it('gives the DEF to Robin and her teammate', () => {
      expect(guardianAriaDef(21000, guardianAria, 'Sunbringer')).toBeCloseTo(
        385
      )
      expect(guardianAriaDef(21000, bothOn, 'Sunbringer')).toBeCloseTo(481.25)
    })

    it("raises an Armorer teammate's Sharp DMG", () => {
      const off = withHp(26000).formula('Sunbringer', sunbringerHit)
      expect(off).toBeGreaterThan(0)
      expect(
        withHp(26000, guardianAria).formula('Sunbringer', sunbringerHit)
      ).toBeGreaterThan(off)
    })

    it("is listed under Robin's name in a teammate's buff list", () => {
      expect(listedBuffs(withHp(21000, guardianAria), 'Sunbringer')).toContain(
        'guardianAria_def'
      )
    })
  })

  describe('Mindscapes', () => {
    const members = ['Robin', 'Sunbringer'] as const

    /** Robin at a Mindscape level, next to a Sunbringer */
    function at(mindscape: number, conds: Record<string, number> = {}) {
      return squad([{ key: 'Robin', mindscape, conds }, { key: 'Sunbringer' }])
    }

    it("lists her squad buffs in a teammate's buff list from their Mindscape on", () => {
      /** Robin's Mindscape buffs on her teammate card, on Sunbringer's page */
      const listed = (mindscape: number) =>
        listedBuffs(at(mindscape), 'Sunbringer', mindscape)
          .filter((name) => name?.match(/^m\d_/))
          .sort()
      expect(listed(0)).toEqual([])
      expect(listed(1)).toEqual(['m1_defIgn_'])
      expect(listed(2)).toEqual(['m1_defIgn_', 'm2_resIgn_'])
      // M4 and the Seismic Chorus CRIT are Robin's own, so they are never listed
      expect(listed(6)).toEqual(['m1_defIgn_', 'm2_resIgn_', 'm6_sharp_dmg_'])
    })

    describe('M1', () => {
      it('makes the squad ignore 20% DEF with Accent Beat, with or without Guardian Aria', () => {
        for (const key of members) {
          expect(
            at(1, accentBeat).final(key, 'direct_defIgn_'),
            key
          ).toBeCloseTo(0.2)
          expect(
            at(1, { ...accentBeat, ...guardianAria }).final(
              key,
              'direct_defIgn_'
            ),
            key
          ).toBeCloseTo(0.2)
        }
      })

      it('ignores no DEF below M1 or with Accent Beat off', () => {
        for (const key of members) {
          expect(at(0, accentBeat).final(key, 'direct_defIgn_'), key).toEqual(0)
          expect(at(1).final(key, 'direct_defIgn_'), key).toEqual(0)
          expect(at(1, guardianAria).final(key, 'direct_defIgn_'), key).toEqual(
            0
          )
          expect(
            at(1, { [cond.accentBeat.name]: 0 }).final(key, 'direct_defIgn_'),
            key
          ).toEqual(0)
        }
      })
    })

    describe('M2', () => {
      it('makes the squad ignore 15% All-Attribute RES after an Aftershock', () => {
        const aftershock = at(2, { [cond.aftershock.name]: 1 })
        for (const key of members)
          expect(aftershock.final(key, 'direct_resIgn_'), key).toBeCloseTo(0.15)
      })

      it('ignores no RES below M2 or with the toggle off, its default', () => {
        const m1 = at(1, { [cond.aftershock.name]: 1 })
        const unset = at(2)
        const off = at(2, { [cond.aftershock.name]: 0 })
        for (const key of members) {
          expect(m1.final(key, 'direct_resIgn_'), key).toEqual(0)
          expect(unset.final(key, 'direct_resIgn_'), key).toEqual(0)
          expect(off.final(key, 'direct_resIgn_'), key).toEqual(0)
        }
      })
    })

    describe('M4', () => {
      it("raises Robin's own DMG by 10%, and no teammate's", () => {
        const m3 = at(3)
        const m4 = at(4)
        expect(m4.final('Robin', 'common_dmg_')).toBeCloseTo(0.1)
        expect(m4.final('Sunbringer', 'common_dmg_')).toEqual(0)
        // M3 and M4 have the same skill levels
        expect(m4.formula('Robin', robinHit)).toBeCloseTo(
          1.1 * m3.formula('Robin', robinHit)
        )
        expect(m4.formula('Sunbringer', sunbringerHit)).toEqual(
          m3.formula('Sunbringer', sunbringerHit)
        )
      })

      it('gives no DMG below M4', () => {
        expect(at(3).final('Robin', 'common_dmg_')).toEqual(0)
      })
    })

    describe('M6', () => {
      /** Sharp DMG that Guardian Aria gives `key` at a Mindscape level */
      const sharpDmg = (mindscape: number, key: CharacterKey) =>
        at(mindscape, guardianAria).final(key, 'sharp_dmg_') -
        at(mindscape).final(key, 'sharp_dmg_')

      it('raises the Sharp DMG of the squad by 15% with Guardian Aria', () => {
        for (const key of members)
          expect(sharpDmg(6, key), key).toBeCloseTo(0.15)
      })

      it('gives no Sharp DMG below M6 or with Guardian Aria off', () => {
        for (const key of members) {
          expect(sharpDmg(5, key), key).toEqual(0)
          expect(at(6).final(key, 'sharp_dmg_'), key).toEqual(
            at(5).final(key, 'sharp_dmg_')
          )
          expect(
            at(6, { [cond.guardianAria.name]: 0 }).final(key, 'sharp_dmg_'),
            key
          ).toEqual(at(5).final(key, 'sharp_dmg_'))
        }
      })

      describe('Seismic Chorus CRIT', () => {
        const otherHits = [
          'BasicAttackGentleNotes_0:standardDmg',
          'SpecialAttackSongsInHarmony_0:standardDmg',
          'AssistFollowUpPerfectRhythm_0:standardDmg',
          'UltimateStellarConcerto_0:standardDmg',
        ] as const
        /** Robin's hits, and their CRIT values: the same hits at 100% CRIT Rate */
        const dmgAndCrit = (mindscape: number) => ({
          dmg: squad([{ key: 'Robin', mindscape }]),
          crit: squad([
            { key: 'Robin', mindscape, stats: [ownBuff.combat.crit_.add(1)] },
          ]),
        })

        it('makes Seismic Chorus deal its CRIT value at M6', () => {
          const { dmg, crit } = dmgAndCrit(6)
          expect(dmg.formula('Robin', seismicChorus)).toBeCloseTo(
            crit.formula('Robin', seismicChorus)
          )
        })

        it('does not force her other hits to CRIT', () => {
          const { dmg, crit } = dmgAndCrit(6)
          for (const hit of otherHits)
            expect(dmg.formula('Robin', hit), hit).toBeLessThan(
              0.9 * crit.formula('Robin', hit)
            )
        })

        it('does not force Seismic Chorus to CRIT below M6', () => {
          const { dmg, crit } = dmgAndCrit(5)
          expect(dmg.formula('Robin', seismicChorus)).toBeLessThan(
            0.9 * crit.formula('Robin', seismicChorus)
          )
        })
      })
    })
  })
})

describe('Kafka', () => {
  // Every ability of her kit with its number of hits (#5, Mapped stats)
  const abilities = {
    BasicAttackTorture: 4,
    BasicAttackDiscordantEcho: 1,
    DashAttackPlunder: 1,
    DodgeCounterEphemeral: 1,
    SpecialAttackNocturneHunt: 1,
    SpecialAttackNocturneHuntDelirium: 1,
    EXSpecialAttackNocturneHuntRecitative: 2,
    EXSpecialAttackNocturneHuntAria: 2,
    ChainAttackMoonlightConcerto: 1,
    UltimateRequiemForYesterday: 1,
    QuickAssistCaress: 1,
    DefensiveAssistDominance: 3,
    AssistFollowUpMonologue: 1,
  }
  const dazeOnly = ['DefensiveAssistDominance']
  const hits = Object.entries(abilities).flatMap(([ability, count]) =>
    Array.from({ length: count }, (_, i) => ({
      ability,
      hit: `${ability}_${i}`,
    }))
  )
  const dmgHits = hits.filter(({ ability }) => !dazeOnly.includes(ability))
  type KafkaFormula = keyof (typeof formulas)['Kafka'] & string
  const formulaName = (hit: string, q = 'standardDmg') =>
    `${hit}:${q}` as KafkaFormula
  const disorder = 'disorderDmgInst_electric' as KafkaFormula

  it('has DMG, Daze and Anomaly Buildup for every hit', () => {
    const kafka = squad([{ key: 'Kafka' }])
    for (const { ability, hit } of hits) {
      for (const q of ['standardDmg', 'dazeBuildup', 'anomBuildup'])
        expect(Object.keys(formulas.Kafka)).toContain(formulaName(hit, q))
      expect(
        kafka.formula('Kafka', formulaName(hit, 'dazeBuildup')),
        hit
      ).toBeGreaterThan(0)
      if (dazeOnly.includes(ability)) {
        expect(kafka.formula('Kafka', formulaName(hit)), hit).toEqual(0)
      } else {
        expect(kafka.formula('Kafka', formulaName(hit)), hit).toBeGreaterThan(0)
        expect(
          kafka.formula('Kafka', formulaName(hit, 'anomBuildup')),
          hit
        ).toBeGreaterThan(0)
      }
    }
  })

  it('deals Electric DMG that scales on ATK with every hit', () => {
    const base = squad([{ key: 'Kafka' }])
    const electric = squad([
      { key: 'Kafka', stats: [ownBuff.combat.dmg_.electric.add(0.5)] },
    ])
    const physical = squad([
      { key: 'Kafka', stats: [ownBuff.combat.dmg_.physical.add(0.5)] },
    ])
    const atk = squad([{ key: 'Kafka', stats: [ownBuff.combat.atk.add(500)] }])
    const atkRatio = atk.final('Kafka', 'atk') / base.final('Kafka', 'atk')
    expect(atkRatio).toBeGreaterThan(1)
    for (const { hit } of dmgHits) {
      const b = base.formula('Kafka', formulaName(hit))
      expect(electric.formula('Kafka', formulaName(hit)), hit).toBeCloseTo(
        1.5 * b
      )
      expect(physical.formula('Kafka', formulaName(hit)), hit).toEqual(b)
      expect(atk.formula('Kafka', formulaName(hit)), hit).toBeCloseTo(
        atkRatio * b
      )
    }
  })

  it('has an Electric standard Disorder', () => {
    const base = squad([{ key: 'Kafka' }])
    const electric = squad([
      { key: 'Kafka', stats: [ownBuff.combat.dmg_.electric.add(0.5)] },
    ])
    const physical = squad([
      { key: 'Kafka', stats: [ownBuff.combat.dmg_.physical.add(0.5)] },
    ])
    const b = base.formula('Kafka', disorder)
    expect(b).toBeGreaterThan(0)
    expect(electric.formula('Kafka', disorder)).toBeCloseTo(1.5 * b)
    expect(physical.formula('Kafka', disorder)).toEqual(b)
  })

  it('takes her base stats from her level and promotion', () => {
    const lv1 = squad([{ key: 'Kafka', level: 1, promotion: 0, core: 0 }])
    const lv60 = squad([{ key: 'Kafka', core: 0 }])
    for (const stat of ['hp', 'atk', 'def'] as const)
      expect(lv60.initial('Kafka', stat), stat).toBeGreaterThan(
        5 * lv1.initial('Kafka', stat)
      )
  })

  it('takes her core stat bonuses from her Core Skill level', () => {
    const core0 = squad([{ key: 'Kafka', core: 0 }])
    const core6 = squad([{ key: 'Kafka', core: 6 }])
    // Core Skill F: +75 Base ATK and +54 Anomaly Proficiency
    expect(core6.final('Kafka', 'atk')).toBeCloseTo(
      core0.final('Kafka', 'atk') + 75
    )
    expect(core6.initial('Kafka', 'anomProf')).toBeCloseTo(
      core0.initial('Kafka', 'anomProf') + 54
    )
  })

  it('raises her skill levels at Mindscapes 3 and 5', () => {
    const special = formulaName('SpecialAttackNocturneHunt_0')
    const basic = formulaName('BasicAttackTorture_0')
    const m0 = squad([{ key: 'Kafka' }])
    const m3 = squad([{ key: 'Kafka', mindscape: 3 }])
    const m5 = squad([{ key: 'Kafka', mindscape: 5 }])
    const lv13 = squad([{ key: 'Kafka', skills: { special: 13, basic: 13 } }])
    const lv15 = squad([{ key: 'Kafka', skills: { special: 15, basic: 15 } }])
    expect(m0.formula('Kafka', special)).toBeLessThan(
      m3.formula('Kafka', special)
    )
    expect(m3.formula('Kafka', special)).toBeCloseTo(
      lv13.formula('Kafka', special)
    )
    expect(m3.formula('Kafka', basic)).toBeCloseTo(lv13.formula('Kafka', basic))
    expect(m5.formula('Kafka', special)).toBeCloseTo(
      lv15.formula('Kafka', special)
    )
  })

  describe('Core Passive', () => {
    it('raises her Anomaly Proficiency by 45 at the lowest Core Skill level and 90 at the highest', () => {
      // Combat AP on top of her initial stats (her core stat AP is initial)
      const combatAp = (core: number) => {
        const kafka = squad([{ key: 'Kafka', core }])
        return (
          kafka.final('Kafka', 'anomProf') - kafka.initial('Kafka', 'anomProf')
        )
      }
      expect(combatAp(0)).toBeCloseTo(45)
      expect(combatAp(6)).toBeCloseTo(90)
    })

    describe('Disorder Stun DMG Multiplier', () => {
      /** Not Stunned (100%), or Stunned at this Stun DMG Multiplier */
      type Enemy = 'unstunned' | 1.1 | 1.5
      const enemyStates = ['unstunned', 1.1, 1.5] as const
      const stunMult = (enemyState: Enemy) =>
        enemyState === 'unstunned' ? 1 : enemyState
      /** A squad member's debuff to the enemy's Stun DMG Multiplier, as a sheet adds it */
      const memberStunMult = (value: number) => {
        const { tag, value: node } = enemyDebuff.common.stun_.add(value)
        return { tag: { ...tag, et: 'enemyDeBuff' as const }, value: node }
      }
      /** The squad helper's enemy is not Stunned, with a 150% Stun DMG Multiplier */
      const vsEnemy = (
        key: CharacterKey,
        enemyState: Enemy,
        setsStunMult: boolean
      ): TagMapNodeEntries =>
        enemyState === 'unstunned'
          ? []
          : [
              conditionalEntries('enemy', key, null)('isStunned', 1),
              ...(setsStunMult ? [memberStunMult(enemyState - 1.5)] : []),
            ]
      /** `first` then Yanagi, an Electric Anomaly agent, both fighting `enemyState` */
      const withYanagi = (first: SquadMember, enemyState: Enemy) =>
        squad([
          { ...first, stats: vsEnemy(first.key, enemyState, true) },
          { key: 'Yanagi', stats: vsEnemy('Yanagi', enemyState, false) },
        ])
      type YanagiFormula = keyof (typeof formulas)['Yanagi'] & string
      const yanagiDisorder: YanagiFormula = 'disorderDmgInst_electric'
      const yanagiOther: YanagiFormula[] = [
        'anomalyDmgInst',
        'DashAttackFleetingFlight_0:standardDmg',
      ]
      const kafkaOther: KafkaFormula[] = [
        'anomalyDmgInst' as KafkaFormula,
        formulaName('DashAttackPlunder_0'),
      ]

      it.each([
        [6, 0.35],
        [0, 0.18],
      ])(
        'raises Disorder DMG against a non-Stunned enemy by × (100% + bonus) (Core %i: %f)',
        (core, bonus) => {
          const kafka = withYanagi({ key: 'Kafka', core }, 'unstunned')
          const anby = withYanagi({ key: 'Anby' }, 'unstunned')
          // Her teammate: against the same squad with Anby instead of Kafka
          expect(kafka.formula('Yanagi', yanagiDisorder)).toBeCloseTo(
            anby.formula('Yanagi', yanagiDisorder) * (1 + bonus)
          )
          // Herself: against a Stunned 150% enemy, where the bonus does nothing
          const stunned = withYanagi({ key: 'Kafka', core }, 1.5)
          expect(kafka.formula('Kafka', disorder)).toBeCloseTo(
            (stunned.formula('Kafka', disorder) * (1 + bonus)) / 1.5
          )
        }
      )

      it('treats a Stunned enemy at 110% as 135% for Disorder DMG', () => {
        const kafka = withYanagi({ key: 'Kafka' }, 1.1)
        const anby = withYanagi({ key: 'Anby' }, 1.1)
        const stunned150 = withYanagi({ key: 'Kafka' }, 1.5)
        expect(kafka.formula('Yanagi', yanagiDisorder)).toBeCloseTo(
          (anby.formula('Yanagi', yanagiDisorder) * 1.35) / 1.1
        )
        expect(kafka.formula('Kafka', disorder)).toBeCloseTo(
          (stunned150.formula('Kafka', disorder) * 1.35) / 1.5
        )
      })

      it('leaves Disorder DMG against a Stunned enemy at 150% unchanged', () => {
        const kafka = withYanagi({ key: 'Kafka' }, 1.5)
        const anby = withYanagi({ key: 'Anby' }, 1.5)
        expect(kafka.formula('Yanagi', yanagiDisorder)).toBeCloseTo(
          anby.formula('Yanagi', yanagiDisorder)
        )
      })

      it.each(enemyStates)(
        'leaves Anomaly and skill hits unchanged (enemy: %s)',
        (enemyState) => {
          const kafka = withYanagi({ key: 'Kafka' }, enemyState)
          const anby = withYanagi({ key: 'Anby' }, enemyState)
          for (const name of yanagiOther)
            expect(kafka.formula('Yanagi', name), name).toBeCloseTo(
              anby.formula('Yanagi', name)
            )
          const stunned150 = withYanagi({ key: 'Kafka' }, 1.5)
          for (const name of kafkaOther)
            expect(kafka.formula('Kafka', name), name).toBeCloseTo(
              (stunned150.formula('Kafka', name) * stunMult(enemyState)) / 1.5
            )
        }
      )

      it("is listed under Kafka in a teammate's buff list", () => {
        const { calc } = withYanagi({ key: 'Kafka' }, 'unstunned')
        const listed = listTeammateTeamBuffReads(
          calc.withTag({ src: 'Kafka', dst: 'Yanagi' }),
          'Kafka',
          0
        )
        expect(listed.map(({ tag }) => tag.q)).toContain('special_stun_mult_')
      })

      it("leaves a teammate's Disorder DMG unchanged without Kafka", () => {
        // Yanagi's solo Disorder, pinned in 'Disorder DMG' below
        expect(
          withYanagi({ key: 'Anby' }, 'unstunned').formula(
            'Yanagi',
            yanagiDisorder
          )
        ).toBeCloseTo(15371.407, 2)
        for (const enemyState of enemyStates)
          expect(
            withYanagi({ key: 'Anby' }, enemyState).formula(
              'Yanagi',
              yanagiDisorder
            ),
            String(enemyState)
          ).toBeCloseTo(15371.407 * stunMult(enemyState), 2)
      })
    })
  })

  it('counts as 1 Unknown Realm agent in her squad', () => {
    const { calc } = squad([{ key: 'Kafka' }, { key: 'Anby' }])
    expect(
      calc.compute(team.common.count.withFaction('UnknownRealm')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withSpecialty('anomaly')).val
    ).toEqual(1)
  })

  describe('Lightning Surge and Polarity Disorder', () => {
    /**
     * Splits one of her Disorder hits into its two parts, from the hit and her
     * standard Disorder at two Anomaly Proficiency values (hit / Disorder =
     * share + AP part × AP / Disorder base):
     * - `disorder_`: the share of her standard Electric Disorder
     * - `anomProf_`: the Anomaly Proficiency part, as a multiple of her AP
     */
    function parts(name: KafkaFormula, member: Omit<SquadMember, 'key'> = {}) {
      const at = (ap: number) => {
        const kafka = squad([
          {
            key: 'Kafka',
            ...member,
            stats: [ownBuff.initial.anomProf.add(ap), ...(member.stats ?? [])],
          },
        ])
        return {
          ap: kafka.final('Kafka', 'anomProf'),
          atk: kafka.final('Kafka', 'atk'),
          ratio:
            kafka.formula('Kafka', name) / kafka.formula('Kafka', disorder),
        }
      }
      const lo = at(0)
      const hi = at(200)
      const slope = (hi.ratio - lo.ratio) / (hi.ap - lo.ap)
      // Shock's Disorder base with no time passed: (450% + 10s × 125%) × ATK
      const disorderBaseValue = 17 * lo.atk
      return {
        disorder_: lo.ratio - slope * lo.ap,
        anomProf_: slope * disorderBaseValue,
      }
    }
    const f = (name: string) => name as KafkaFormula

    it('Core Passive: 3% of her Disorder + 232–460% of AP by Core Skill level', () => {
      const core6 = parts(f('core_lightningSurge_dmg'))
      expect(core6.disorder_).toBeCloseTo(0.03)
      expect(core6.anomProf_).toBeCloseTo(4.6)
      expect(
        parts(f('core_lightningSurge_dmg'), { core: 0 }).anomProf_
      ).toBeCloseTo(2.32)
      expect(
        parts(f('core_lightningSurge_dmg'), { core: 3 }).anomProf_
      ).toBeCloseTo(3.46)
    })

    it('Basic Attack: Torture: 1% of her Disorder + (110% + 10% × Basic Attack level) of AP', () => {
      const name = f('basic_lightningSurge_dmg')
      expect(parts(name).disorder_).toBeCloseTo(0.01)
      expect(parts(name, { skills: { basic: 1 } }).anomProf_).toBeCloseTo(1.2)
      expect(parts(name, { skills: { basic: 12 } }).anomProf_).toBeCloseTo(2.3)
      expect(
        parts(name, { skills: { basic: 16, special: 1, chain: 1 } }).anomProf_
      ).toBeCloseTo(2.7)
    })

    it('EX Special Attack: Nocturne Hunt - Recitative: 15% of her Disorder + (1040% + 80% × Special Attack level) of AP', () => {
      const name = f('exSpecial_lightningSurge_dmg')
      expect(parts(name).disorder_).toBeCloseTo(0.15)
      expect(parts(name, { skills: { special: 1 } }).anomProf_).toBeCloseTo(
        11.2
      )
      expect(parts(name, { skills: { special: 12 } }).anomProf_).toBeCloseTo(20)
      expect(
        parts(name, { skills: { special: 16, basic: 1, chain: 1 } }).anomProf_
      ).toBeCloseTo(23.2)
    })

    it.each([
      [
        'Basic Attack: Discordant Echo',
        'Basic Attack',
        'basic_polarityDisorder_dmg',
        'basic',
      ],
      [
        'Ultimate: Requiem for Yesterday',
        'Chain Attack',
        'ult_polarityDisorder_dmg',
        'chain',
      ],
    ] as const)(
      'Polarity Disorder (%s): 25% of her Disorder + (1420% + 115% × %s level) of AP',
      (_, _level, polarity, skill) => {
        const others = { basic: 11, special: 11, chain: 11 }
        const name = f(polarity)
        expect(parts(name).disorder_).toBeCloseTo(0.25)
        expect(
          parts(name, { skills: { ...others, [skill]: 1 } }).anomProf_
        ).toBeCloseTo(15.35)
        expect(
          parts(name, { skills: { ...others, [skill]: 12 } }).anomProf_
        ).toBeCloseTo(28)
        expect(
          parts(name, {
            skills: { basic: 1, special: 1, chain: 1, [skill]: 16 },
          }).anomProf_
        ).toBeCloseTo(32.6)
      }
    )

    it('M4: 60% of her Disorder, with no AP part, from Mindscape 4 only', () => {
      const name = f('m4_lightningSurge_dmg')
      const m4 = parts(name, { mindscape: 4 })
      // ×115%: M1's 15% RES ignore on her Lightning Surges (not on her Disorder)
      expect(m4.disorder_).toBeCloseTo(0.6 * 1.15)
      expect(m4.anomProf_).toBeCloseTo(0)
      expect(
        squad([{ key: 'Kafka', mindscape: 3 }]).formula('Kafka', name)
      ).toEqual(0)
    })

    it('are Disorder DMG: a Disorder-only DMG bonus raises them and her Disorder, and none of her skill hits', () => {
      const names = [
        'core_lightningSurge_dmg',
        'basic_lightningSurge_dmg',
        'exSpecial_lightningSurge_dmg',
        'm4_lightningSurge_dmg',
        'basic_polarityDisorder_dmg',
        'ult_polarityDisorder_dmg',
      ].map(f)
      const base = squad([{ key: 'Kafka', mindscape: 4 }])
      const bonus = squad([
        {
          key: 'Kafka',
          mindscape: 4,
          stats: ownBuff.combat.dmg_.addWithDmgType('disorder', 0.3),
        },
      ])
      for (const name of [...names, disorder]) {
        const b = base.formula('Kafka', name)
        expect(b, name).toBeGreaterThan(0)
        expect(bonus.formula('Kafka', name), name).toBeCloseTo(1.3 * b)
      }
      for (const { hit } of dmgHits)
        expect(bonus.formula('Kafka', formulaName(hit)), hit).toEqual(
          base.formula('Kafka', formulaName(hit))
        )
    })
  })

  describe('Additional Ability', () => {
    /** Anomaly Mastery Kafka gains on top of her initial stat, at `enerRegen` initial Energy Regen */
    function anomMasGained(enerRegen: number, teammates: CharacterKey[]) {
      const baseEnerRegen = squad([{ key: 'Kafka' }]).initial(
        'Kafka',
        'enerRegen'
      )
      const s = squad([
        {
          key: 'Kafka',
          stats: [ownBuff.initial.enerRegen.add(enerRegen - baseEnerRegen)],
        },
        ...teammates.map((key) => ({ key })),
      ])
      expect(s.initial('Kafka', 'enerRegen')).toBeCloseTo(enerRegen)
      return s.final('Kafka', 'anomMas') - s.initial('Kafka', 'anomMas')
    }

    it.each([
      ['an Anomaly', 'Yanagi'],
      ['a Support', 'Nicole'],
    ] as const)(
      'gives 10 Anomaly Mastery per 0.12 initial Energy Regen above 1.2, up to 140, with %s teammate',
      (_, teammate) => {
        const team: CharacterKey[] = [teammate, 'Anby']
        expect(anomMasGained(1.2, team)).toBeCloseTo(0)
        expect(anomMasGained(1.8, team)).toBeCloseTo(50)
        // Linear between 0.12 steps
        expect(anomMasGained(1.86, team)).toBeCloseTo(55)
        expect(anomMasGained(2.88, team)).toBeCloseTo(140)
        expect(anomMasGained(3.5, team)).toBeCloseTo(140)
      }
    )

    it('gives nothing without another Anomaly or Support agent', () => {
      expect(anomMasGained(2.4, ['Anby', 'Ellen'])).toBeCloseTo(0)
      expect(anomMasGained(2.4, [])).toBeCloseTo(0)
    })
  })

  describe('EX Special Attack: Nocturne Hunt - Aria', () => {
    const aria = (cond?: number) =>
      squad([
        {
          key: 'Kafka',
          conds:
            cond === undefined
              ? {}
              : { [Kafka.conditionals.no_electric_anomaly.name]: cond },
        },
      ])
    const ariaHits = dmgHits.filter(
      ({ ability }) => ability === 'EXSpecialAttackNocturneHuntAria'
    )

    it('has +50% Anomaly Buildup Rate on both rounds against an enemy without an Electric Anomaly', () => {
      const off = aria(0)
      const on = aria(1)
      expect(ariaHits).toHaveLength(2)
      for (const { hit } of ariaHits) {
        const name = formulaName(hit, 'anomBuildup')
        expect(on.formula('Kafka', name), hit).toBeCloseTo(
          1.5 * off.formula('Kafka', name)
        )
        // DMG is unchanged
        expect(on.formula('Kafka', formulaName(hit)), hit).toEqual(
          off.formula('Kafka', formulaName(hit))
        )
      }
    })

    it("doesn't change any other hit's Anomaly Buildup", () => {
      const off = aria(0)
      const on = aria(1)
      for (const { hit } of dmgHits.filter((h) => !ariaHits.includes(h))) {
        const name = formulaName(hit, 'anomBuildup')
        expect(on.formula('Kafka', name), hit).toEqual(
          off.formula('Kafka', name)
        )
      }
    })

    it('is off by default', () => {
      const unset = aria()
      const off = aria(0)
      for (const { hit } of ariaHits) {
        const name = formulaName(hit, 'anomBuildup')
        expect(unset.formula('Kafka', name), hit).toEqual(
          off.formula('Kafka', name)
        )
      }
    })
  })

  describe('Mindscapes', () => {
    describe('M1', () => {
      /** Kafka at `mindscape`, then Yanagi (an Electric Anomaly agent) */
      const withYanagi = (mindscape: number) =>
        squad([{ key: 'Kafka', mindscape }, { key: 'Yanagi' }])

      it("raises a teammate's Disorder DMG by 25% as a Disorder DMG bonus", () => {
        const m0 = withYanagi(0)
        const m1 = withYanagi(1)
        expect(m1.formula('Yanagi', 'disorderDmgInst_electric')).toBeCloseTo(
          1.25 * m0.formula('Yanagi', 'disorderDmgInst_electric')
        )
        // A Disorder-only bonus: her teammate's other Anomaly and skill hits are unchanged
        for (const name of [
          'anomalyDmgInst',
          'DashAttackFleetingFlight_0:standardDmg',
        ] as const)
          expect(m1.formula('Yanagi', name), name).toEqual(
            m0.formula('Yanagi', name)
          )
      })

      it("leaves a teammate's Disorder DMG unchanged at M0", () => {
        // Only her Core Passive's +35% Disorder Stun DMG Multiplier (Core 6, enemy not Stunned)
        expect(
          withYanagi(0).formula('Yanagi', 'disorderDmgInst_electric')
        ).toBeCloseTo(
          1.35 *
            squad([{ key: 'Anby' }, { key: 'Yanagi' }]).formula(
              'Yanagi',
              'disorderDmgInst_electric'
            )
        )
      })

      it("is listed under Kafka in a teammate's buff list", () => {
        const { calc } = withYanagi(1)
        const listed = (mindscape: number) =>
          listTeammateTeamBuffReads(
            calc.withTag({ src: 'Kafka', dst: 'Yanagi' }),
            'Kafka',
            mindscape
          ).map(({ tag }) => tag.name)
        expect(listed(1)).toContain('m1_disorder_buff_')
        expect(listed(0)).not.toContain('m1_disorder_buff_')
      })

      /** One of her hits as a share of her standard Disorder, at `mindscape` */
      const vsDisorder = (name: KafkaFormula, mindscape: number) => {
        const kafka = squad([{ key: 'Kafka', mindscape }])
        return kafka.formula('Kafka', name) / kafka.formula('Kafka', disorder)
      }

      it('makes her Lightning Surges ignore 15% RES (the enemy has 0% Electric RES), and not her Polarity Disorders', () => {
        for (const name of [
          'core_lightningSurge_dmg',
          'basic_lightningSurge_dmg',
          'exSpecial_lightningSurge_dmg',
        ] as KafkaFormula[])
          expect(vsDisorder(name, 1), name).toBeCloseTo(
            1.15 * vsDisorder(name, 0)
          )
        // M4's Lightning Surge: 60% of her Disorder, at RES Multiplier 115%
        expect(
          vsDisorder('m4_lightningSurge_dmg' as KafkaFormula, 4)
        ).toBeCloseTo(0.6 * 1.15)
        for (const name of [
          'basic_polarityDisorder_dmg',
          'ult_polarityDisorder_dmg',
        ] as KafkaFormula[])
          expect(vsDisorder(name, 1), name).toBeCloseTo(vsDisorder(name, 0))
      })

      it('leaves her Disorder and skill hits at RES Multiplier 100%', () => {
        const m0 = squad([{ key: 'Kafka' }])
        const m1 = squad([{ key: 'Kafka', mindscape: 1 }])
        // Her Disorder only gets the +25% Disorder DMG bonus
        expect(m1.formula('Kafka', disorder)).toBeCloseTo(
          1.25 * m0.formula('Kafka', disorder)
        )
        for (const { hit } of dmgHits)
          expect(m1.formula('Kafka', formulaName(hit)), hit).toEqual(
            m0.formula('Kafka', formulaName(hit))
          )
      })
    })

    describe("M2: Hunter's Overture", () => {
      const kafka = (mindscape: number, cond?: number) =>
        squad([
          {
            key: 'Kafka',
            mindscape,
            conds:
              cond === undefined
                ? {}
                : { [Kafka.conditionals.hunters_overture.name]: cond },
          },
        ])
      const hit = formulaName('BasicAttackTorture_0')
      /** Anomaly Proficiency, DMG bonus and a skill hit's DMG, over M2 with it off */
      const gained = (on: ReturnType<typeof kafka>) => {
        const off = kafka(2, 0)
        return {
          anomProf:
            on.final('Kafka', 'anomProf') - off.final('Kafka', 'anomProf'),
          dmg_:
            on.final('Kafka', 'common_dmg_') -
            off.final('Kafka', 'common_dmg_'),
          hitRatio: on.formula('Kafka', hit) / off.formula('Kafka', hit),
        }
      }

      it('gives her +35 Anomaly Proficiency and +25% DMG while on', () => {
        const { anomProf, dmg_, hitRatio } = gained(kafka(2, 1))
        expect(anomProf).toBeCloseTo(35)
        expect(dmg_).toBeCloseTo(0.25)
        // Her DMG Bonus Multiplier goes from 100% to 125%
        expect(hitRatio).toBeCloseTo(1.25)
      })

      it('gives nothing below M2, or while off (its default)', () => {
        for (const [label, on] of [
          ['M1, on', kafka(1, 1)],
          ['M2, unset', kafka(2)],
        ] as const) {
          const { anomProf, dmg_, hitRatio } = gained(on)
          expect(anomProf, label).toBeCloseTo(0)
          expect(dmg_, label).toBeCloseTo(0)
          expect(hitRatio, label).toBeCloseTo(1)
        }
      })
    })

    describe('M6', () => {
      const recitativeHits = dmgHits.filter(
        ({ ability }) => ability === 'EXSpecialAttackNocturneHuntRecitative'
      )
      const otherHits = dmgHits.filter((h) => !recitativeHits.includes(h))
      const recitativeSurge = 'exSpecial_lightningSurge_dmg' as KafkaFormula
      const otherDisorderHits = [
        'core_lightningSurge_dmg',
        'basic_lightningSurge_dmg',
        'm4_lightningSurge_dmg',
        'basic_polarityDisorder_dmg',
        'ult_polarityDisorder_dmg',
      ] as KafkaFormula[]
      const at = (mindscape: number, afterUltimate?: number) =>
        squad([
          {
            key: 'Kafka',
            mindscape,
            conds:
              afterUltimate === undefined
                ? {}
                : { [Kafka.conditionals.m6_after_ult.name]: afterUltimate },
          },
        ])
      const m5 = at(5)
      const m6 = at(6)
      const m6AfterUlt = at(6, 1)

      it("makes Recitative's hits and its Lightning Surge ignore 30% DEF", () => {
        // What a 30% DEF ignore on every hit gives at M5
        const defIgn = squad([
          {
            key: 'Kafka',
            mindscape: 5,
            stats: [ownBuff.combat.defIgn_.add(0.3)],
          },
        ])
        expect(recitativeHits).toHaveLength(2)
        for (const name of [
          ...recitativeHits.map(({ hit }) => formulaName(hit)),
          recitativeSurge,
        ]) {
          expect(m6.formula('Kafka', name), name).toBeGreaterThan(
            m5.formula('Kafka', name)
          )
          // With and without half-cost uses left after her Ultimate
          for (const kafka of [m6, m6AfterUlt])
            expect(kafka.formula('Kafka', name), name).toBeCloseTo(
              defIgn.formula('Kafka', name)
            )
        }
      })

      it('leaves her other hits unchanged', () => {
        for (const name of [
          ...otherHits.map(({ hit }) => formulaName(hit)),
          ...otherDisorderHits,
          disorder,
        ])
          expect(m6.formula('Kafka', name), name).toEqual(
            m5.formula('Kafka', name)
          )
      })

      it("raises Recitative's Anomaly Buildup by 45% while half-cost uses remain, and nothing else", () => {
        for (const { hit } of recitativeHits) {
          const name = formulaName(hit, 'anomBuildup')
          expect(m6AfterUlt.formula('Kafka', name), hit).toBeCloseTo(
            1.45 * m5.formula('Kafka', name)
          )
        }
        for (const { hit } of otherHits) {
          const name = formulaName(hit, 'anomBuildup')
          expect(m6AfterUlt.formula('Kafka', name), hit).toEqual(
            m5.formula('Kafka', name)
          )
        }
        for (const { hit } of dmgHits)
          expect(m6AfterUlt.formula('Kafka', formulaName(hit)), hit).toEqual(
            m6.formula('Kafka', formulaName(hit))
          )
      })

      it('changes no Anomaly Buildup when off, by default, or below M6', () => {
        for (const kafka of [m6, at(6, 0), at(5, 0), at(5, 1)])
          for (const { hit } of dmgHits) {
            const name = formulaName(hit, 'anomBuildup')
            expect(kafka.formula('Kafka', name), hit).toEqual(
              m5.formula('Kafka', name)
            )
          }
      })
    })
  })
})

describe('Remielle', () => {
  const dm = remielle
  // ZZZ 3.4, #172 [B], Invitation to Bloom and Fall Into the Noise.
  const prismaticWindows = [
    ['while Prismatic is active', 1],
    ['for 8s after Prismatic ends', 2],
  ] as const
  type RemielleFormula = keyof (typeof formulas)['Remielle'] & string

  describe('hand-typed multipliers from the skill text', () => {
    // Expected values worked out from the `{CAL:…}` text at each level
    it.each([
      [
        'Flower & Feather Dance Luminize',
        dm.luminize.flowerFeatherDance,
        'assist',
        12,
        3.2,
      ],
      [
        'Dazzling Curtain Call Luminize',
        dm.luminize.dazzlingCurtainCall,
        'chain',
        16,
        3.78,
      ],
      ["Rainbow's End Luminize", dm.luminize.rainbowsEnd, 'basic', 16, 1.8],
      ['Fleeting Grace Luminize', dm.luminize.fleetingGrace, 'basic', 16, 3.6],
      [
        'Radiant Turn squad DMG',
        dm.radiantTurn.common_dmg_,
        'special',
        11,
        0.165,
      ],
    ] as const)('%s at %s level %i', (_, value, skill, level, expected) => {
      const calc = squad([
        { key: 'Remielle', skills: { [skill]: level } },
      ]).calc.withTag({ src: 'Remielle', dst: 'Remielle' })
      expect(
        calc.compute(atSkillLevel(own.char[skill], value)).val
      ).toBeCloseTo(expected)
    })
  })

  describe('Refringe Coefficient', () => {
    type Mate = Exclude<CharacterKey, 'Remielle'>
    /**
     * Remielle's Refringe Coefficient as shown on her sheet, with her final
     * Anomaly Proficiency raised to `anomProf` by a combat buff
     */
    function refringeCoefficient(
      anomProf: number,
      mates: readonly Mate[],
      mindscape = 0
    ) {
      const members = (stats: TagMapNodeEntries) =>
        squad([
          { key: 'Remielle', mindscape, stats },
          ...mates.map((key) => ({ key })),
        ])
      const base = members([]).final('Remielle', 'anomProf')
      return members([ownBuff.combat.anomProf.add(anomProf - base)])
        .calc.withTag({ src: 'Remielle', dst: 'Remielle' })
        .compute(read(Remielle.buffs.core_refringeCoefficient.tag, undefined))
        .val
    }

    it('is 0.02% of her Anomaly Proficiency with fewer than 3 Anomaly agents', () => {
      expect(refringeCoefficient(400, ['Yanagi', 'Anby'])).toBeCloseTo(0.08)
      expect(refringeCoefficient(250, ['Yanagi', 'Anby'])).toBeCloseTo(0.05)
    })

    it('gains 10% with 3 Anomaly agents, counting Remielle', () => {
      expect(refringeCoefficient(400, ['Yanagi', 'Jane'])).toBeCloseTo(0.18)
    })

    it('gains 20% more at Mindscape 2', () => {
      expect(refringeCoefficient(400, ['Yanagi', 'Anby'], 1)).toBeCloseTo(0.08)
      expect(refringeCoefficient(400, ['Yanagi', 'Anby'], 2)).toBeCloseTo(0.28)
      expect(refringeCoefficient(400, ['Yanagi', 'Jane'], 2)).toBeCloseTo(0.38)
    })
  })

  describe('Refringed', () => {
    /** Remielle at M2 with 400 Anomaly Proficiency and two Anomaly teammates. */
    const withMates = (
      refringed: number,
      third: SquadMember = { key: 'Jane' },
      extra: TagMapNodeEntries = []
    ) => {
      const base = squad(
        [{ key: 'Remielle' }, { key: 'Yanagi' }, third],
        extra
      ).final('Remielle', 'anomProf')
      return squad(
        [
          {
            key: 'Remielle',
            mindscape: 2,
            stats: [ownBuff.combat.anomProf.add(400 - base)],
            conds: { [Remielle.conditionals.refringed.name]: refringed },
          },
          { key: 'Yanagi' },
          third,
        ],
        extra
      )
    }

    function listedDamage(
      { calc }: ReturnType<typeof squad>,
      sheet: 'Yanagi' | 'Velina',
      name: string,
      dim = 'anomalyDmg',
      /** The Agent whose sheet declares the hit */
      source: CharacterKey = sheet
    ) {
      const view = calc.withTag({ src: sheet, dst: sheet })
      const target = view
        .listFormulas(own.listing.formulas)
        .find(({ tag }) => tag.name === name)!
      const damage = view.compute(target).val
      const tag = toTag({ sheet: source, name, dim })!
      const [optimized] = detach(
        [read({ ...tag, src: sheet, dst: sheet })],
        calc,
        () => undefined
      )
      expect(calc.compute(optimized).val).toBeCloseTo(damage, 8)
      return damage
    }

    it("multiplies a teammate's Attribute Anomaly DMG by 1 + the Refringe Coefficient", () => {
      const [on, off] = [withMates(1), withMates(0)]
      for (const mate of ['Yanagi', 'Jane'] as const)
        expect(
          on.formula(mate, 'anomalyDmgInst') /
            off.formula(mate, 'anomalyDmgInst'),
          mate
        ).toBeCloseTo(1.38)
    })

    // 3.4 char_Remielle_gen.json (Core and M2): 400 AP, three Anomaly
    // agents and M2 give 8% + 10% + 20%. Only the original Shock is scaled.
    it("carries Shock's Refringe into Disorder once and leaves direct hits alone", () => {
      const [on, off] = [withMates(1), withMates(0)]
      const disorder = listedDamage(off, 'Yanagi', 'disorderDmgInst_electric')
      expect(disorder).toBeGreaterThan(0)
      expect(
        listedDamage(on, 'Yanagi', 'disorderDmgInst_electric')
      ).toBeCloseTo(disorder * 1.38, 8)
      const direct = off.formula('Yanagi', 'standardDmgInst')
      expect(direct).toBeGreaterThan(0)
      expect(on.formula('Yanagi', 'standardDmgInst')).toEqual(direct)
    })

    // 3.4 char_Vivian_gen.json:225. Featherbloom uses the active Anomaly.
    it("carries Shock's Refringe into Vivian's Abloom once", () => {
      const damage = (refringed: number) =>
        listedDamage(
          withMates(refringed, { key: 'Vivian', conds: { abloom: 1 } }),
          'Yanagi',
          'coreAbloomDmg',
          'anomalyDmg',
          'Vivian'
        )
      const off = damage(0)
      expect(off).toBeGreaterThan(0)
      expect(damage(1)).toBeCloseTo(off * 1.38, 8)
    })

    // 3.4 tooltips_gen.json:50. Condensed Cyclone triggers Abloom on Windswept.
    it("carries Windswept's Refringe into Velina's fixed Abloom once", () => {
      const damage = (refringed: number) =>
        listedDamage(
          withMates(refringed, { key: 'Velina', conds: { windAbloom: 1 } }, [
            conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
          ]),
          'Velina',
          'windAbloomDmg',
          'derivedDmg'
        )
      const off = damage(0)
      expect(off).toBeGreaterThan(0)
      expect(damage(1)).toBeCloseTo(off * 1.38, 8)
    })

    it.each([false, true])(
      'uses only the consumed Shock’s Refringe on both Vortex listings (Windswept first: %s)',
      (windFirst) => {
        const anomaly = conditionalEntries('anomaly', 'Velina', null)
        const damage = (refringed: number, windOnly = 0) => {
          const team = withMates(
            refringed,
            {
              key: 'Velina',
              stats: [ownBuff.combat.anomEffect_.add(windOnly)],
            },
            [
              anomaly('anomTimePassed', 5),
              anomaly('vortexWindsweptFirst', +windFirst),
            ]
          )
          const name = 'vortexDmgInst_electric'
          const hit = listedDamage(team, 'Yanagi', name)
          expect(listedDamage(team, 'Velina', name)).toEqual(hit)
          return hit
        }
        const off = damage(0)
        expect(off).toBeGreaterThan(0)
        // A synthetic boost to Windswept alone must leave Shock unchanged.
        expect(damage(0, 0.25)).toEqual(off)
        expect(damage(1)).toBeCloseTo(off * 1.38, 8)
      }
    )

    it("leaves Remielle's own formulas unchanged", () => {
      const [on, off] = [1, 0].map((refringed) =>
        squad([
          {
            key: 'Remielle',
            mindscape: 2,
            conds: { refringed, voidflareAnomalyDmg: 10000 },
          },
          { key: 'Yanagi' },
        ])
      )
      expect(off.formula('Remielle', 'assist_luminize_dmg')).toBeGreaterThan(0)
      expect(
        off.formula('Remielle', 'assist_specialLuminize_dmg')
      ).toBeGreaterThan(0)
      for (const name of Object.keys(formulas.Remielle) as RemielleFormula[])
        expect(on.formula('Remielle', name), name).toEqual(
          off.formula('Remielle', name)
        )
    })

    it('changes nothing for any teammate while off', () => {
      const plain = squad([
        { key: 'Remielle' },
        { key: 'Yanagi' },
        { key: 'Jane' },
      ])
      const off = withMates(0)
      for (const mate of ['Yanagi', 'Jane'] as const) {
        expect(off.final(mate, 'anomEffect_'), mate).toEqual(0)
        for (const name of Object.keys(formulas[mate]))
          expect(
            off.formula(mate, name as 'anomalyDmgInst'),
            `${mate} ${name}`
          ).toEqual(plain.formula(mate, name as 'anomalyDmgInst'))
      }
    })
  })

  describe('Luminize', () => {
    const cond = Remielle.conditionals
    it.each([0, 1])(
      'withholds ordinary targets at M%i when only legacy final damage is available',
      (mindscape) => {
        const { calc } = squad([
          {
            key: 'Remielle',
            mindscape,
            conds: { [cond.voidflareAnomalyDmg.name]: 10000 },
          },
        ])
        const sheet = calc.withTag({ src: 'Remielle', dst: 'Remielle' })
        expect(
          sheet
            .listFormulas(own.listing.formulas)
            .filter(({ tag }) => tag.name?.endsWith('_luminize_dmg'))
        ).toEqual([])
        expect(
          sheet.compute(read(Remielle.formulas.assist_luminize_dmg.tag)).val
        ).toBe(0)
      }
    )
    /** Skill multipliers at skill level 11, from the `{CAL:…}` text */
    const luminize = [
      ['assist_luminize_dmg', 3.1],
      ['ult_luminize_dmg', 3.255],
      ['basic_rainbowsEnd_luminize_dmg', 1.55],
      ['basic_fleetingGrace_luminize_dmg', 3.1],
    ] as const satisfies readonly (readonly [RemielleFormula, number])[]

    /**
     * Each Luminize formula, with Remielle's final Anomaly Proficiency raised
     * to `anomProf` by a combat buff
     */
    function luminizeDmg({
      anomProf = 400,
      mindscape = 0,
      conds = {},
      stats = [],
      enemyRes = 0,
    }: {
      anomProf?: number
      mindscape?: number
      conds?: Record<string, number>
      stats?: TagMapNodeEntries
      /** Enemy's Physical RES */
      enemyRes?: number
    } = {}) {
      const members = (apBuff: TagMapNodeEntries) =>
        squad(
          [
            { key: 'Remielle', mindscape, conds, stats: [...stats, ...apBuff] },
            { key: 'Jane' },
          ],
          [
            enemy.common.res_.physical.add(enemyRes),
            enemy.common.res_.lumiflux.add(1),
          ]
        )
      const base = members([]).final('Remielle', 'anomProf')
      const s = members([ownBuff.combat.anomProf.add(anomProf - base)])
      return Object.fromEntries(
        luminize.map(([name]) => [name, s.formula('Remielle', name)])
      ) as Record<(typeof luminize)[number][0], number>
    }

    // 3.4 tooltips 1000033–34, char_Remielle_gen.json Core, M1 and M6.
    // Calculated single-hit comparisons, not recorded in-game totals.
    it.each([0, 1, 6])(
      'sums the active Physical and Electric hits at M%s',
      (mindscape) => {
        const jane = Number(getCharacterMeta('Jane').id)
        const yanagi = Number(getCharacterMeta('Yanagi').id)
        const cast = (conds: Record<string, number>) =>
          squad(
            [
              { key: 'Remielle', mindscape, conds },
              { key: 'Jane' },
              { key: 'Yanagi' },
            ],
            [
              enemy.common.res_.physical.add(0.2),
              enemy.common.res_.electric.add(1),
            ]
          )
        const single = (voidflareContributor: number) =>
          cast({ voidflareContributor, storedVoidflares: stored(1) })
        const physical = single(jane)
        const electric = single(yanagi)
        const mixed = {
          voidflareContributor: jane,
          voidflareContributor2: yanagi,
        }
        const full = cast(mixed)
        const two = cast({ ...mixed, storedVoidflares: stored(2) })
        const one = cast({ ...mixed, storedVoidflares: stored(1) })
        for (const [name] of luminize) {
          const p = physical.formula('Remielle', name)
          const e = electric.formula('Remielle', name)
          expect(p).toBeGreaterThan(0)
          if (mindscape) expect(e).toBeGreaterThan(0)
          else expect(e).toBe(0)
          expect(full.formula('Remielle', name)).toBeCloseTo(p + e + p)
          expect(two.formula('Remielle', name)).toBeCloseTo(p + e)
          expect(one.formula('Remielle', name)).toEqual(p)
        }
      }
    )

    it('withholds the entire cast only while an invalid slot is active', () => {
      const jane = Number(getCharacterMeta('Jane').id)
      const cast = (source: SquadMember, count: number) => {
        const conds = {
          voidflareContributor1: jane,
          voidflareContributor2: jane,
          voidflareContributor3: Number(getCharacterMeta(source.key).id),
          storedVoidflares: stored(count),
        }
        return squad([
          { key: 'Remielle', mindscape: 1, conds },
          { key: 'Jane' },
          source,
        ])
      }
      const unsupported: SquadMember[] = [
        { key: 'Yanagi', level: 50 },
        { key: 'Promeia', level: 50 },
      ]
      for (const source of unsupported) {
        const full = cast(source, 3)
        const two = cast(source, 2)
        const view = full.calc.withTag({ src: 'Remielle', dst: 'Remielle' })
        expect(
          view
            .listFormulas(own.listing.formulas)
            .filter(({ tag }) => tag.name?.endsWith('_luminize_dmg'))
        ).toEqual([])
        for (const [name] of luminize) {
          expect(full.formula('Remielle', name)).toBe(0)
          expect(two.formula('Remielle', name)).toBeGreaterThan(0)
        }
        expect(
          full.formula('Remielle', 'assist_specialLuminize_dmg')
        ).toBeGreaterThan(0)
      }
    })

    it('binds a saved source to its ID and requires a supported, equal-level contributor', () => {
      const jane = Number(getCharacterMeta('Jane').id)
      function targets(
        mates: SquadMember[],
        voidflareContributor = 0,
        count = 0
      ) {
        const calc = squadCalculator(
          [
            {
              key: 'Remielle',
              conds: { voidflareContributor, storedVoidflares: count },
            },
            ...mates,
          ],
          [enemy.common.res_.electric.add(1)]
        ).withTag({ src: 'Remielle', dst: 'Remielle' })
        return calc
          .listFormulas(own.listing.formulas)
          .filter(({ tag }) => tag.name?.endsWith('_luminize_dmg'))
          .map((hit) => calc.compute(hit).val)
      }
      const mates: SquadMember[] = [{ key: 'Jane' }, { key: 'Yanagi' }]
      expect(targets(mates)).toEqual([])
      const hits = targets(mates, jane)
      expect(hits).toHaveLength(4)
      for (const hit of hits) expect(hit).toBeGreaterThan(0)
      expect(targets([...mates].reverse(), jane)).toEqual(hits)
      const buildup = [
        ownBuff.combat.anomProf.add(100),
        ownBuff.initial.atk.add(500),
      ]
      expect(
        targets([mates[0], { key: 'Yanagi', stats: buildup }], jane)
      ).toEqual(hits)
      const boosted = targets([{ key: 'Jane', stats: buildup }, mates[1]], jane)
      hits.forEach((hit, i) => expect(boosted[i]).toBeGreaterThan(hit))
      expect(targets(mates, Number(getCharacterMeta('Yanagi').id))).toEqual([
        0, 0, 0, 0,
      ])
      expect(targets([{ key: 'Yanagi' }], jane)).toEqual([])
      expect(targets([{ key: 'Jane', level: 50 }])).toEqual([])
      // 3.4 char_Aria_gen.json:192–196, stats/Data/Characters/Aria.json.
      // Core A changes 161 AP to 168 with no ATK change.
      const aria = Number(getCharacterMeta('Aria').id)
      const base = targets([{ key: 'Aria', core: 0 }])
      expect(base).toHaveLength(4)
      const upgraded = targets([{ key: 'Aria', core: 1 }])
      base.forEach((hit, i) =>
        expect(upgraded[i] / hit).toBeCloseTo(168 / 161, 8)
      )
      const ether: SquadMember[] = [{ key: 'Nicole' }, { key: 'Aria', core: 1 }]
      expect(targets(ether)).toEqual([])
      expect(targets(ether, aria)).toEqual(upgraded)
      expect(targets([{ key: 'Nicole' }], aria)).toEqual([])
      expect(targets([{ key: 'Aria', level: 50 }], aria)).toEqual([])
      // 3.4 stats/Data/Characters/Promeia.json (112 + 36 Mastery and 114 AP
      // at F), char_Promeia_gen.json:275. Each point above 150 adds 1.5 AP.
      const promeia = (extra: number, level = 60) =>
        targets([
          {
            key: 'Promeia',
            level,
            stats: [ownBuff.initial.anomMas.add(extra)],
          },
        ])
      const at = promeia(2)
      expect(at).toHaveLength(4)
      const over = promeia(12)
      expect(over).toHaveLength(4)
      at.forEach((hit, i) => expect(over[i] / hit).toBeCloseTo(129 / 114, 8))
      expect(promeia(12, 50)).toEqual([])
      expect(targets([], jane, stored(0))).toEqual([0, 0, 0, 0])
    })

    // 3.4 char_Remielle_gen.json, M2 applies to the agent dealing Anomaly DMG.
    it('uses Remielle’s Prismatic DEF ignore even for a non-Anomaly contributor', () => {
      const hit = (prismatic: number) =>
        squad([
          { key: 'Remielle', mindscape: 2, conds: { prismatic } },
          { key: 'Anby' },
        ]).formula('Remielle', 'assist_luminize_dmg')
      expect(hit(1)).toBeGreaterThan(hit(0))
      expect(hit(2)).toEqual(hit(1))
    })

    // 3.4 char_Phoenix_gen.json:287-304. Core F, 30% rate and 40% DMG with her Additional Ability.
    it.each([
      ['avg', 1.12],
      ['crit', 1.4],
      ['nonCrit', 1],
    ] as const)('uses Sear but excludes Gnawed in %s mode', (mode, factor) => {
      const cast = (sear: number, gnawed: number) =>
        squad(
          [
            {
              key: 'Remielle',
              conds: {
                voidflareContributor: Number(getCharacterMeta('Jane').id),
              },
            },
            { key: 'Jane', mindscape: 2, conds: { gnawed } },
            { key: 'Phoenix', conds: { sear } },
          ],
          [],
          mode
        )
      const off = cast(0, 0),
        on = cast(1, 0),
        gnawed = cast(1, 1)
      for (const [name] of luminize) {
        expect(
          on.formula('Remielle', name) / off.formula('Remielle', name)
        ).toBeCloseTo(factor)
        expect(gnawed.formula('Remielle', name)).toEqual(
          on.formula('Remielle', name)
        )
      }
    })

    // 3.4 wengine_OdeOfResurrectedWings_gen.json, phase 1.
    it('applies Ode independently at ordinary buildup and at impact', () => {
      const key = 'OdeOfResurrectedWings'
      const set = conditionalEntries(key, 'Remielle', null)
      const cast = (impact: number, buildup?: number) =>
        squad([
          {
            key: 'Remielle',
            stats: [
              ...wengineTagMapNodeEntries({
                key,
                level: 60,
                modification: 5,
                phase: 1,
              }),
              set('refringeTriggered', impact),
              ...(buildup ? [set('luminizeBuildup', buildup)] : []),
            ],
          },
          { key: 'Jane' },
        ])
      const off = cast(0)
      for (const [impact, buildup, factor] of [
        [1, 0, 1.56], // legacy switch
        [1, 1, 1.2], // Refringe triggered after buildup
        [0, 2, 1.3], // expired before impact
        [1, 2, 1.56],
        [0, 1, 1],
      ]) {
        const damage = cast(impact, buildup)
        // The buildup override must leave Jane’s own Assault unchanged.
        expect(damage.formula('Jane', 'anomalyDmgInst')).toEqual(
          cast(impact).formula('Jane', 'anomalyDmgInst')
        )
        for (const [name] of luminize)
          expect(
            damage.formula('Remielle', name) / off.formula('Remielle', name),
            name
          ).toBeCloseTo(factor, 6)
      }
    })

    it('takes PEN and AP from buildup but applies ignore effects when Remielle hits', () => {
      const hit = (
        stats: TagMapNodeEntries = [],
        source: TagMapNodeEntries = []
      ) =>
        squad([
          { key: 'Remielle', stats },
          { key: 'Yanagi', stats: source },
        ]).formula('Remielle', 'assist_luminize_dmg')
      const base = hit()
      expect(base).toBeGreaterThan(0)
      for (const buff of [
        ownBuff.combat.pen.add(50),
        ownBuff.combat.pen_.add(0.2),
      ]) {
        expect(hit([buff])).toEqual(base)
        expect(hit([], [buff])).toBeGreaterThan(base)
      }
      for (const buff of [
        ownBuff.combat.defIgn_.add(0.15),
        ownBuff.combat.resIgn_.add(0.1),
      ]) {
        expect(hit([buff])).toBeGreaterThan(base)
        expect(hit([], [buff])).toEqual(base)
      }
      expect(hit([], [ownBuff.combat.anomProf.add(100)])).toBeGreaterThan(base)
    })

    // 3.4 char_Remielle_gen.json, Invitation to Bloom with three Anomaly agents.
    it('stops raising the hit at the 1600 squad ATK cap', () => {
      const hit = (atk: number) =>
        squad([
          {
            key: 'Remielle',
            stats: [ownBuff.initial.atk.add(atk)],
            conds: {
              voidflareContributor: Number(getCharacterMeta('Jane').id),
            },
          },
          { key: 'Jane' },
          { key: 'Yanagi' },
        ]).formula('Remielle', 'assist_luminize_dmg')
      expect(hit(500)).toBeGreaterThan(hit(0))
      expect(hit(4500)).toEqual(hit(4000))
    })

    // 3.4 char_Grace_gen.json, Additional Ability applies to the next Shock.
    // Remielle only activates it from Potential Lv. 1, as an Anomaly Agent.
    it('keeps Grace’s Shock bonus out of Electric Luminize', () => {
      const cast = (exSpecialHit: number) =>
        squad([
          { key: 'Remielle' },
          { key: 'Grace', potential: 1, conds: { exSpecialHit } },
        ])
      const on = cast(1),
        off = cast(0)
      expect(on.formula('Grace', 'anomalyDmgInst')).toBeGreaterThan(
        off.formula('Grace', 'anomalyDmgInst')
      )
      expect(on.formula('Remielle', 'assist_luminize_dmg')).toEqual(
        off.formula('Remielle', 'assist_luminize_dmg')
      )
    })

    it('uses the triggering skill’s DMG Multiplier at level 11 and Refringe once', () => {
      const base = luminizeDmg()
      expect(luminizeDmg({ conds: { refringed: 1 } })).toEqual(base)
      for (const [name, mult] of luminize)
        expect(base[name] / base.assist_luminize_dmg).toBeCloseTo(mult / 3.1)
    })

    // A recorded Physical comparison, not a fully specified build:
    // https://www.reddit.com/r/ZZZ_Discussion/comments/1vbbooc/need_clarification_on_how_voidflares_actually/
    // Dialyn's Refringed Assault and a single Lv.11 Assist at 215 combat AP.
    it('matches the observed Assist to Assault ratio without copying the hit', () => {
      const lineup: SquadMember[] = [{ key: 'Remielle' }, { key: 'Dialyn' }]
      const base = squad(lineup).final('Remielle', 'anomProf')
      const s = squad([
        {
          key: 'Remielle',
          stats: [ownBuff.combat.anomProf.add(215 - base)],
          conds: { refringed: 1, storedVoidflares: stored(1) },
        },
        { key: 'Dialyn' },
      ])
      expect(
        s.formula('Remielle', 'assist_luminize_dmg') /
          s.formula('Dialyn', 'anomalyDmgInst')
      ).toBeCloseTo(26598 / 42780, 5)
    })

    it('is the same without a target, as read by the solver', () => {
      const conds = { [cond.voidflareAnomalyDmg.name]: 10000 }
      const calc = squadCalculator(
        [{ key: 'Remielle', mindscape: 6, conds }, { key: 'Jane' }],
        [enemy.common.res_.lumiflux.add(0.2)]
      )
      for (const [name] of luminize) {
        const formula = read(formulas.Remielle[name].tag as Tag, undefined)
        const ui = calc.withTag({ src: 'Remielle', dst: 'Remielle' })
        const solver = calc.withTag({ src: 'Remielle' })
        expect(ui.compute(formula).val, name).toBeGreaterThan(0)
        expect(solver.compute(formula).val, name).toBeCloseTo(
          ui.compute(formula).val
        )
      }
    })

    /** Conditional value for picking `n` stored Voidflares */
    const stored = (n: number) =>
      (cond.storedVoidflares.list as readonly string[]).indexOf(`${n}`) + 1
    const withStoredValue = (value: number) =>
      luminizeDmg({
        conds: {
          [cond.voidflareAnomalyDmg.name]: 10000,
          [cond.storedVoidflares.name]: value,
        },
      })

    it('can pick 3 stored Voidflares back, the same as an untouched sheet', () => {
      const three = stored(3)
      expect(three).toBeGreaterThan(0)
      const [untouched, picked] = [luminizeDmg(), withStoredValue(three)]
      for (const [name] of luminize)
        expect(picked[name], name).toEqual(untouched[name])
    })

    it('replays as many Voidflares as the sheet shows for each option', () => {
      const one = luminizeDmg()[luminize[0][0]] / 3
      // Unset (0) and each option
      const values = Array.from(
        { length: cond.storedVoidflares.list.length + 1 },
        (_, i) => i
      )
      expect(remielleStoredVoidflares(0)).toEqual(3)
      expect(new Set(values.map(remielleStoredVoidflares))).toEqual(
        new Set([0, 1, 2, 3])
      )
      for (const value of values)
        expect(withStoredValue(value)[luminize[0][0]], `${value}`).toBeCloseTo(
          one * remielleStoredVoidflares(value)
        )
    })

    it('scales with the number of stored Voidflares', () => {
      const three = luminizeDmg()
      const withStored = (n: number) =>
        luminizeDmg({
          conds: {
            [cond.voidflareAnomalyDmg.name]: 10000,
            [cond.storedVoidflares.name]: stored(n),
          },
        })
      const [one, two] = [withStored(1), withStored(2)]
      for (const [name] of luminize) {
        expect(one[name], name).toBeCloseTo(three[name] / 3)
        expect(two[name], name).toBeCloseTo((three[name] * 2) / 3)
      }
    })

    it('returns zero for an empty store and ignores saved damage in a full one', () => {
      const none = withStoredValue(stored(0))
      const legacy = luminizeDmg({ conds: { voidflareAnomalyDmg: 10000 } })
      expect(legacy).toEqual(luminizeDmg())
      for (const [name] of luminize) expect(none[name], name).toEqual(0)
    })

    it("rises with Feathered Fate 4pc's 15% Anomaly Buff multiplier", () => {
      const plain = luminizeDmg()
      // Same final Anomaly Proficiency (400) with and without the set
      const featheredFate = luminizeDmg({
        stats: [
          ...discTagMapNodeEntries({}, { FeatheredFate: 4 }),
          conditionalEntries(
            'FeatheredFate',
            'Remielle',
            null
          )(FeatheredFate.conditionals.entersOrActive.name, 1),
        ],
      })
      for (const [name] of luminize)
        expect(featheredFate[name] / plain[name], name).toBeCloseTo(1.15)
    })

    it('ignores standard CRIT and Remielle’s personal combat ATK and DMG bonuses', () => {
      const plain = luminizeDmg()
      const boosted = luminizeDmg({
        stats: [
          ownBuff.combat.crit_dmg_.add(1),
          ownBuff.combat.atk_.add(1),
          ownBuff.combat.common_dmg_.add(1),
        ],
      })
      for (const [name] of luminize)
        expect(boosted[name], name).toEqual(plain[name])
    })

    it('rises with her Anomaly Proficiency through both the Refringe Coefficient and the multiplier', () => {
      // 500 AP gives 10% Refringe and a 2x Core multiplier. 400 AP gives 8% and 1.8x.
      const dmg = luminizeDmg({ anomProf: 500 })
      const base = luminizeDmg({ anomProf: 400 })
      for (const [name] of luminize)
        expect(dmg[name] / base[name], name).toBeCloseTo(2.2 / 1.944)
    })

    describe('Mindscapes', () => {
      it('M1 ignores 50% more of the enemy RES', () => {
        // RES multiplier 80% at 20% RES -> 130%: × 1.625
        const [m0, m1] = [0, 1].map((mindscape) =>
          luminizeDmg({ mindscape, enemyRes: 0.2 })
        )
        for (const [name] of luminize)
          expect(m1[name] / m0[name], name).toBeCloseTo(1.625)
      })

      it('uses stored Physical RES even at zero RES multiplier, independently of Lumiflux RES', () => {
        const neutral = luminizeDmg()
        const immune = luminizeDmg({ enemyRes: 1 })
        const m1 = luminizeDmg({ mindscape: 1, enemyRes: 1 })
        for (const [name] of luminize) {
          expect(neutral[name], name).toBeGreaterThan(0)
          expect(immune[name], name).toBe(0)
          expect(m1[name], name).toBeCloseTo(neutral[name] / 2)
        }
      })

      it('M4 raises the multiplier by 12%', () => {
        // Same skill levels (13 from M3) and Refringe Coefficient on both
        const [m3, m4] = [3, 4].map((mindscape) => luminizeDmg({ mindscape }))
        for (const [name] of luminize)
          expect(m4[name] / m3[name], name).toBeCloseTo(1.12)
      })

      it("M6 triggers Rainbow's End and Fleeting Grace twice", () => {
        const [m5, m6] = [5, 6].map((mindscape) => luminizeDmg({ mindscape }))
        expect(m6.basic_rainbowsEnd_luminize_dmg).toBeCloseTo(
          2 * m5.basic_rainbowsEnd_luminize_dmg
        )
        expect(m6.basic_fleetingGrace_luminize_dmg).toBeCloseTo(
          2 * m5.basic_fleetingGrace_luminize_dmg
        )
        expect(m6.assist_luminize_dmg).toEqual(m5.assist_luminize_dmg)
        expect(m6.ult_luminize_dmg).toEqual(m5.ult_luminize_dmg)
      })
    })
  })

  describe('Special Voidflare Luminize', () => {
    const cond = Remielle.conditionals
    const special = [
      'assist_specialLuminize_dmg',
      'ult_specialLuminize_dmg',
      'basic_rainbowsEnd_specialLuminize_dmg',
      'basic_fleetingGrace_specialLuminize_dmg',
    ] as const satisfies readonly RemielleFormula[]

    // v3.4 char_Phoenix_gen.json (Core F and Krampus Ace) and
    // char_Jane_gen.json (Gnawed applies to Assault only).
    it('uses only Sear for Special Luminize CRIT, even with Jane next', () => {
      const damage = (mode: CritMode, sear: number, gnawed = 0) =>
        squad(
          [
            {
              key: 'Remielle',
              mindscape: 1,
              stats: [
                ownBuff.combat.crit_.add(1),
                ownBuff.combat.crit_dmg_.add(1),
              ],
            },
            { key: 'Jane', conds: { [Jane.conditionals.gnawed.name]: gnawed } },
            {
              key: 'Phoenix',
              conds: { [Phoenix.conditionals.sear.name]: sear },
            },
          ],
          [],
          mode
        )
      const plain = damage('nonCrit', 0)
      for (const [mode, factor] of [
        ['avg', 1.12],
        ['crit', 1.4],
        ['nonCrit', 1],
      ] as const) {
        const off = damage(mode, 0, 1)
        const on = damage(mode, 1, 1)
        for (const name of special) {
          const base = plain.formula('Remielle', name)
          expect(base).toBeGreaterThan(0)
          expect(off.formula('Remielle', name), name).toEqual(base)
          expect(on.formula('Remielle', name) / base, name).toBeCloseTo(
            factor,
            6
          )
        }
      }
    })

    /**
     * Each Special Voidflare Luminize formula, with Remielle and two Anomaly
     * teammates (3 Anomaly agents) and her final ATK, Anomaly Proficiency and
     * PEN raised to the given values by combat buffs
     */
    function specialDmg({
      atk = 5488,
      anomProf = 448,
      pen = 27,
      mindscape = 1,
      skillLevel = 12,
      conds = {},
      stats = [],
      extra = [],
    }: {
      atk?: number
      anomProf?: number
      pen?: number
      mindscape?: number
      /** Basic Attack, Assist and Chain Attack level */
      skillLevel?: number
      conds?: Record<string, number>
      stats?: TagMapNodeEntries
      /** Entries outside any member, e.g. enemy stats */
      extra?: TagMapNodeEntries
    } = {}) {
      const members = (raise: TagMapNodeEntries) =>
        squad(
          [
            {
              key: 'Remielle',
              mindscape,
              skills: {
                basic: skillLevel,
                assist: skillLevel,
                chain: skillLevel,
              },
              conds,
              stats: [...stats, ...raise],
            },
            { key: 'Yanagi' },
            { key: 'Jane' },
          ],
          extra
        )
      const base = members([])
      const s = members([
        ownBuff.combat.atk.add(atk - base.final('Remielle', 'atk')),
        ownBuff.combat.anomProf.add(
          anomProf - base.final('Remielle', 'anomProf')
        ),
        ownBuff.combat.pen.add(pen - base.final('Remielle', 'pen')),
      ])
      return Object.fromEntries(
        special.map((name) => [name, s.formula('Remielle', name)])
      ) as Record<(typeof special)[number], number>
    }

    // The in-game test of https://codecc2.github.io/Remielle-Cal-DMG/: 5,488
    // ATK, 448 AP, 27 PEN, Lv. 60, Rainbow's End Lv. 12, 3 Anomaly agents,
    // an enemy with 857.5 DEF and no RES, one hit per Special Voidflare.
    // At M4, M3 raises the skill to Lv. 14. Recorded 452,110 per hit:
    // https://codecc2.github.io/Remielle-Cal-DMG/remielle-test-m4.png
    const testEnemy = [enemy.common.def.add(857.5 - 953)]
    it.each([
      [1, 325244],
      [2, 379925],
      [4, 452110],
    ])("matches the in-game Rainbow's End hit at M%i", (mindscape, inGame) => {
      const dmg = specialDmg({ mindscape, extra: testEnemy })
      const perHit = dmg.basic_rainbowsEnd_specialLuminize_dmg / 3
      // The game rounds up; allow 0.01% as 857.5 DEF is rounded
      expect(Math.abs(perHit / inGame - 1)).toBeLessThan(1e-4)
    })

    it('is ATK × AP / 100 × Anomaly Level multiplier × (1 + 2.5% × level) × (1 + Refringe Coefficient) × Luminize multiplier × RES × DEF', () => {
      const dmg = specialDmg({ extra: testEnemy })
      // Refringe Coefficient: 448 × 0.02% + 10%. Luminize multiplier: skill ×
      // (1 + 0.2% × 448). RES: 100% + M1's 50%. DEF: 794 / (794 + 857.5 - 27)
      const strength = 5488 * 4.48 * 2 * 2.5 * (1 + 0.0896 + 0.1)
      const rest = (1 + 0.002 * 448) * 1.5 * (794 / (794 + 830.5))
      const mults = {
        assist_specialLuminize_dmg: 3.2,
        ult_specialLuminize_dmg: 3.36,
        basic_rainbowsEnd_specialLuminize_dmg: 1.6,
        basic_fleetingGrace_specialLuminize_dmg: 3.2,
      }
      for (const name of special)
        expect(
          dmg[name] / (3 * strength * rest * mults[name]),
          name
        ).toBeCloseTo(1)
    })

    it('uses the next agent’s RES with M1 ignore on the sheet and in Optimize', () => {
      const remielle = { key: 'Remielle', mindscape: 6 } as const
      const jane = { key: 'Jane' } as const
      const yanagi = { key: 'Yanagi' } as const
      const baseline = squad([remielle, jane, yanagi])
      // Physical RES cancels the normal multiplier. Electric cancels even M1.
      for (const [members, ratio] of [
        [[remielle, jane, yanagi], 1 / 3],
        [[jane, yanagi, remielle], 1 / 3],
        [[remielle, yanagi, jane], 0],
      ] as const) {
        const calc = squadCalculator(members, [
          enemy.common.res_.physical.add(1),
          enemy.common.res_.electric.add(1.5),
          enemy.common.res_.lumiflux.add(0.2),
        ])
        const ui = calc.withTag({ src: 'Remielle', dst: 'Remielle' })
        for (const name of special) {
          const formula = read(formulas.Remielle[name].tag as Tag, undefined)
          const [optimized] = detach(
            [read({ ...formula.tag, src: 'Remielle' })],
            calc,
            () => undefined
          )
          const plain = baseline.formula('Remielle', name)
          expect(plain).toBeGreaterThan(0)
          expect(ui.compute(formula).val / plain, name).toBeCloseTo(ratio, 6)
          expect(calc.compute(optimized).val / plain, name).toBeCloseTo(
            ratio,
            6
          )
        }
      }
    })

    it('is 0 below Mindscape 1', () => {
      const dmg = specialDmg({ mindscape: 0 })
      for (const name of special) expect(dmg[name], name).toEqual(0)
    })

    it('counts Special Voidflares independently of ordinary Voidflares', () => {
      const one =
        (cond.storedVoidflares.list as readonly string[]).indexOf('1') + 1
      const three = specialDmg()
      expect(specialDmg({ conds: { storedVoidflares: one } })).toEqual(three)
      const single = specialDmg({ conds: { storedSpecialVoidflares: one } })
      for (const name of special)
        expect(single[name], name).toBeCloseTo(three[name] / 3)
    })

    it('uses the level bonus in place of DMG% and Radiant Turn on M6 fourth-hit stores', () => {
      const conds = { m6SpecialVoidflares: 1 }
      const plain = specialDmg({ mindscape: 6, conds })
      const boosted = specialDmg({
        mindscape: 6,
        stats: [ownBuff.combat.common_dmg_.add(1)],
        conds: { ...conds, phaseFlow: 2 },
      })
      for (const name of special) {
        expect(plain[name]).toBeGreaterThan(0)
        expect(boosted[name], name).toEqual(plain[name])
      }
    })

    it("rises with Feathered Fate 4pc's 15% Anomaly Buff multiplier", () => {
      const plain = specialDmg()
      const featheredFate = specialDmg({
        stats: [
          ...discTagMapNodeEntries({}, { FeatheredFate: 4 }),
          conditionalEntries(
            'FeatheredFate',
            'Remielle',
            null
          )(FeatheredFate.conditionals.entersOrActive.name, 1),
        ],
      })
      for (const name of special)
        expect(featheredFate[name] / plain[name], name).toBeCloseTo(1.15)
    })

    // v3.4 wengine_OdeOfResurrectedWings_gen.json, phase 1. Hold ATK and
    // AP fixed to isolate the wearer's Anomaly bonus from squad DMG%.
    it("applies Ode's 20% Anomaly bonus once to every Special target", () => {
      const key = 'OdeOfResurrectedWings'
      const [off, on] = [0, 1].map((active) =>
        specialDmg({
          stats: [
            ...wengineTagMapNodeEntries({
              key,
              level: 60,
              modification: 5,
              phase: 1,
            }),
            conditionalEntries(
              key,
              'Remielle',
              null
            )(
              OdeOfResurrectedWings.conditionals.refringeTriggered.name,
              active
            ),
            conditionalEntries(
              key,
              'Remielle',
              null
            )('luminizeBuildup', active ? 1 : 2),
          ],
        })
      )
      for (const name of special)
        expect(on[name] / off[name], name).toBeCloseTo(1.2, 6)
    })

    it.each(prismaticWindows)("M2's DEF ignore applies %s", (_, window) => {
      const [off, on] = [0, window].map((prismatic) =>
        specialDmg({
          mindscape: 2,
          conds: { [cond.prismatic.name]: prismatic },
          extra: testEnemy,
        })
      )
      // DEF 857.5 × 85% - 27 PEN
      const ratio = (794 + 830.5) / (794 + 857.5 * 0.85 - 27)
      for (const name of special)
        expect(on[name] / off[name], name).toBeCloseTo(ratio)
    })

    it('M4 raises the multiplier by 12%', () => {
      const [m3, m4] = [3, 4].map((mindscape) => specialDmg({ mindscape }))
      for (const name of special)
        expect(m4[name] / m3[name], name).toBeCloseTo(1.12)
    })

    // 3.4 char_Remielle_gen.json, Core F and M4. The second set is a
    // separate cast (https://codecc2.github.io/Remielle-Cal-DMG/).
    it('refills once to full after consuming the entry store before Phase Flow', () => {
      const entry = specialDmg({ mindscape: 4 })
      const refill = { m6SpecialVoidflares: 2, storedSpecialVoidflares: 4 }
      expect(specialDmg({ mindscape: 4, conds: refill })).toEqual(entry)
      for (const [mindscape, conds] of [
        [3, { m6SpecialVoidflares: 2 }],
        [4, { m6SpecialVoidflares: 3 }],
        [4, { m6SpecialVoidflares: 2, phaseFlow: 1 }],
        [4, { m6SpecialVoidflares: 2, phaseFlow: 2 }],
      ] as const) {
        const dmg = specialDmg({ mindscape, conds })
        for (const name of special) expect(dmg[name], name).toEqual(0)
      }
    })

    it('lists only available Special stores and clears them in Phase Flow', () => {
      function listed(mindscape: number, source: number, phaseFlow = 0) {
        const calc = squadCalculator([
          {
            key: 'Remielle',
            mindscape,
            conds: { m6SpecialVoidflares: source, phaseFlow },
          },
          { key: 'Yanagi' },
          { key: 'Jane' },
        ]).withTag({ src: 'Remielle', dst: 'Remielle' })
        return calc
          .listFormulas(own.listing.formulas)
          .filter(({ tag }) => tag.name?.endsWith('_specialLuminize_dmg'))
          .map(({ tag }) => tag.name)
      }
      for (const [mindscape, source] of [
        [1, 0],
        [4, 2],
        [6, 1],
      ]) {
        expect(new Set(listed(mindscape, source))).toEqual(new Set(special))
        expect(listed(mindscape - 1, source)).toEqual([])
        expect(listed(mindscape, source, 1)).toEqual([])
      }
      expect(listed(6, 3)).toEqual([])
      expect(listed(1, 0, 2)).toEqual([])
      expect(new Set(listed(6, 1, 2))).toEqual(new Set(special))
    })

    it("M6 triggers Rainbow's End and Fleeting Grace twice", () => {
      const [m5, m6] = [5, 6].map((mindscape) => specialDmg({ mindscape }))
      expect(m6.basic_rainbowsEnd_specialLuminize_dmg).toBeCloseTo(
        2 * m5.basic_rainbowsEnd_specialLuminize_dmg
      )
      expect(m6.basic_fleetingGrace_specialLuminize_dmg).toBeCloseTo(
        2 * m5.basic_fleetingGrace_specialLuminize_dmg
      )
      expect(m6.assist_specialLuminize_dmg).toEqual(
        m5.assist_specialLuminize_dmg
      )
      expect(m6.ult_specialLuminize_dmg).toEqual(m5.ult_specialLuminize_dmg)
    })

    it('M6 Special Voidflares from the 4th Basic Attack hit deal 25%', () => {
      const on = { [cond.m6SpecialVoidflares.name]: 1 }
      const [m6, m6basic4, m5basic4] = [
        specialDmg({ mindscape: 6 }),
        specialDmg({ mindscape: 6, conds: on }),
        specialDmg({ mindscape: 5, conds: on }),
      ]
      for (const name of special) {
        expect(m6basic4[name] / m6[name], name).toBeCloseTo(0.25)
        // A saved fourth-hit selection cannot silently become entry damage.
        expect(m5basic4[name], name).toEqual(0)
      }
    })
  })

  // #264: one store of up to 3 Voidflares keeps the most recent, so ordinary
  // Voidflares push out the older Special ones.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L736-L748
  describe('full-store Luminize', () => {
    const cond = Remielle.conditionals
    /** Each skill's full-store target with its ordinary-only and Special-only targets */
    const skills = [
      [
        'assist_fullStoreLuminize_dmg',
        'assist_luminize_dmg',
        'assist_specialLuminize_dmg',
      ],
      [
        'ult_fullStoreLuminize_dmg',
        'ult_luminize_dmg',
        'ult_specialLuminize_dmg',
      ],
      [
        'basic_rainbowsEnd_fullStoreLuminize_dmg',
        'basic_rainbowsEnd_luminize_dmg',
        'basic_rainbowsEnd_specialLuminize_dmg',
      ],
      [
        'basic_fleetingGrace_fullStoreLuminize_dmg',
        'basic_fleetingGrace_luminize_dmg',
        'basic_fleetingGrace_specialLuminize_dmg',
      ],
    ] as const satisfies readonly (readonly [
      RemielleFormula,
      RemielleFormula,
      RemielleFormula,
    ])[]
    const jane = Number(getCharacterMeta('Jane').id)
    /** Conditional value for `n` stored Voidflares of either kind */
    const stored = (n: number) =>
      (cond.storedVoidflares.list as readonly string[]).indexOf(`${n}`) + 1
    const sources = { entry: 0, fourthHit: 1, refill: 2, spent: 3 } as const

    /**
     * Remielle with Jane as the ordinary source and next squad member
     * (Physical Special Voidflares), and Yanagi as a second possible source
     */
    function cast({
      mindscape = 1,
      ordinary,
      special,
      source = 'entry',
      conds = {},
    }: {
      mindscape?: number
      /** Saved ordinary count, unset when omitted */
      ordinary?: number
      /** Saved Special count, unset when omitted */
      special?: number
      source?: keyof typeof sources
      conds?: Record<string, number>
    } = {}) {
      const s = squad(
        [
          {
            key: 'Remielle',
            mindscape,
            conds: {
              voidflareContributor: jane,
              m6SpecialVoidflares: sources[source],
              ...(ordinary === undefined
                ? {}
                : { storedVoidflares: stored(ordinary) }),
              ...(special === undefined
                ? {}
                : { storedSpecialVoidflares: stored(special) }),
              ...conds,
            },
          },
          { key: 'Jane' },
          { key: 'Yanagi' },
        ],
        [
          enemy.common.res_.physical.add(0.2),
          enemy.common.res_.electric.add(0.1),
        ]
      )
      const listing = s.calc
        .withTag({ src: 'Remielle', dst: 'Remielle' })
        .listFormulas(own.listing.formulas)
      return {
        dmg: (name: RemielleFormula) => s.formula('Remielle', name),
        listed: (name: RemielleFormula) =>
          listing.some(({ tag }) => tag.name === name),
      }
    }
    /** Ordinary-only hits of `n` ordinary Voidflares */
    const ordinaryOnly = (n: number, args: Parameters<typeof cast>[0] = {}) =>
      cast({ ...args, ordinary: n })
    /** Special-only hits of `n` Special Voidflares */
    const specialOnly = (n: number, args: Parameters<typeof cast>[0] = {}) =>
      cast({ ...args, special: n })

    it.each([
      ['3 ordinary', undefined, 3, 0],
      ['2 Special + 1 ordinary', 1, 1, 2],
      ['1 Special + 2 ordinary', 2, 2, 1],
      ['3 Special', 0, 0, 3],
    ] as const)(
      'adds up both kinds in a store of %s',
      (_, savedOrdinary, ordinary, special) => {
        const store = cast({ ordinary: savedOrdinary })
        const o = ordinaryOnly(ordinary)
        const sp = specialOnly(special)
        for (const [full, ord, spec] of skills) {
          if (ordinary) expect(o.dmg(ord), ord).toBeGreaterThan(0)
          if (special) expect(sp.dmg(spec), spec).toBeGreaterThan(0)
          expect(store.listed(full), full).toBe(true)
          expect(store.dmg(full), full).toBeCloseTo(
            (ordinary ? o.dmg(ord) : 0) + (special ? sp.dmg(spec) : 0),
            6
          )
        }
      }
    )

    it('deals zero from an empty store and still lists it', () => {
      const empty = cast({ ordinary: 0, special: 0 })
      for (const [full] of skills) {
        expect(empty.listed(full), full).toBe(true)
        expect(empty.dmg(full), full).toBe(0)
      }
    })

    it('pushes out Special Voidflares first when the saved counts exceed 3', () => {
      for (const [ordinary, special, keptSpecial] of [
        [2, 3, 1],
        [1, 3, 2],
        [3, 2, 0],
        [2, 2, 1],
      ]) {
        const store = cast({ ordinary, special })
        const o = ordinaryOnly(ordinary)
        const sp = specialOnly(keptSpecial)
        for (const [full, ord, spec] of skills)
          expect(store.dmg(full), `${ordinary}+${special} ${full}`).toBeCloseTo(
            o.dmg(ord) + (keptSpecial ? sp.dmg(spec) : 0),
            6
          )
      }
    })

    it('holds 3 ordinary Voidflares while both counts are unset', () => {
      const untouched = cast()
      const ordinary = ordinaryOnly(3)
      for (const [full, ord] of skills) {
        expect(untouched.dmg(full), full).toBeGreaterThan(0)
        expect(untouched.dmg(full), full).toBeCloseTo(ordinary.dmg(ord), 6)
      }
    })

    // M6 per-Voidflare ratio:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_04.json#L94-L104
    it('M6 doubles both kinds and keeps the 25% share of 4th-hit Special Voidflares', () => {
      const [m5, m6] = [5, 6].map((mindscape) =>
        cast({ mindscape, ordinary: 1 })
      )
      for (const [full] of skills.slice(2))
        expect(m6.dmg(full) / m5.dmg(full), full).toBeCloseTo(2, 6)
      for (const [full] of skills.slice(0, 2))
        expect(m6.dmg(full), full).toEqual(m5.dmg(full))
      const fourthHit = { mindscape: 6, source: 'fourthHit' } as const
      const store = cast({ ...fourthHit, ordinary: 1 })
      const entryStore = cast({ mindscape: 6, ordinary: 1 })
      const o = ordinaryOnly(1, { mindscape: 6 })
      const sp = specialOnly(2, fourthHit)
      const entry = specialOnly(2, { mindscape: 6 })
      for (const [full, ord, spec] of skills) {
        expect(sp.dmg(spec) / entry.dmg(spec), spec).toBeCloseTo(0.25, 6)
        expect(store.dmg(full), full).toBeCloseTo(o.dmg(ord) + sp.dmg(spec), 6)
        expect(store.dmg(full), full).toBeLessThan(entryStore.dmg(full))
      }
    })

    // Refill on an empty store:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L425-L435
    it('mixes a refill store like the entry store', () => {
      for (const special of [undefined, 0, 1]) {
        const refill = cast({
          mindscape: 4,
          ordinary: 1,
          special,
          source: 'refill',
        })
        const entry = cast({ mindscape: 4, ordinary: 1 })
        for (const [full] of skills) {
          expect(refill.listed(full), full).toBe(true)
          expect(refill.dmg(full), `${special} ${full}`).toBeCloseTo(
            entry.dmg(full),
            6
          )
        }
      }
      const spent = cast({ mindscape: 4, ordinary: 1, source: 'spent' })
      const ordinary = ordinaryOnly(1, { mindscape: 4 })
      for (const [full, ord] of skills)
        expect(spent.dmg(full), full).toBeCloseTo(ordinary.dmg(ord), 6)
    })

    it('clears the full store in Phase Flow where it clears the Special one', () => {
      for (const [mindscape, source, phaseFlow, cleared] of [
        [1, 'entry', 1, true],
        [1, 'entry', 2, true],
        [4, 'refill', 1, true],
        [6, 'fourthHit', 1, true],
        [6, 'fourthHit', 2, false],
      ] as const) {
        const args = { mindscape, source, conds: { phaseFlow } }
        const store = cast({ ...args, ordinary: 1 })
        const special = specialOnly(2, args)
        for (const [full, , spec] of skills) {
          const label = `M${mindscape} ${source} ${phaseFlow} ${full}`
          expect(special.listed(spec), label).toBe(!cleared)
          expect(store.listed(full), label).toBe(!cleared)
          if (cleared) expect(store.dmg(full), label).toBe(0)
          else expect(store.dmg(full), label).toBeGreaterThan(0)
        }
        // No Special Voidflare is left for Phase Flow to clear
        const ordinary = cast({ ...args, ordinary: 3 })
        const plain = ordinaryOnly(3, args)
        for (const [full, ord] of skills) {
          expect(ordinary.listed(full), full).toBe(true)
          expect(ordinary.dmg(full), full).toBeCloseTo(plain.dmg(ord), 6)
        }
      }
    })

    it('withholds the full store for a missing contributor only while it holds ordinary Voidflares', () => {
      // Jane and Yanagi can both build an Anomaly, so nothing is inferred
      const conds = { voidflareContributor: 0 }
      const mixed = cast({ ordinary: 1, conds })
      const special = cast({ ordinary: 0, conds })
      const sp = specialOnly(3)
      for (const [full, ord, spec] of skills) {
        expect(mixed.listed(ord), ord).toBe(false)
        expect(mixed.listed(full), full).toBe(false)
        expect(mixed.dmg(full), full).toBe(0)
        expect(special.listed(full), full).toBe(true)
        expect(special.dmg(full), full).toBeCloseTo(sp.dmg(spec), 6)
      }
    })

    it('equals the ordinary target below M1', () => {
      for (const ordinary of [undefined, 0, 1, 2]) {
        const store = cast({ mindscape: 0, ordinary })
        for (const [full, ord] of skills) {
          expect(store.listed(full), full).toBe(store.listed(ord))
          expect(store.dmg(full), `${ordinary} ${full}`).toEqual(store.dmg(ord))
        }
      }
    })

    it('stays finite for every saved count and source', () => {
      const values = Array.from(
        { length: cond.storedVoidflares.list.length + 1 },
        (_, i) => i
      )
      for (const source of Object.keys(sources) as (keyof typeof sources)[])
        for (const storedVoidflares of values)
          for (const storedSpecialVoidflares of values) {
            const store = cast({
              mindscape: 6,
              source,
              conds: { storedVoidflares, storedSpecialVoidflares },
            })
            for (const [full] of skills) {
              const dmg = store.dmg(full)
              expect(Number.isFinite(dmg), `${source} ${full}`).toBe(true)
              expect(dmg).toBeGreaterThanOrEqual(0)
            }
          }
    })
  })

  describe('squad buffs', () => {
    const phaseFlowOn = { [Remielle.conditionals.phaseFlow.name]: 1 }
    // Yanagi and Jane are Anomaly; Anby is Stun, Ellen is Attack
    const withMates = (
      remielle: Omit<SquadMember, 'key'>,
      mates: readonly CharacterKey[]
    ) =>
      squad([
        { key: 'Remielle', ...remielle },
        ...mates.map((key) => ({ key })),
      ])

    describe('Radiant Turn', () => {
      it('raises every squad member’s DMG by 1.5% per Special Attack level in Phase Flow', () => {
        const on = withMates({ skills: { special: 16 }, conds: phaseFlowOn }, [
          'Anby',
          'Ellen',
        ])
        for (const key of ['Remielle', 'Anby', 'Ellen'] as const)
          expect(on.final(key, 'common_dmg_'), key).toBeCloseTo(0.24)
      })

      // ZZZ 3.4, #172 [B], Radiant Turn, Invitation to Bloom and Naive Oath.
      it('keeps only Radiant Turn for 60s from the latest Phase Flow entry', () => {
        const cast = (phaseFlow: number, mindscape = 1) =>
          withMates(
            { mindscape, skills: { special: 16 }, conds: { phaseFlow } },
            ['Yanagi', 'Anby']
          )
        const active = cast(1)
        const lingering = cast(2)
        const expired = cast(0)
        for (const key of ['Remielle', 'Yanagi', 'Anby'] as const) {
          expect(lingering.final(key, 'common_dmg_'), key).toBeCloseTo(0.24)
          expect(expired.final(key, 'common_dmg_'), key).toBe(0)
        }
        expect(active.final('Remielle', 'dazeInc_')).toBeGreaterThan(
          lingering.final('Remielle', 'dazeInc_')
        )
        expect(lingering.final('Remielle', 'dazeInc_')).toEqual(
          expired.final('Remielle', 'dazeInc_')
        )
        const m0 = cast(2, 0)
        for (const key of ['Yanagi', 'Anby'] as const) {
          expect(active.formula(key, 'anomalyDmgInst')).toBeGreaterThan(
            lingering.formula(key, 'anomalyDmgInst')
          )
          expect(lingering.formula(key, 'anomalyDmgInst')).toEqual(
            m0.formula(key, 'anomalyDmgInst')
          )
        }
      })

      it('gives no DMG before the first Phase Flow entry', () => {
        const off = withMates({ skills: { special: 16 } }, ['Anby', 'Ellen'])
        for (const key of ['Remielle', 'Anby', 'Ellen'] as const)
          expect(off.final(key, 'common_dmg_'), key).toEqual(0)
      })
    })

    describe('Invitation to Bloom', () => {
      // Remielle is the only Covenant of Dayat agent: fake a teammate's faction
      const dayatAnby: SquadMember = {
        key: 'Anby',
        stats: [ownBuff.common.count.withFaction('CovenantOfDayat').add(1)],
      }
      const tiers = [
        ['3 Anomaly agents', [{ key: 'Yanagi' }, { key: 'Jane' }], 0.4],
        ['2 Anomaly agents', [{ key: 'Yanagi' }, { key: 'Anby' }], 0.12],
        ['1 Anomaly agent and a Covenant of Dayat teammate', [dayatAnby], 0.06],
      ] as const
      /** Gained ATK: against the squad without Remielle, or for her, a squad that misses the condition */
      const atkGain = (
        mates: readonly SquadMember[],
        key: CharacterKey,
        remielle: Omit<SquadMember, 'key'> = {}
      ) => {
        const full = squad([{ key: 'Remielle', ...remielle }, ...mates])
        const base =
          key === 'Remielle'
            ? squad([
                { key: 'Remielle', ...remielle },
                { key: 'Anby' },
                { key: 'Ellen' },
              ])
            : squad(mates)
        return full.final(key, 'atk') - base.final(key, 'atk')
      }

      it.each(tiers)(
        'gives every squad member ATK by her initial ATK with %s',
        (_, mates, share) => {
          const initialAtk = squad([{ key: 'Remielle' }]).initial(
            'Remielle',
            'atk'
          )
          for (const { key } of [{ key: 'Remielle' as const }, ...mates])
            expect(atkGain(mates, key), key).toBeCloseTo(share * initialAtk)
        }
      )

      it('caps the ATK at 1,600', () => {
        const strong = { stats: [ownBuff.initial.atk.add(4000)] }
        for (const key of ['Remielle', 'Yanagi', 'Jane'] as const)
          expect(
            atkGain([{ key: 'Yanagi' }, { key: 'Jane' }], key, strong),
            key
          ).toBeCloseTo(1600)
      })

      it.each([
        ['3 Anomaly agents', [{ key: 'Yanagi' }, { key: 'Jane' }], 0.35],
        ['2 Anomaly agents', [{ key: 'Yanagi' }, { key: 'Anby' }], 0.12],
        ['1 Anomaly agent and a Covenant of Dayat teammate', [dayatAnby], 0.06],
      ] as const)(
        'raises only Remielle’s Daze in Phase Flow with %s',
        (_, mates, daze) => {
          const on = squad([{ key: 'Remielle', conds: phaseFlowOn }, ...mates])
          const off = squad([{ key: 'Remielle' }, ...mates])
          expect(
            on.final('Remielle', 'dazeInc_') - off.final('Remielle', 'dazeInc_')
          ).toBeCloseTo(daze)
          for (const { key } of mates)
            expect(on.final(key, 'dazeInc_'), key).toEqual(
              off.final(key, 'dazeInc_')
            )
        }
      )

      it.each(prismaticWindows)(
        'raises the squad’s Anomaly Buildup Rate by 15% %s',
        (_, prismatic) => {
          for (const [, mates] of tiers) {
            const on = squad([
              { key: 'Remielle', conds: { prismatic } },
              ...mates,
            ])
            const off = squad([{ key: 'Remielle' }, ...mates])
            for (const { key } of [{ key: 'Remielle' as const }, ...mates])
              expect(
                on.final(key, 'anomBuildup_') - off.final(key, 'anomBuildup_'),
                key
              ).toBeCloseTo(0.15)
          }
        }
      )

      it.each(prismaticWindows)(
        'gives nothing without another Anomaly or Covenant of Dayat squad member %s',
        (_, prismatic) => {
          const mates = [{ key: 'Anby' }, { key: 'Ellen' }] as const
          const withRemielle = squad([
            { key: 'Remielle', conds: { ...phaseFlowOn, prismatic } },
            ...mates,
          ])
          const alone = squad([{ key: 'Remielle' }])
          const without = squad(mates)
          for (const { key } of mates)
            for (const stat of ['atk', 'dazeInc_', 'anomBuildup_'] as const)
              expect(withRemielle.final(key, stat), `${key} ${stat}`).toEqual(
                without.final(key, stat)
              )
          // Alone she misses the condition too
          for (const stat of ['atk', 'dazeInc_', 'anomBuildup_'] as const)
            expect(withRemielle.final('Remielle', stat), stat).toEqual(
              alone.final('Remielle', stat)
            )
        }
      )
    })
  })

  describe('Mindscapes', () => {
    const phaseFlowOn = { [Remielle.conditionals.phaseFlow.name]: 1 }
    // Yanagi is Anomaly, Anby is Stun
    const withMates = (
      mindscape: number,
      conds: Record<string, number>,
      mateStats: TagMapNodeEntries = []
    ) =>
      squad([
        { key: 'Remielle', mindscape, conds },
        { key: 'Yanagi', stats: mateStats },
        { key: 'Anby', stats: mateStats },
      ])

    describe('M1: Attribute Anomaly DMG in Phase Flow', () => {
      const plus10 = [...ownBuff.combat.buff_.addWithDmgType('anomaly', 0.1)]

      it("raises every other squad member's Attribute Anomaly DMG by 10%", () => {
        for (const mate of ['Yanagi', 'Anby'] as const) {
          const withPhoenix = (mindscape: number, stats: TagMapNodeEntries) =>
            squad([
              { key: 'Remielle', mindscape, conds: phaseFlowOn },
              { key: mate, stats },
              { key: 'Phoenix', conds: { basicAbloom: 1 } },
            ]).calc
          const [m1, m0, base] = [
            withPhoenix(1, []),
            withPhoenix(0, plus10),
            withPhoenix(0, []),
          ]
          for (const name of ['anomalyDmgInst', 'basicAbloomDmg']) {
            const raised = listedTargetValue(m1, mate, name)
            expect(raised, `${mate} ${name}`).toBeCloseTo(
              listedTargetValue(m0, mate, name)
            )
            expect(raised, `${mate} ${name}`).toBeGreaterThan(
              listedTargetValue(base, mate, name)
            )
          }
        }
      })

      // 3.4 char_Remielle_gen.json:285 and char_Velina_gen.json:245–246.
      // Phase Flow adds 10% to the 10% already granted by Tea Party.
      it('raises Vortex through its Wind owner and leaves Disorder and standard DMG unchanged', () => {
        const [m1, m0] = [1, 0].map((mindscape) =>
          squad([
            { key: 'Remielle', mindscape, conds: phaseFlowOn },
            { key: 'Yanagi' },
            { key: 'Velina' },
          ])
        )
        const hit = 'vortexDmgInst_electric'
        const base = m0.formula('Yanagi', hit)
        expect(base).toBeGreaterThan(0)
        expect(m1.formula('Yanagi', hit) / base).toBeCloseTo(1.2 / 1.1, 8)
        expect(m1.formula('Velina', hit)).toBe(m1.formula('Yanagi', hit))
        for (const name of [
          'disorderDmgInst_electric',
          'standardDmgInst',
        ] as const)
          expect(m1.formula('Yanagi', name), name).toEqual(
            m0.formula('Yanagi', name)
          )
      })

      it('gives Remielle nothing', () => {
        const [m1, m0] = [withMates(1, phaseFlowOn), withMates(0, phaseFlowOn)]
        const anomalyBuff = (s: typeof m1) =>
          s.calc
            .withTag({ src: 'Remielle', dst: 'Remielle' })
            .compute(own.final.buff_.withTag({ damageType1: 'anomaly' })).val
        expect(anomalyBuff(m1)).toEqual(0)
        // M1's Luminize RES ignore (#84) and Special Voidflares (#81) are
        // separate effects
        for (const name of Object.keys(formulas.Remielle).filter(
          (name) => !/luminize/i.test(name)
        ) as RemielleFormula[])
          expect(m1.formula('Remielle', name), name).toEqual(
            m0.formula('Remielle', name)
          )
      })

      it('changes nothing at Mindscape 0 or outside Phase Flow', () => {
        const m0 = withMates(0, phaseFlowOn)
        const buff = m0.calc
          .withTag({ src: 'Remielle', dst: 'Remielle' })
          .compute(read(Remielle.buffs.m1_anomaly_dmg_.tag, undefined)).val
        expect(buff).toEqual(0)
        const [m1Off, m0Off] = [withMates(1, {}), withMates(0, {})]
        for (const mate of ['Yanagi', 'Anby'] as const)
          expect(m1Off.formula(mate, 'anomalyDmgInst'), mate).toEqual(
            m0Off.formula(mate, 'anomalyDmgInst')
          )
      })
    })

    describe.each(prismaticWindows)('M2 DEF ignore %s', (_, prismatic) => {
      const prismaticOn = { prismatic }
      // Like Jane's M2: the anomaly damage type only
      const defIgn15 = [
        ...ownBuff.combat.defIgn_.addWithDmgType('anomaly', 0.15),
      ]
      // M1 leaves teammates alone without Phase Flow
      const [m2, m1] = [withMates(2, prismaticOn), withMates(1, prismaticOn)]

      it("makes an Anomaly teammate's Anomaly DMG ignore 15% of the target's DEF", () => {
        const reference = withMates(1, prismaticOn, defIgn15)
        expect(m2.formula('Yanagi', 'anomalyDmgInst')).toBeGreaterThan(
          m1.formula('Yanagi', 'anomalyDmgInst')
        )
        expect(m2.formula('Yanagi', 'anomalyDmgInst')).toBeCloseTo(
          reference.formula('Yanagi', 'anomalyDmgInst')
        )
      })

      it('applies to Remielle, an Anomaly agent', () => {
        const defIgn = (s: typeof m2) =>
          s.calc
            .withTag({ src: 'Remielle', dst: 'Remielle' })
            .compute(own.final.defIgn_.withTag({ damageType1: 'anomaly' })).val
        expect(defIgn(m2) - defIgn(m1)).toBeCloseTo(0.15)
      })

      it("leaves a non-Anomaly teammate's Anomaly DMG and every standard hit unchanged", () => {
        expect(m2.formula('Anby', 'anomalyDmgInst')).toEqual(
          m1.formula('Anby', 'anomalyDmgInst')
        )
        for (const key of ['Remielle', 'Yanagi', 'Anby'] as const)
          for (const name of Object.keys(formulas[key]).filter((name) =>
            name.includes('standardDmg')
          ))
            expect(
              m2.formula(key, name as 'standardDmgInst'),
              `${key} ${name}`
            ).toEqual(m1.formula(key, name as 'standardDmgInst'))
      })

      it('changes nothing below Mindscape 2 or once the buff expires', () => {
        const [m2Off, m1Off] = [withMates(2, {}), withMates(1, {})]
        expect(m1.formula('Yanagi', 'anomalyDmgInst')).toEqual(
          m1Off.formula('Yanagi', 'anomalyDmgInst')
        )
        expect(m2Off.formula('Yanagi', 'anomalyDmgInst')).toEqual(
          m1Off.formula('Yanagi', 'anomalyDmgInst')
        )
      })
    })
  })
})

describe('Vivian', () => {
  type VivianFormula = keyof (typeof formulas)['Vivian'] & string
  const formulaName = (hit: string, q = 'standardDmg') =>
    `${hit}:${q}` as VivianFormula
  // EX Special Attacks of her enhanced kit, from Potential Lv. 1
  const plunge = 'EXSpecialAttackFlutteringFrockPlunge_0'
  const twirl = 'EXSpecialAttackNoblewomanTwirl_0'
  const enhancedHits = [plunge, twirl]
  const qs = ['standardDmg', 'dazeBuildup', 'anomBuildup']

  /** Names of the formulas in Vivian's formula list */
  const listedFormulas = ({ calc }: ReturnType<typeof squad>) =>
    calc
      .withTag({ src: 'Vivian', dst: 'Vivian' })
      .listFormulas(own.listing.formulas)
      .map(({ tag }) => tag.name)

  describe('Enhanced kit EX Special Attacks', () => {
    it('are zero and not listed at Potential Lv. 0', () => {
      const lv0 = squad([{ key: 'Vivian' }])
      for (const hit of enhancedHits) {
        for (const q of qs)
          expect(lv0.formula('Vivian', formulaName(hit, q)), hit).toEqual(0)
        expect(listedFormulas(lv0)).not.toContain(hit)
      }
    })

    it('have DMG, Daze and Anomaly Buildup and are listed from Potential Lv. 1', () => {
      for (const potential of [1, 6]) {
        const vivian = squad([{ key: 'Vivian', potential }])
        for (const hit of enhancedHits) {
          expect(listedFormulas(vivian)).toContain(hit)
          expect(
            vivian.formula('Vivian', formulaName(hit)),
            hit
          ).toBeGreaterThan(0)
          expect(
            vivian.formula('Vivian', formulaName(hit, 'anomBuildup')),
            hit
          ).toBeGreaterThan(0)
        }
        // Twirl's generated Daze is 0% at Lv. 1, +19.4% per level
        expect(
          vivian.formula('Vivian', formulaName(plunge, 'dazeBuildup'))
        ).toBeGreaterThan(0)
      }
    })

    it('leave her other results unchanged at Potential Lv. 0 and 1', () => {
      const lv0 = squad([{ key: 'Vivian' }])
      const lv1 = squad([{ key: 'Vivian', potential: 1 }])
      const others = (Object.keys(formulas.Vivian) as VivianFormula[]).filter(
        (name) => !enhancedHits.some((hit) => name.startsWith(`${hit}:`))
      )
      expect(others.length).toBeGreaterThan(0)
      for (const name of others)
        expect(lv1.formula('Vivian', name), name).toEqual(
          lv0.formula('Vivian', name)
        )
      for (const stat of ['atk', 'anomProf', 'anomMas', 'crit_'] as const)
        expect(lv1.final('Vivian', stat), stat).toEqual(
          lv0.final('Vivian', stat)
        )
    })

    it('Twirl / Plunge DMG is 220% / 528.4% at Special Attack Lv. 1 and 420% / 1009.4% at Lv. 11', () => {
      const ratio = (special: number) => {
        const vivian = squad([
          { key: 'Vivian', potential: 1, skills: { special } },
        ])
        return (
          vivian.formula('Vivian', formulaName(twirl)) /
          vivian.formula('Vivian', formulaName(plunge))
        )
      }
      expect(ratio(1)).toBeCloseTo(2.2 / 5.284)
      expect(ratio(11)).toBeCloseTo(4.2 / 10.094)
    })

    it('deal Ether DMG and are EX Special Attacks', () => {
      const base = squad([{ key: 'Vivian', potential: 1 }])
      const ether = squad([
        {
          key: 'Vivian',
          potential: 1,
          stats: [ownBuff.combat.dmg_.ether.add(0.5)],
        },
      ])
      const physical = squad([
        {
          key: 'Vivian',
          potential: 1,
          stats: [ownBuff.combat.dmg_.physical.add(0.5)],
        },
      ])
      const exSpecial = squad([
        {
          key: 'Vivian',
          potential: 1,
          stats: [...ownBuff.combat.dmg_.addWithDmgType('exSpecial', 0.5)],
        },
      ])
      for (const hit of enhancedHits) {
        const b = base.formula('Vivian', formulaName(hit))
        expect(ether.formula('Vivian', formulaName(hit)), hit).toBeCloseTo(
          1.5 * b
        )
        expect(exSpecial.formula('Vivian', formulaName(hit)), hit).toBeCloseTo(
          1.5 * b
        )
        expect(physical.formula('Vivian', formulaName(hit)), hit).toEqual(b)
      }
    })

    it('scale on ATK', () => {
      const base = squad([{ key: 'Vivian', potential: 1 }])
      const atk = squad([
        { key: 'Vivian', potential: 1, stats: [ownBuff.combat.atk.add(500)] },
      ])
      const atkRatio = atk.final('Vivian', 'atk') / base.final('Vivian', 'atk')
      expect(atkRatio).toBeGreaterThan(1)
      for (const hit of enhancedHits)
        expect(atk.formula('Vivian', formulaName(hit)), hit).toBeCloseTo(
          atkRatio * base.formula('Vivian', formulaName(hit))
        )
    })

    it('follow her Special Attack level, raised at Mindscapes 3 and 5', () => {
      const m3 = squad([{ key: 'Vivian', potential: 1, mindscape: 3 }])
      const lv13 = squad([
        { key: 'Vivian', potential: 1, skills: { special: 13 } },
      ])
      for (const hit of enhancedHits)
        expect(m3.formula('Vivian', formulaName(hit)), hit).toBeCloseTo(
          lv13.formula('Vivian', formulaName(hit))
        )
    })

    describe('M4', () => {
      const suspension = 'BasicAttackFlutteringFrockSuspension_0'
      const m3 = squad([{ key: 'Vivian', potential: 1, mindscape: 3 }])
      const m4 = squad([{ key: 'Vivian', potential: 1, mindscape: 4 }])

      it('makes Plunge always CRIT, like Suspension', () => {
        const suspensionFactor =
          m4.formula('Vivian', formulaName(suspension)) /
          m3.formula('Vivian', formulaName(suspension))
        expect(suspensionFactor).toBeGreaterThan(1)
        expect(
          m4.formula('Vivian', formulaName(plunge)) /
            m3.formula('Vivian', formulaName(plunge))
        ).toBeCloseTo(suspensionFactor)
        // Twirl has her normal CRIT Rate at M4
        expect(m4.formula('Vivian', formulaName(twirl))).toBeCloseTo(
          m3.formula('Vivian', formulaName(twirl))
        )
      })

      it('leaves Plunge at her normal CRIT Rate at M3', () => {
        // Same CRIT as Twirl, so in the ratio of their multipliers at
        // Special Attack Lv. 13
        expect(
          m3.formula('Vivian', formulaName(twirl)) /
            m3.formula('Vivian', formulaName(plunge))
        ).toBeCloseTo((2.2 + 12 * 0.2) / (5.284 + 12 * 0.481))
      })
    })
  })

  describe('Featherbloom stacks (Potential Awakening)', () => {
    const stacksCond = Vivian.conditionals.featherbloom_stacks
    const suspension = formulaName('BasicAttackFlutteringFrockSuspension_0')
    /** Vivian at `potential` with `stacks` Featherbloom stacks, and Anby */
    const withStacks = (potential: number, stacks?: number) =>
      squad([
        {
          key: 'Vivian',
          potential,
          conds: stacks === undefined ? {} : { [stacksCond.name]: stacks },
        },
        { key: 'Anby' },
      ])
    const base = withStacks(0)

    it('is a stack control from 0 to 3, at 0 by default', () => {
      expect(stacksCond).toMatchObject({ type: 'num', min: 0, max: 3 })
      const unset = withStacks(2)
      const zero = withStacks(2, 0)
      expect(unset.final('Vivian', 'anomMas')).toEqual(
        zero.final('Vivian', 'anomMas')
      )
      expect(unset.formula('Anby', anbyHit)).toEqual(
        zero.formula('Anby', anbyHit)
      )
    })

    it.each([
      // Potential Lv., stacks, Anomaly Mastery, squad DMG
      [2, 3, 6, 0.21],
      [6, 3, 18, 0.21],
      [2, 1, 2, 0.07],
    ])(
      'at Potential Lv. %i with %i stacks: +%i Anomaly Mastery for Vivian, +%f DMG for the squad',
      (potential, stacks, anomMas, dmg_) => {
        const buffed = withStacks(potential, stacks)
        expect(buffed.final('Vivian', 'anomMas')).toBeCloseTo(
          base.final('Vivian', 'anomMas') + anomMas
        )
        // Neither Anby nor Vivian has another DMG bonus here
        expect(buffed.formula('Anby', anbyHit)).toBeCloseTo(
          (1 + dmg_) * base.formula('Anby', anbyHit)
        )
        expect(buffed.formula('Vivian', suspension)).toBeCloseTo(
          (1 + dmg_) * base.formula('Vivian', suspension)
        )
        // Anomaly Mastery is Vivian's only
        expect(buffed.final('Anby', 'anomMas')).toEqual(
          base.final('Anby', 'anomMas')
        )
      }
    )

    it.each([
      [2, 0],
      [0, 3],
      [1, 3],
    ])(
      'changes nothing at Potential Lv. %i with %i stacks',
      (potential, stacks) => {
        const vivian = withStacks(potential, stacks)
        expect(vivian.final('Vivian', 'anomMas')).toEqual(
          base.final('Vivian', 'anomMas')
        )
        expect(vivian.formula('Anby', anbyHit)).toEqual(
          base.formula('Anby', anbyHit)
        )
        expect(vivian.formula('Vivian', suspension)).toEqual(
          base.formula('Vivian', suspension)
        )
      }
    )

    it("lists the squad DMG under Vivian in a teammate's buff list", () => {
      const { calc } = withStacks(2, 3)
      const listed = listTeammateTeamBuffReads(
        calc.withTag({ src: 'Vivian', dst: 'Anby' }),
        'Vivian',
        0
      )
      expect(listed.map(({ tag }) => tag.name)).toContain(
        'potential_common_dmg_'
      )
    })
  })

  describe('Core Passive Abloom', () => {
    const abloomOn = { [Vivian.conditionals.abloom.name]: 1 }
    // Teammate, M1 ratio and M2 ratio at Core F and 428 combat AP
    const ratios = [
      ['ZhuYuan', 2.6322, 3.42186],
      ['Yanagi', 1.3696, 1.78048],
      ['Soldier11', 3.424, 4.4512],
      ['Piper', 0.321, 0.4173],
      ['Ellen', 0.46224, 0.600912],
      ['Roxy', 0.13696, 0.178048],
    ] as const
    type Mate = (typeof ratios)[number][0]
    const mates = ratios.map(([mate]) => mate)
    const baseAP = squad([{ key: 'Vivian' }]).final('Vivian', 'anomProf')
    type VivianBuild = Pick<SquadMember, 'mindscape' | 'potential' | 'core'> & {
      ap?: number
    }
    const vivian = ({ ap = 428, ...levels }: VivianBuild): SquadMember => ({
      key: 'Vivian',
      ...levels,
      conds: abloomOn,
      stats: [ownBuff.combat.anomProf.add(ap - baseAP)],
    })
    const withMate = (mate: Mate, build: VivianBuild) =>
      squad([vivian(build), { key: mate }])
    /** Vivian's Abloom hit on `mate`'s Anomaly, as a ratio of its DMG */
    const abloomRatio = ({ calc }: ReturnType<typeof squad>, mate: Mate) =>
      listedTargetValue(calc, mate, 'coreAbloomDmg') /
      listedTargetValue(calc, mate, 'anomalyDmgInst')
    /** M2 also ignores 15% RES. The enemy has 10% Fire RES and no other */
    const m2ResIgn = (mate: Mate) => (mate === 'Soldier11' ? 1.05 / 0.9 : 1.15)

    const ratioFor = (mate: Mate, build: VivianBuild) =>
      abloomRatio(withMate(mate, build), mate)

    it('raises the Abloom multiplier by 20% at Lv. 2 and 65% at Lv. 6', () => {
      for (const mate of mates) {
        const lv0 = ratioFor(mate, { potential: 0 })
        expect(lv0, mate).toBeGreaterThan(0)
        expect(ratioFor(mate, { potential: 2 }), mate).toBeCloseTo(1.2 * lv0)
        expect(ratioFor(mate, { potential: 6 }), mate).toBeCloseTo(1.65 * lv0)
      }
    })

    it('leaves the Abloom multiplier unchanged at Lv. 0 and 1', () => {
      for (const mate of mates)
        expect(ratioFor(mate, { potential: 1 }), mate).toEqual(
          ratioFor(mate, { potential: 0 })
        )
    })

    it.each(ratios)(
      'scales the ratio for %s at Core F and 428 AP',
      (mate, m1, m2) => {
        expect(ratioFor(mate, { mindscape: 1 })).toBeCloseTo(m1, 6)
        expect(ratioFor(mate, { mindscape: 2 })).toBeCloseTo(
          m2 * m2ResIgn(mate),
          6
        )
      }
    )

    it.each([
      // Potential level, M0–M1 factor, M2–M6 factor
      [0, 1, 1.3],
      [1, 1, 1.3],
      [2, 1.2, 1.56],
      [3, 1.31, 1.703],
      [4, 1.42, 1.846],
      [5, 1.53, 1.989],
      [6, 1.65, 2.145],
    ])(
      'applies M2 once to ordinary Abloom at Potential Lv. %i',
      (potential, before, after) => {
        for (let mindscape = 0; mindscape <= 6; mindscape++) {
          const ratio = ratioFor('Piper', { mindscape, potential })
          expect(ratio / 0.321, `M${mindscape}`).toBeCloseTo(
            mindscape < 2 ? before : after * m2ResIgn('Piper'),
            6
          )
        }
      }
    )

    it("uses Vivian's Core level and combat AP, independently of Piper's AP", () => {
      const res = m2ResIgn('Piper')
      const physical = (member: SquadMember, piperBuff = 0) =>
        abloomRatio(
          squad([
            member,
            { key: 'Piper', stats: [ownBuff.combat.anomProf.add(piperBuff)] },
          ]),
          'Piper'
        )
      expect(physical(vivian({ ap: 400, mindscape: 1 }))).toBeCloseTo(0.3, 6)
      expect(physical(vivian({ ap: 400, mindscape: 2 }))).toBeCloseTo(
        0.39 * res,
        6
      )
      expect(
        physical(vivian({ ap: 400, mindscape: 2, potential: 6 }))
      ).toBeCloseTo(0.6435 * res, 6)
      // Core C gives 0.58% per 10 AP.
      expect(physical(vivian({ ap: 400, mindscape: 2, core: 3 }))).toBeCloseTo(
        0.3016 * res,
        6
      )
      expect(physical(vivian({ mindscape: 2 }))).toBeCloseTo(0.4173 * res, 6)
      expect(physical(vivian({ mindscape: 2 }), 100)).toBeCloseTo(
        0.4173 * res,
        6
      )
    })

    it('deals nothing at zero AP and isn’t listed with Abloom off, even at M2 and Lv. 6', () => {
      const build = { mindscape: 2, potential: 6 }
      const ratio = (member: SquadMember) =>
        abloomRatio(squad([member, { key: 'Piper' }]), 'Piper')
      expect(ratio(vivian({ ...build, ap: 0 }))).toBe(0)
      expect(() => ratio({ ...vivian(build), conds: {} })).toThrow(
        'Missing Optimize target Piper / coreAbloomDmg'
      )
    })

    it("lists each scaled M2 ratio once in Piper's teammate buffs", () => {
      const { calc } = withMate('Piper', { mindscape: 2 })
      const view = calc.withTag({ src: 'Vivian', dst: 'Piper' })
      const listed = listTeammateTeamBuffReads(view, 'Vivian', 2).filter(
        ({ tag }) => tag.q === 'anom_mv_mult_'
      )
      expect(listed).toHaveLength(ratios.length)
      for (const [mate, , m2] of ratios) {
        const attribute = getCharacterMeta(mate).attribute
        const entry = listed.find(({ tag }) => tag.attribute === attribute)
        expect(entry && view.compute(entry).val, attribute).toBeCloseTo(m2, 6)
      }
    })

    it.each([0, 2])(
      "scales a teammate's Abloom DMG optimization target at M%i with zero Featherbloom stacks",
      (mindscape) => {
        for (const mate of mates) {
          const damage = (potential: number) =>
            listedTargetValue(
              withMate(mate, { mindscape, potential }).calc,
              mate,
              'coreAbloomDmg'
            )
          const lv0 = damage(0)
          expect(lv0, mate).toBeGreaterThan(0)
          expect(damage(2) / lv0, mate).toBeCloseTo(1.2, 6)
          expect(damage(6) / lv0, mate).toBeCloseTo(1.65, 6)
        }
      }
    )
  })

  describe('Potential Awakening: Featherbloom Anomaly Buildup Rate', () => {
    const featherbloom = formulaName('BasicAttackFeatherbloom_0', 'anomBuildup')
    const suspension = formulaName(
      'BasicAttackFlutteringFrockSuspension_0',
      'anomBuildup'
    )
    /** Vivian's Featherbloom buildup with `bonus` Anomaly Buildup Rate on all her hits */
    const featherbloomWithAllHitsBonus = (
      potential: number,
      bonus: number,
      mindscape = 0
    ) =>
      squad([
        {
          key: 'Vivian',
          potential,
          mindscape,
          stats: [ownBuff.combat.anomBuildup_.add(bonus)],
        },
      ]).formula('Vivian', featherbloom)
    /** Squad of Vivian alone at `potential` and `mindscape` */
    const vivianAt = (potential: number, mindscape = 0) =>
      squad([{ key: 'Vivian', potential, mindscape }])

    it.each([
      [2, 0.11],
      [3, 0.17],
      [6, 0.35],
    ])('at Potential Lv. %i adds %f against Lv. 1', (potential, bonus) => {
      expect(vivianAt(potential).formula('Vivian', featherbloom)).toBeCloseTo(
        featherbloomWithAllHitsBonus(1, bonus)
      )
      expect(
        vivianAt(potential).formula('Vivian', featherbloom)
      ).toBeGreaterThan(vivianAt(1).formula('Vivian', featherbloom))
    })

    it("adds to M2's Ether Anomaly Buildup Rate", () => {
      expect(vivianAt(2, 2).formula('Vivian', featherbloom)).toBeCloseTo(
        featherbloomWithAllHitsBonus(1, 0.11, 2)
      )
    })

    it('is zero at Potential Lv. 0 and 1', () => {
      expect(vivianAt(1).formula('Vivian', featherbloom)).toEqual(
        vivianAt(0).formula('Vivian', featherbloom)
      )
      expect(vivianAt(1).formula('Vivian', featherbloom)).toBeCloseTo(
        featherbloomWithAllHitsBonus(0, 0)
      )
    })

    it("leaves her other hits' Anomaly Buildup unchanged", () => {
      expect(vivianAt(6).formula('Vivian', suspension)).toEqual(
        vivianAt(1).formula('Vivian', suspension)
      )
    })
  })

  describe('Potential Awakening: squad Disorder DMG', () => {
    const disorder = 'disorderDmgInst_electric'
    const notDisorder = [
      'StanceJougen_0:standardDmg',
      'anomalyDmgInst',
    ] as const
    /** Vivian and Yanagi; `stats` are extra entries for Yanagi */
    const withYanagi = (
      vivian: Omit<SquadMember, 'key'>,
      stats: TagMapNodeEntries = []
    ) =>
      squad([
        { key: 'Vivian', ...vivian },
        { key: 'Yanagi', stats },
      ])
    const plus15 = [...ownBuff.combat.buff_.addWithDmgType('disorder', 0.15)]

    it.each([2, 6])(
      "raises a teammate's Disorder DMG by a 15% Disorder DMG bonus at Potential Lv. %i against Lv. 1",
      (potential) => {
        const lv1 = withYanagi({ potential: 1 }).formula('Yanagi', disorder)
        expect(
          withYanagi({ potential }).formula('Yanagi', disorder)
        ).toBeCloseTo(
          withYanagi({ potential: 1 }, plus15).formula('Yanagi', disorder)
        )
        expect(
          withYanagi({ potential }).formula('Yanagi', disorder) / lv1
        ).toBeGreaterThan(1)
      }
    )

    it('is zero at Potential Lv. 0 and 1', () => {
      expect(withYanagi({ potential: 1 }).formula('Yanagi', disorder)).toEqual(
        withYanagi({ potential: 0 }).formula('Yanagi', disorder)
      )
    })

    it('stacks with her M1 Disorder DMG', () => {
      const m1 = { mindscape: 1, conds: { prophecy: 1 } }
      expect(
        withYanagi({ ...m1, potential: 2 }).formula('Yanagi', disorder)
      ).toBeCloseTo(
        withYanagi({ ...m1, potential: 1 }, plus15).formula('Yanagi', disorder)
      )
    })

    it("leaves a teammate's non-Disorder DMG unchanged", () => {
      for (const name of notDisorder)
        expect(
          withYanagi({ potential: 6 }).formula('Yanagi', name),
          name
        ).toEqual(withYanagi({ potential: 1 }).formula('Yanagi', name))
    })

    it("is listed under Vivian in a teammate's buff list", () => {
      const listedValues = (potential: number) => {
        const { calc } = withYanagi({ potential })
        const view = calc.withTag({ src: 'Vivian', dst: 'Yanagi' })
        return listTeammateTeamBuffReads(view, 'Vivian', 0)
          .filter(({ tag }) => tag.q === 'buff_')
          .map((r) => view.compute(r).val)
      }
      expect(listedValues(2)).toContainEqual(expect.closeTo(0.15))
      expect(listedValues(1)).not.toContainEqual(expect.closeTo(0.15))
    })
  })
})

describe('Disorder DMG', () => {
  /**
   * `key`'s standard Disorder DMG, `timePassed` seconds into the anomaly, in a
   * squad of `members` (alone by default)
   */
  function disorder(
    key: CharacterKey,
    name: string,
    timePassed = 0,
    members: readonly CharacterKey[] = [key]
  ) {
    return squadCalculator(
      members.map((member) => ({
        key: member,
        stats: [
          conditionalEntries(
            'anomaly',
            member,
            null
          )('anomTimePassed', timePassed),
        ],
      }))
    )
      .withTag({ src: key, dst: key })
      .compute(
        read(
          (formulas[key] as Record<string, { tag: Tag }>)[name].tag,
          undefined
        )
      ).val
  }

  // The Disorder multiplier scales the whole hit, so DMG at two times passed
  // are in the ratio of the multipliers. Once the anomaly has run its course,
  // only the base multiplier is left.
  it('is 450% + 125% per second left of 10s for Shock', () => {
    const atEnd = disorder('Yanagi', 'disorderDmgInst_electric', 10)
    expect(disorder('Yanagi', 'disorderDmgInst_electric', 12)).toBeCloseTo(
      atEnd
    )
    expect(
      disorder('Yanagi', 'disorderDmgInst_electric', 0) / atEnd
    ).toBeCloseTo(17 / 4.5)
    expect(
      disorder('Yanagi', 'disorderDmgInst_electric', 4) / atEnd
    ).toBeCloseTo(12 / 4.5)
  })
  it('is 600% + 75% per second left of 20s for Frost', () => {
    const atEnd = disorder('Miyabi', 'disorderDmgInst_frost', 20)
    expect(disorder('Miyabi', 'disorderDmgInst_frost', 0) / atEnd).toBeCloseTo(
      21 / 6
    )
    expect(disorder('Miyabi', 'disorderDmgInst_frost', 12) / atEnd).toBeCloseTo(
      12 / 6
    )
  })
  it("doesn't depend on time passed for Wind", () => {
    const atStart = disorder('Velina', 'disorderDmgInst_wind', 0)
    expect(disorder('Velina', 'disorderDmgInst_wind', 6)).toBeCloseTo(atStart)
    expect(disorder('Velina', 'disorderDmgInst_wind', 30)).toBeCloseTo(atStart)
  })
  describe("Alice's Core Passive (+18% Physical Disorder multiplier per second left)", () => {
    it('raises her Physical Disorder', () => {
      const atEnd = disorder('Alice', 'disorderDmgInst_physical', 10)
      expect(
        disorder('Alice', 'disorderDmgInst_physical', 0) / atEnd
      ).toBeCloseTo((4.5 + 10 * 0.075 + 10 * 0.18) / 4.5)
    })
    it("doesn't raise a squadmate's Shock Disorder", () => {
      const squad = ['Yanagi', 'Alice'] as const
      expect(
        disorder('Yanagi', 'disorderDmgInst_electric', 0, squad) /
          disorder('Yanagi', 'disorderDmgInst_electric', 10, squad)
      ).toBeCloseTo(17 / 4.5)
    })
  })

  // Values pinned before the Disorder base became a reusable node
  it.each([
    ['Yanagi', 'disorderDmgInst_electric', 0, 15371.407],
    ['Yanagi', 'disorderDmgInst_electric', 4, 10850.405],
    ['Miyabi', 'disorderDmgInst_frost', 0, 40011.006],
    ['Miyabi', 'disorderDmgInst_frost', 12, 22863.432],
    ['Alice', 'disorderDmgInst_physical', 3, 5937.047],
    ['Burnice', 'disorderDmgInst_fire', 2, 10595.708],
    ['Vivian', 'disorderDmgInst_ether', 5, 10154.854],
    ['Velina', 'disorderDmgInst_wind', 6, 1308.711],
  ] as const)(
    'keeps %s %s at %is unchanged',
    (key, name, timePassed, expected) => {
      expect(disorder(key, name, timePassed)).toBeCloseTo(expected, 2)
    }
  )
})

type JuFufuOptions = Pick<
  SquadMember,
  'core' | 'potential' | 'mindscape' | 'skills'
> & {
  initialAtk?: number
  combatAtk?: number
  roar?: boolean
  sharedStats?: TagMapNodeEntries
}

function juFufuSquad({
  initialAtk,
  combatAtk = 0,
  roar = false,
  sharedStats = [],
  ...options
}: JuFufuOptions) {
  const member = { key: 'JuFufu', ...options } as const
  const stats = [...sharedStats]
  if (initialAtk !== undefined) {
    const baseAtk = squad([member]).initial(member.key, 'atk')
    stats.push(ownBuff.initial.atk.add(initialAtk - baseAtk))
  }
  if (combatAtk) stats.push(ownBuff.combat.atk.add(combatAtk))
  return squad([
    {
      ...member,
      conds: { [JuFufu.conditionals.tigers_roar.name]: Number(roar) },
      stats,
    },
    { key: 'Anby', stats: sharedStats },
  ])
}

describe("Ju Fufu: Tiger's Roar", () => {
  const agents = ['JuFufu', 'Anby'] as const

  // Keep average hit DMG independent of the squad CRIT DMG bonus.
  const tigerSquad = (options: JuFufuOptions = {}) =>
    juFufuSquad({
      initialAtk: 2800,
      roar: true,
      sharedStats: [ownBuff.combat.crit_.add(-1)],
      ...options,
    })

  it.each([
    // Core, flat Impact, CRIT DMG and Chain Attack DMG, Ultimate DMG
    [0, 25, 0.1, 0.2],
    [1, 29.2, 0.117, 0.233],
    [2, 33.3, 0.133, 0.267],
    [3, 37.5, 0.15, 0.3],
    [4, 41.7, 0.167, 0.333],
    [5, 45.8, 0.183, 0.367],
    [6, 50, 0.2, 0.4],
  ])(
    'grants the Core %i bonuses at 2,800 initial ATK',
    (core, impact, bonus, ult) => {
      const off = tigerSquad({ core, roar: false })
      const on = tigerSquad({ core })
      expect(on.initial('JuFufu', 'atk')).toBeCloseTo(2800)
      expect(on.final('JuFufu', 'impact')).toBeCloseTo(
        off.final('JuFufu', 'impact') + impact
      )
      expect(on.final('Anby', 'impact')).toEqual(off.final('Anby', 'impact'))
      for (const key of agents)
        expect(on.final(key, 'crit_dmg_'), key).toBeCloseTo(
          off.final(key, 'crit_dmg_') + bonus,
          5
        )
      for (const [key, chain, ultimate] of [
        [
          'JuFufu',
          'ChainAttackTigerCauldronCollapse_0:standardDmg',
          'UltimateTigerSevenFormsRagingTigerExplosion_0:standardDmg',
        ],
        [
          'Anby',
          'ChainAttackElectroEngine_0:standardDmg',
          'UltimateOverdriveEngine_0:standardDmg',
        ],
      ] as const) {
        expect(
          on.formula(key, chain) / off.formula(key, chain),
          key
        ).toBeCloseTo(1 + bonus, 5)
        expect(
          on.formula(key, ultimate) / off.formula(key, ultimate),
          key
        ).toBeCloseTo(1 + ult, 5)
      }
    }
  )

  it.each([0, 1, 2, 3, 4, 5, 6])(
    'scales squad CRIT DMG with initial ATK up to the cap at Potential Lv. %i',
    (potential) => {
      for (const [initialAtk, extra] of [
        [2700, 0],
        [2800, 0],
        [2900, 0.05],
        [2950, 0.075],
        [3400, 0.3],
        [3500, 0.3],
      ]) {
        const off = tigerSquad({ potential, initialAtk, roar: false })
        const on = tigerSquad({ potential, initialAtk })
        for (const key of agents)
          expect(
            on.final(key, 'crit_dmg_'),
            `${key} at ${initialAtk} ATK`
          ).toBeCloseTo(off.final(key, 'crit_dmg_') + 0.2 + extra, 5)
      }
    }
  )

  it.each([0, 1, 2, 3, 4, 5, 6])(
    'ignores combat ATK for squad CRIT DMG at Potential Lv. %i',
    (potential) => {
      const base = tigerSquad({ potential })
      const buffed = tigerSquad({ potential, combatAtk: 600 })
      expect(buffed.initial('JuFufu', 'atk')).toBeCloseTo(2800)
      expect(buffed.final('JuFufu', 'atk')).toBeCloseTo(3400)
      for (const key of agents)
        expect(buffed.final(key, 'crit_dmg_'), key).toBeCloseTo(
          base.final(key, 'crit_dmg_')
        )
    }
  )

  it.each([
    // Mindscape, Tiger's Roar, Ju Fufu and Anby's CRIT DMG gains
    [2, false, 0, 0],
    [2, true, 0.22, 0.22],
    [4, false, 0, 0],
    [4, true, 0.35, 0],
  ] as const)(
    "applies M%i CRIT DMG with Tiger's Roar active = %s",
    (mindscape, active, personal, teammate) => {
      const before = tigerSquad({ mindscape: mindscape - 1, roar: active })
      const after = tigerSquad({ mindscape, roar: active })
      expect(after.final('JuFufu', 'crit_dmg_')).toBeCloseTo(
        before.final('JuFufu', 'crit_dmg_') + personal
      )
      expect(after.final('Anby', 'crit_dmg_')).toBeCloseTo(
        before.final('Anby', 'crit_dmg_') + teammate
      )
    }
  )

  it("keeps M6's Chain Attack bonus when Tiger's Roar is off", () => {
    const m5 = tigerSquad({ mindscape: 5, roar: false })
    const m6 = tigerSquad({ mindscape: 6, roar: false })
    const chain = 'ChainAttackTigerCauldronCollapse_0:standardDmg'
    expect(
      m6.formula('JuFufu', chain) / m5.formula('JuFufu', chain)
    ).toBeCloseTo(1.3)
  })
})

describe('Ju Fufu enhanced Core Impact', () => {
  const key = 'JuFufu'

  it.each([
    [2700, 0],
    [2800, 0],
    [2900, 3.4],
    [2950, 5.1],
    [3400, 20],
    [4000, 20],
  ])('at %i initial ATK, Potential Lv. 1 adds %f Impact', (atk, gain) => {
    for (const roar of [false, true]) {
      const base = juFufuSquad({ initialAtk: atk, potential: 0, roar })
      const enhanced = juFufuSquad({ initialAtk: atk, potential: 1, roar })
      expect(
        enhanced.final(key, 'impact') - base.final(key, 'impact')
      ).toBeCloseTo(gain)
    }
  })

  it('ignores 600 combat ATK at the 2800 initial ATK threshold', () => {
    for (const roar of [false, true]) {
      const base = juFufuSquad({ initialAtk: 2800, potential: 1, roar })
      const boosted = juFufuSquad({
        initialAtk: 2800,
        potential: 1,
        roar,
        combatAtk: 600,
      })
      expect(boosted.initial(key, 'atk')).toBeCloseTo(2800)
      expect(boosted.final(key, 'atk')).toBeCloseTo(3400)
      expect(boosted.final(key, 'impact')).toBe(base.final(key, 'impact'))
    }
  })

  it('adds personal Impact independently of Tiger’s Roar at Core 6', () => {
    const base = juFufuSquad({ initialAtk: 3400 })
    const impact = base.initial(key, 'impact')
    expect(base.final(key, 'impact')).toBe(impact)
    const roaring = juFufuSquad({ initialAtk: 3400, roar: true })
    expect(roaring.final(key, 'impact')).toBeCloseTo(impact + 50)
    for (const potential of [1, 2, 3, 4, 5, 6]) {
      const off = juFufuSquad({ initialAtk: 3400, potential })
      const on = juFufuSquad({ initialAtk: 3400, potential, roar: true })
      expect(off.final(key, 'impact')).toBeCloseTo(impact + 20)
      expect(on.final(key, 'impact')).toBeCloseTo(impact + 70)
      for (const enhanced of [off, on])
        expect(enhanced.final('Anby', 'impact')).toBe(
          base.final('Anby', 'impact')
        )
    }
  })

  it('increases Flaming Claw Daze in proportion to Impact', () => {
    const hit = 'BasicAttackTigerSevenFormsFlamingClaw_0:dazeBuildup'
    const base = juFufuSquad({ initialAtk: 3400 })
    const enhanced = juFufuSquad({ initialAtk: 3400, potential: 1 })
    const impact = base.final(key, 'impact')
    expect(enhanced.formula(key, hit) / base.formula(key, hit)).toBeCloseTo(
      (impact + 20) / impact
    )
  })
})

describe('Ju Fufu – Aura of Authority', () => {
  const key = 'JuFufu'
  const hit = 'BasicAttackTigerSevenFormsFlamingClaw_0:standardDmg'
  const billyHit = 'BasicAttackFullFirepower_0:standardDmg'
  const stunned = (member: CharacterKey) =>
    conditionalEntries('enemy', member, null)('isStunned', 1)

  it.each([
    [{}, 1.5],
    [{ tigers_roar_hit: 1 }, 1.7],
    [{ chain_hit: 1 }, 1.85],
    [{ tigers_roar_hit: 1, chain_hit: 1 }, 2.05],
  ] as const)(
    "applies the hit conditions %j to Ju Fufu and Billy after Tiger's Roar expires (×%f)",
    (conds, multiplier) => {
      const members = [
        { key, potential: 1, mindscape: 1, conds },
        { key: 'Billy' },
      ] as const
      const base = squad(members)
      // The optimizer sets Stun on the member whose damage is being viewed.
      const juFufu = squad(members, [stunned(key)])
      const billy = squad(members, [stunned('Billy')])
      expect(juFufu.formula(key, hit) / base.formula(key, hit)).toBeCloseTo(
        multiplier
      )
      expect(
        billy.formula('Billy', billyHit) / base.formula('Billy', billyHit)
      ).toBeCloseTo(multiplier)
    }
  )

  it.each([
    [0, ['Billy'], 1.5],
    [1, ['Anby'], 1.5],
    [1, ['Manato'], 1.7],
    [2, ['Billy'], 1.7],
    [6, ['Billy', 'Manato'], 1.7],
  ] as const)(
    'at Potential Lv. %i with %j, applies ×%f once after a qualifying hit',
    (potential, teammates, multiplier) => {
      const members = [
        { key, potential, conds: { tigers_roar: 1, tigers_roar_hit: 1 } },
        ...teammates.map((key) => ({ key })),
      ] as const
      const base = squad(members)
      const active = squad(members, [stunned(key)])
      expect(active.formula(key, hit) / base.formula(key, hit)).toBeCloseTo(
        multiplier
      )
    }
  )

  it('leaves an unstunned enemy unchanged even for hits that use Veil Vulnerability', () => {
    const teammate = 'YeShunguang'
    const veilHit = 'BasicAttackEnlightenedMindSplittingCurrents_0:standardDmg'
    const before = squad([{ key, potential: 1 }, { key: teammate }])
    const after = squad([
      { key, potential: 1, conds: { tigers_roar_hit: 1 } },
      { key: teammate },
    ])
    expect(after.formula(key, hit)).toEqual(before.formula(key, hit))
    expect(after.formula(teammate, veilHit)).toEqual(
      before.formula(teammate, veilHit)
    )
  })
})

describe('Ju Fufu – Potential Awakening final DMG', () => {
  // Both agents have an ordinary DMG bonus. Initial ATK stays below the
  // Impact threshold and Anby does not activate Aura of Authority.
  const finalDmgSquad = (options: JuFufuOptions) =>
    juFufuSquad({
      mindscape: 6,
      roar: true,
      sharedStats: [ownBuff.combat.common_dmg_.add(0.25)],
      ...options,
    })

  const chainAttacks = [
    'ChainAttackTigerCauldronCollapse_0:standardDmg',
    'ChainAttackSuppressingTigerCauldron_0:standardDmg',
  ]
  const chains = [...chainAttacks, 'm6_dmg'] // Includes each popcorn hit
  const anbyChain = 'ChainAttackElectroEngine_0:standardDmg'
  const ultimate = 'UltimateTigerSevenFormsRagingTigerExplosion_0:standardDmg'
  const anbyUlt = 'UltimateOverdriveEngine_0:standardDmg'
  const base = finalDmgSquad({ potential: 1 })

  it.each([
    // Potential Lv., Chain Attack and Ultimate ratios vs. Lv. 1
    [0, 1, 1],
    [2, 1.03, 1.08],
    [3, 1.047, 1.12],
    [4, 1.064, 1.16],
    [5, 1.081, 1.2],
    [6, 1.1, 1.25],
  ])(
    'at Lv. %i multiplies only squad Chain Attacks and Ultimates once',
    (level, chainRatio, ultRatio) => {
      const boosted = finalDmgSquad({ potential: level })
      for (const hit of chains)
        expect(
          boosted.formula('JuFufu', hit) / base.formula('JuFufu', hit),
          hit
        ).toBeCloseTo(chainRatio, 5)
      expect(
        boosted.formula('Anby', anbyChain) / base.formula('Anby', anbyChain)
      ).toBeCloseTo(chainRatio, 5)
      expect(
        boosted.formula('JuFufu', ultimate) / base.formula('JuFufu', ultimate)
      ).toBeCloseTo(ultRatio, 5)
      expect(
        boosted.formula('Anby', anbyUlt) / base.formula('Anby', anbyUlt)
      ).toBeCloseTo(ultRatio, 5)
      expect(boosted.formula('Anby', anbyHit)).toEqual(
        base.formula('Anby', anbyHit)
      )
    }
  )

  it("does not boost either attack type outside Tiger's Roar", () => {
    const off = finalDmgSquad({ potential: 1, roar: false })
    const awakened = finalDmgSquad({ potential: 6, roar: false })
    for (const hit of [...chains, ultimate])
      expect(awakened.formula('JuFufu', hit), hit).toEqual(
        off.formula('JuFufu', hit)
      )
    for (const hit of [anbyChain, anbyUlt])
      expect(awakened.formula('Anby', hit), hit).toEqual(
        off.formula('Anby', hit)
      )
  })

  it.each([false, true])(
    "preserves M6's ordinary Chain Attack bonus with Tiger's Roar active = %s",
    (active) => {
      const m5 = finalDmgSquad({ potential: 6, roar: active, mindscape: 5 })
      const m6 = finalDmgSquad({ potential: 6, roar: active })
      // +25% ordinary DMG and, during Tiger's Roar, +20% from Core.
      const ratio = active ? 1.75 / 1.45 : 1.55 / 1.25
      for (const hit of chainAttacks)
        expect(
          m6.formula('JuFufu', hit) / m5.formula('JuFufu', hit),
          hit
        ).toBeCloseTo(ratio, 5)
    }
  )

  it("lists both final DMG increases alongside Core in Anby's teammate buffs", () => {
    const listed = (potential: number, active = true) => {
      const { calc } = finalDmgSquad({ potential, roar: active })
      const view = calc.withTag({ src: 'JuFufu', dst: 'Anby' })
      return listTeammateTeamBuffReads(view, 'JuFufu', 6).map(
        (buff) => view.compute(buff).val
      )
    }
    expect(listed(2)).toEqual(expect.arrayContaining([0.2, 0.4, 0.03, 0.08]))
    expect(listed(6)).toEqual(expect.arrayContaining([0.2, 0.4, 0.1, 0.25]))
    for (const values of [listed(0), listed(1), listed(6, false)]) {
      expect(values).not.toContain(0.1)
      expect(values).not.toContain(0.25)
    }
  })
})

describe('Ju Fufu – Hu Wei', () => {
  const key = 'JuFufu'
  const automatic = 'BasicAttackHuWei_0'
  const dashThrow = 'DashAttackTigerSevenFormsMountainKingsGameHuWei_0'
  const physical = 'DashAttackTigerSevenFormsMountainKingsGame_0'
  const momentum = 'DashAttackTigerSevenFormsMountainKingsGameMomentum_0'
  // Potential Lv. and Hu Wei Daze relative to Lv. 1
  const dazeFactors = [
    [0, 1],
    [1, 1],
    [2, 1.16],
    [3, 1.24],
    [4, 1.32],
    [5, 1.4],
    [6, 1.5],
  ] as const

  describe.each([false, true])("Tiger's Roar active: %s", (active) => {
    const atPotential = (potential: number) =>
      juFufuSquad({ potential, roar: active, skills: { basic: 4, dodge: 8 } })
    const baseline = atPotential(1)

    it.each(dazeFactors)(
      'at Potential Lv. %i, both Hu Wei hits deal %fx Daze',
      (potential, factor) => {
        const current = atPotential(potential)
        expect(current.initial(key, 'atk')).toBeLessThanOrEqual(2800)
        expect(current.final(key, 'impact')).toEqual(
          baseline.final(key, 'impact')
        )
        for (const hit of [automatic, dashThrow]) {
          const daze = `${hit}:dazeBuildup`
          expect(
            current.formula(key, daze) / baseline.formula(key, daze),
            hit
          ).toBeCloseTo(factor, 5)
          for (const q of ['standardDmg', 'anomBuildup']) {
            const name = `${hit}:${q}`
            expect(current.formula(key, name), name).toEqual(
              baseline.formula(key, name)
            )
          }
        }
        for (const hit of [
          physical,
          momentum,
          'BasicAttackTigerSevenFormsFlamingClaw_0',
        ]) {
          const daze = `${hit}:dazeBuildup`
          expect(current.formula(key, daze), hit).toEqual(
            baseline.formula(key, daze)
          )
        }
        const teammateHit = 'BasicAttackTurboVolt_0:dazeBuildup'
        expect(current.formula('Anby', teammateHit)).toEqual(
          baseline.formula('Anby', teammateHit)
        )
      }
    )
  })

  it.each([0, 1, 2, 6])(
    'lists separate DMG and Daze targets for both Hu Wei hits and both spins at Potential Lv. %i',
    (potential) => {
      const { calc } = squad([{ key, potential }])
      const targets = calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .map(({ tag }) => `${tag.name}:${tag.q}`)
      for (const hit of [automatic, dashThrow, physical, momentum]) {
        expect(targets).toContain(`${hit}:standardDmg`)
        expect(targets).toContain(`${hit}:dazeBuildup`)
      }
    }
  )

  it.each(dazeFactors)(
    'uses 92.4% ATK, 69.3% base Daze and zero Anomaly Buildup at skill Lv. 1, Potential Lv. %i',
    (potential, factor) => {
      const ju = squad([{ key, potential, skills: { basic: 1, dodge: 1 } }])
      // The reference Fire hit deals 150% ATK with the same CRIT and enemy factors.
      const damage = ju.formula(key, 'standardDmgInst') * (92.4 / 150)
      const baseDaze = ju.final(key, 'impact') * (69.3 / 100)
      for (const hit of [automatic, dashThrow]) {
        expect(ju.formula(key, `${hit}:standardDmg`), hit).toBeCloseTo(damage)
        expect(ju.formula(key, `${hit}:dazeBuildup`), hit).toBeCloseTo(
          baseDaze * factor
        )
        expect(ju.formula(key, `${hit}:anomBuildup`), hit).toEqual(0)
      }
    }
  )

  it.each([
    ['basic', automatic, dashThrow],
    ['dodge', dashThrow, automatic],
  ] as const)(
    'raising %s levels only its own Hu Wei hit',
    (skill, raised, unchanged) => {
      const base = squad([{ key }])
      const leveled = squad([{ key, skills: { [skill]: 12 } }])
      for (const q of ['standardDmg', 'dazeBuildup']) {
        expect(leveled.formula(key, `${raised}:${q}`)).toBeGreaterThan(
          base.formula(key, `${raised}:${q}`)
        )
        expect(leveled.formula(key, `${unchanged}:${q}`)).toEqual(
          base.formula(key, `${unchanged}:${q}`)
        )
      }
    }
  )

  it.each([3, 5])('M%i adds two levels to both Hu Wei hits', (mindscape) => {
    const boosted = squad([{ key, mindscape, skills: { basic: 4, dodge: 8 } }])
    const leveled = squad([
      { key, mindscape: mindscape - 1, skills: { basic: 6, dodge: 10 } },
    ])
    for (const hit of [automatic, dashThrow])
      for (const q of ['standardDmg', 'dazeBuildup']) {
        const name = `${hit}:${q}`
        expect(boosted.formula(key, name), name).toBeCloseTo(
          leveled.formula(key, name)
        )
      }
  })

  it.each([
    ['fire', [automatic, dashThrow, momentum]],
    ['dash', [dashThrow, physical, momentum]],
    ['basic', [automatic]],
  ] as const)(
    'applies %s DMG Bonus to the matching hits',
    (bonus, affected) => {
      const base = squad([{ key }])
      const stats =
        bonus === 'fire'
          ? [ownBuff.combat.dmg_.fire.add(0.5)]
          : ownBuff.combat.dmg_.addWithDmgType(bonus, 0.5)
      const buffed = squad([{ key, stats }])
      for (const hit of [automatic, dashThrow, physical, momentum]) {
        const name = `${hit}:standardDmg`
        const factor = affected.some((target) => target === hit) ? 1.5 : 1
        expect(buffed.formula(key, name), hit).toBeCloseTo(
          base.formula(key, name) * factor
        )
      }
    }
  )
})
