import { prettify } from '@genshin-optimizer/common/util'
import {
  compileTagMapValues,
  read,
  setDebugMode,
} from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscMainStatKey,
  DiscSetKey,
  DiscSubStatKey,
} from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  conditionals,
  discTagMapNodeEntries,
  formulas,
  teamData,
  withMember,
} from '../..'
import { Calculator } from '../../calculator'
import { data, keys, values } from '..'
import type { Read } from '../util'
import {
  conditionalEntries,
  convert,
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  ownTag,
  type Tag,
  type TagMapNodeEntries,
} from '../util'

setDebugMode(true)
// This is generally unnecessary, but without it, some tags in `DebugCalculator` will be missing
Object.assign(values, compileTagMapValues(keys, data))

const enemyDef = 953

function testCharacterData(
  setKey: DiscSetKey,
  discStats: Partial<Record<DiscMainStatKey | DiscSubStatKey, number>> = {},
  otherCharData: TagMapNodeEntries = [],
  {
    charKey = 'Anby',
    count = 4,
  }: { charKey?: CharacterKey; count?: number } = {}
) {
  const data: TagMapNodeEntries = [
    ...teamData([charKey]),
    ...withMember(
      charKey,
      ...charTagMapNodeEntries({
        level: 60,
        promotion: 5,
        key: charKey,
        mindscape: 0,
        basic: 0,
        dodge: 0,
        special: 0,
        assist: 0,
        chain: 0,
        core: 6,
        potential: 0,
      }),
      ...discTagMapNodeEntries(discStats, {
        [setKey]: count,
      }),
      ...otherCharData
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(enemyDef),
    enemy.common.res_.electric.add(0.1),
    enemyDebuff.common.resRed_.electric.add(0.15),
    enemyDebuff.common.dmgInc_.add(0.1),
    enemyDebuff.common.dmgRed_.add(0.15),
    enemyDebuff.common.stun_.add(1.5),
    // Without it, hits deal no DMG to an enemy that is not stunned
    enemyDebuff.common.unstun_.add(1),
  ]
  return data
}
function cond(setKey: DiscSetKey, name: string, value: number) {
  return conditionalEntries(setKey, 'Anby', null)(name, value)
}
// biome-ignore lint/correctness/noUnusedVariables: helper util for tests
function printDebug(calc: Calculator, read: Read) {
  console.log(prettify(calc.toDebug().compute(read)))
}
describe('Disc sheets test', () => {
  it('AstralVoice', () => {
    const data = testCharacterData('AstralVoice')
    data.push(cond('AstralVoice', conditionals.AstralVoice.astral.name, 3))
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    // printDebug(calc, anby.final.dmg_)
    expect(calc.compute(anby.initial.atk_).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.common_dmg_).val).toBeCloseTo(0.24)
  })
  it('BranchBladeSong', () => {
    const data = testCharacterData('BranchBladeSong', undefined, [
      ownBuff.initial.anomMas.add(25),
    ])
    data.push(
      cond(
        'BranchBladeSong',
        conditionals.BranchBladeSong.apply_or_trigger.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.anomMas).val).toBeCloseTo(119) // should be greater than 115
    expect(calc.compute(anby.final.crit_dmg_).val).toBeCloseTo(0.5 + 0.16 + 0.3) //.16 from 2p, 3p from anommas
    // printDebug(calc, anby.final.crit_)
    expect(calc.compute(anby.final.crit_).val).toBeCloseTo(0.05 + 0.12) //.12 from cond
  })
  it('ChaosJazz', () => {
    const data = testCharacterData('ChaosJazz')
    data.push(cond('ChaosJazz', conditionals.ChaosJazz.while_off_field.name, 1))
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.initial.anomProf).val).toBeCloseTo(93 + 30) // 2p passive
    expect(calc.compute(anby.final.dmg_.fire).val).toBeCloseTo(0.15)
    expect(calc.compute(anby.final.dmg_.electric).val).toBeCloseTo(0.15)
    expect(calc.compute(anby.final.dmg_.special[0]).val).toBeCloseTo(0.2)
    expect(calc.compute(anby.final.dmg_.assistSkill[0]).val).toBeCloseTo(0.2)
  })
  it('ChaoticMetal', () => {
    const data = testCharacterData('ChaoticMetal')
    data.push(
      cond('ChaoticMetal', conditionals.ChaoticMetal.trigger_corruption.name, 6)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dmg_.ether).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.crit_dmg_).val).toBeCloseTo(
      0.5 + 0.2 + 0.055 * 6
    )
  })
  it('FangedMetal', () => {
    const data = testCharacterData('FangedMetal')
    data.push(
      cond('FangedMetal', conditionals.FangedMetal.inflict_assault.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    // printDebug(calc, anby.final.dmg_.physical)
    expect(calc.compute(anby.final.dmg_.physical).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.common_dmg_).val).toBeCloseTo(0.35)
  })
  it('FreedomBlues', () => {
    const data = testCharacterData('FreedomBlues')
    data.push(
      cond('FreedomBlues', conditionals.FreedomBlues.exSpecialHit.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.initial.anomProf).val).toBeCloseTo(93 + 30) // 2p passive
    expect(calc.compute(enemyDebuff.common.anomBuildupRes_).val).toBeCloseTo(
      -0.2
    ) // 4p cond
  })
  it('HormonePunk', () => {
    const data = testCharacterData('HormonePunk')
    data.push(
      cond('HormonePunk', conditionals.HormonePunk.entering_combat.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.initial.atk_).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.combat.atk_).val).toBeCloseTo(0.25) //4p passive
  })
  it('InfernoMetal', () => {
    const data = testCharacterData('InfernoMetal')
    data.push(
      cond(
        'InfernoMetal',
        conditionals.InfernoMetal.hitting_burning_enemy.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dmg_.fire).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.crit_).val).toBeCloseTo(0.05 + 0.28)
  })
  it('PhaethonsMelody', () => {
    const data = testCharacterData('PhaethonsMelody')
    data.push(
      cond(
        'PhaethonsMelody',
        conditionals.PhaethonsMelody.squad_use_ex.name,
        1
      ),
      cond(
        'PhaethonsMelody',
        conditionals.PhaethonsMelody.not_char_use_ex.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.anomMas).val).toBeCloseTo(94 * 1.08) // 2p passive
    expect(calc.compute(anby.final.anomProf).val).toBeCloseTo(93 + 45)
    expect(calc.compute(anby.final.dmg_.ether).val).toBeCloseTo(0.25)
  })
  it('PolarMetal no cond', () => {
    const data = testCharacterData('PolarMetal')

    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dmg_.ice).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.dmg_.basic[0]).val).toBeCloseTo(0.2)
    expect(calc.compute(anby.final.dmg_.basic[0]).val).toBeCloseTo(0.2)
  })
  it('PolarMetal with cond', () => {
    const data = testCharacterData('PolarMetal')
    data.push(
      cond('PolarMetal', conditionals.PolarMetal.freeze_shatter.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dmg_.ice).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.final.dmg_.basic[0]).val).toBeCloseTo(0.2 * 2)
    expect(calc.compute(anby.final.dmg_.basic[0]).val).toBeCloseTo(0.2 * 2)
  })
  it('ProtoPunk', () => {
    const data = testCharacterData('ProtoPunk')
    data.push(
      cond(
        'ProtoPunk',
        conditionals.ProtoPunk.def_assist_or_evasive_assist.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.shield_).val).toBeCloseTo(0.15) // 2p passive
    expect(calc.compute(anby.final.common_dmg_).val).toBeCloseTo(0.15)
  })
  it('PufferElectro', () => {
    const data = testCharacterData('PufferElectro')
    data.push(
      cond('PufferElectro', conditionals.PufferElectro.launching_ult.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.pen_).val).toBeCloseTo(0.08) // 2p passive
    expect(calc.compute(anby.final.dmg_.ult[0]).val).toBeCloseTo(0.2) // 4p passive
    expect(calc.compute(anby.combat.atk_).val).toBeCloseTo(0.15) // 4p cond
  })
  it('ShockstarDisco', () => {
    const data = testCharacterData('ShockstarDisco')
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dazeInc_.basic[0]).val).toBeCloseTo(0.2) // 4p passive
    expect(calc.compute(anby.final.dazeInc_.dash[0]).val).toBeCloseTo(0.2) // 4p passive
    expect(calc.compute(anby.final.dazeInc_.dodgeCounter[0]).val).toBeCloseTo(
      // 4p passive
      0.2
    )
  })
  it('SoulRock', () => {
    const data = testCharacterData('SoulRock')
    data.push(cond('SoulRock', conditionals.SoulRock.hitLostHp.name, 1))
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.initial.def_).val).toBeCloseTo(0.16) // 2p passive
    expect(calc.compute(anby.final.dmg_red_).val).toBeCloseTo(0.4) // 4p cond
  })
  it('SwingJazz', () => {
    const data = testCharacterData('SwingJazz', undefined, [
      ownBuff.initial.anomMas.add(25),
    ])
    data.push(cond('SwingJazz', conditionals.SwingJazz.chain_or_ult.name, 1))
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.initial.enerRegen_).val).toBeCloseTo(0.2) // 2p
    expect(calc.compute(anby.final.common_dmg_).val).toBeCloseTo(0.15)
  })
  it('ThunderMetal', () => {
    const data = testCharacterData('ThunderMetal')
    data.push(
      cond('ThunderMetal', conditionals.ThunderMetal.enemy_shocked.name, 1)
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.dmg_.electric).val).toBeCloseTo(0.1) // 2p passive
    expect(calc.compute(anby.combat.atk_).val).toBeCloseTo(0.28) // 4p cond
  })
  it('WoodpeckerElectro', () => {
    const data = testCharacterData('WoodpeckerElectro')
    data.push(
      cond(
        'WoodpeckerElectro',
        conditionals.WoodpeckerElectro.crit_basic_dodge_ex.name,
        3
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: 'Anby', dst: 'Anby' })
    const anby = convert(ownTag, { et: 'own', src: 'Anby' })
    expect(calc.compute(anby.final.crit_).val).toBeCloseTo(0.05 + 0.08) // 2p passive
    expect(calc.compute(anby.combat.atk_).val).toBeCloseTo(0.09 * 3) // 4p cond
  })
})

describe('MonumentOfTheStar', () => {
  // Sunbringer is a Fire agent whose hits are Sharp DMG
  const charKey: CharacterKey = 'Sunbringer'
  const sunbringer = convert(ownTag, { et: 'own', src: charKey })

  /** Sunbringer wearing `count` pieces of the set. 0 is the same agent without the set */
  function wearing(count: number, extraData: TagMapNodeEntries = []) {
    const data = testCharacterData('MonumentOfTheStar', undefined, undefined, {
      charKey,
      count,
    })
    data.push(...extraData)
    return new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: charKey, dst: charKey })
  }

  /** How much `count` pieces of the set add to a stat of Sunbringer */
  function gain(count: number, stat: Read) {
    return wearing(count).compute(stat).val - wearing(0).compute(stat).val
  }

  it('gives DEF +16% and CRIT Rate +12% with 4 pieces', () => {
    expect(gain(4, sunbringer.initial.def_)).toBeCloseTo(0.16)
    expect(gain(4, sunbringer.final.crit_)).toBeCloseTo(0.12)
  })

  it('gives 20% Sharp DMG DEF ignore to Fire only with 4 pieces', () => {
    const with4 = wearing(4)
    const { sharp_defIgn_ } = sunbringer.final
    expect(with4.compute(sharp_defIgn_.fire).val).toBeCloseTo(0.2)
    expect(with4.compute(sharp_defIgn_.electric).val).toBeCloseTo(0)
  })

  it('gives only the DEF bonus with 2 pieces', () => {
    expect(gain(2, sunbringer.initial.def_)).toBeCloseTo(0.16)
    expect(gain(2, sunbringer.final.crit_)).toBeCloseTo(0)
    expect(gain(2, sunbringer.final.sharp_defIgn_.fire)).toBeCloseTo(0)
  })

  describe('DEF multiplier of a hit', () => {
    // Level factor of a level 60 agent
    const levelFactor = 794
    /** The DEF multiplier the game formula gives when `defIgn_` of the enemy's DEF is ignored */
    const expected = (defIgn_: number) =>
      levelFactor / (enemyDef * (1 - defIgn_) + levelFactor)

    type SunbringerFormula = keyof typeof formulas.Sunbringer
    const fireSharpHit: SunbringerFormula =
      'UltimateFaceTheRoadAheadTogether_0:sharpDmg'

    /**
     * The share of a hit's DMG that is left after the enemy's DEF:
     * its DMG against the enemy, over its DMG against the same enemy with 0 DEF
     */
    function dmgShareAfterDef(
      count: number,
      formula: SunbringerFormula,
      extraData: TagMapNodeEntries = []
    ) {
      const dmg = (calc: Calculator) =>
        calc.compute(read(formulas.Sunbringer[formula].tag as Tag, undefined))
          .val
      // Cancels the DEF of the test enemy
      const noDef = enemy.common.def.add(-enemyDef)
      return (
        dmg(wearing(count, extraData)) /
        dmg(wearing(count, [...extraData, noDef]))
      )
    }

    it('ignores 20% of the enemy DEF on Fire Sharp DMG with 4 pieces', () => {
      expect(dmgShareAfterDef(0, fireSharpHit)).toBeCloseTo(expected(0))
      expect(dmgShareAfterDef(4, fireSharpHit)).toBeCloseTo(expected(0.2))
    })

    it("adds to Sunbringer's own DEF ignore", () => {
      // Eternal Day ignores 20% DEF at Core Skill F
      const eternalDay = [
        conditionalEntries(
          charKey,
          charKey,
          null
        )(conditionals.Sunbringer.eternalDay.name, 1),
      ]
      expect(dmgShareAfterDef(0, fireSharpHit, eternalDay)).toBeCloseTo(
        expected(0.2)
      )
      expect(dmgShareAfterDef(4, fireSharpHit, eternalDay)).toBeCloseTo(
        expected(0.4)
      )
    })

    it('leaves Fire DMG that is not Sharp DMG unchanged', () => {
      for (const formula of ['standardDmgInst', 'anomalyDmgInst'] as const) {
        expect(dmgShareAfterDef(0, formula)).toBeCloseTo(expected(0))
        expect(dmgShareAfterDef(4, formula)).toBeCloseTo(expected(0))
      }
    })
  })
})
