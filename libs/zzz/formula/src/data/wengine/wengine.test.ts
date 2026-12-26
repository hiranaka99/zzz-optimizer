import { prettify } from '@genshin-optimizer/common/util'
import { compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  SpecialtyKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import {
  charTagMapNodeEntries,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
} from '../..'
import { Calculator } from '../../calculator'
import {
  BashfulDemon,
  BlazingLaurel,
  BoxCutter,
  BunnyBand,
  CrimsonMoonCasket,
  DeepSeaVisitor,
  DemaraBatteryMarkII,
  DragonfireMirage,
  DrillRigRedAxis,
  ElectroLipGloss,
  ElegantVanity,
  FlamemakerShaker,
  FusionCompiler,
  HailstormShrine,
  HeartstringNocturne,
  HellfireGears,
  Housekeeper,
  IceJadeTeapot,
  IdentityBase,
  IridescentStarsong,
  JoyauDore,
  KaboomTheCannon,
  LunarDecrescent,
  LunarPleniluna,
  MagneticStormAlpha,
  MagneticStormBravo,
  MarcatoDesire,
  OriginalTransmorpher,
  PeacekeeperSpecialized,
  RainforestGourmet,
  RequiemAraneae,
  ReverbMarkI,
  ReverbMarkII,
  ReverbMarkIII,
  RiotSuppressorMarkVI,
  RoaringRide,
  SeveredInnocence,
  SharpenedStinger,
} from '../../meta'
import { enableDebugValues, keys, values } from '..'
import type { Read } from '../util'
import {
  conditionalEntries,
  convert,
  enemy,
  enemyDebuff,
  own,
  ownTag,
  type Tag,
  type TagMapNodeEntries,
} from '../util'

enableDebugValues()
const specialtyMap: Record<SpecialtyKey, CharacterKey> = {
  attack: 'Billy',
  stun: 'Anby',
  anomaly: 'Piper',
  support: 'Nicole',
  defense: 'Ben',
  rupture: 'Yixuan',
  armorer: 'Sunbringer',
}

function testCharacterData(
  wengineKey: WengineKey,
  characterKey: CharacterKey = specialtyMap[getWengineStat(wengineKey).type]
) {
  const data: TagMapNodeEntries = [
    ...teamData([characterKey]),
    ...withMember(
      characterKey,
      ...charTagMapNodeEntries({
        level: 60,
        promotion: 5,
        key: characterKey,
        mindscape: 0,
        potential: 0,
        basic: 0,
        dodge: 0,
        special: 0,
        assist: 0,
        chain: 0,
        core: 0,
      }),
      ...wengineTagMapNodeEntries({
        key: wengineKey,
        level: 60,
        modification: 5,
        phase: 5,
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.res_.electric.add(0.1),
    enemyDebuff.common.resRed_.electric.add(0.15),
    enemyDebuff.common.dmgInc_.add(0.1),
    enemyDebuff.common.dmgRed_.add(0.15),
    enemyDebuff.common.stun_.add(1.5),
  ]
  return { data, characterKey }
}

function cond(
  characterKey: CharacterKey,
  wKey: WengineKey,
  name: string,
  value: number
) {
  return conditionalEntries(wKey, characterKey, null)(name, value)
}
// biome-ignore lint/correctness/noUnusedVariables: helper util for tests
function printDebug(calc: Calculator, read: Read) {
  console.log(prettify(calc.toDebug().compute(read)))
}

describe('Disc sheets test', () => {
  it('BashfulDemon', () => {
    const { data, characterKey } = testCharacterData('BashfulDemon')
    data.push(
      cond(
        characterKey,
        'BashfulDemon',
        BashfulDemon.conditionals.launch_ex_attack.name,
        4
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.ice).val).toBeCloseTo(0.24) // passive
    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(4 * 0.032) // cond
  })

  // BigCyliner should be here but no conds

  it('BlazingLaurel', () => {
    const { data, characterKey } = testCharacterData('BlazingLaurel')
    data.push(
      cond(
        characterKey,
        'BlazingLaurel',
        BlazingLaurel.conditionals.quickOrPerfectAssistUsed.name,
        1
      ),
      cond(
        characterKey,
        'BlazingLaurel',
        BlazingLaurel.conditionals.wilt.name,
        30
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    // expect(calc.compute(char.final.impact_).val).toBeCloseTo(0.4)
    // Base + W-engine cond
    expect(calc.compute(char.final.crit_dmg_.ice).val).toBeCloseTo(
      0.5 + 30 * 0.024
    )
    expect(calc.compute(char.final.crit_dmg_.fire).val).toBeCloseTo(
      0.5 + 30 * 0.024
    )
  })

  it('BoxCutter', () => {
    const { data, characterKey } = testCharacterData('BoxCutter')
    data.push(
      cond(
        characterKey,
        'BoxCutter',
        BoxCutter.conditionals.launchedAftershock.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.physical).val).toBeCloseTo(0.24)
  })

  it('BunnyBand', () => {
    const { data, characterKey } = testCharacterData('BunnyBand')
    data.push(
      cond(
        characterKey,
        'BunnyBand',
        BunnyBand.conditionals.wearerShielded.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.hp_).val).toBeCloseTo(0.128)
    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.16)
  })

  it('CannonRotor', () => {
    const { data, characterKey } = testCharacterData('CannonRotor')
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.12)
  })

  describe('CrimsonMoonCasket', () => {
    /**
     * Anby and Lycaon (both Stun) with Billy; `wearers` hold Crimson Moon
     * Casket at phase 5 and have triggered it when `triggered` is 1
     */
    function squadMemberStats(
      wearers: readonly CharacterKey[],
      triggered: 0 | 1
    ) {
      const members: CharacterKey[] = ['Anby', 'Lycaon', 'Billy']
      const data: TagMapNodeEntries = [
        ...teamData(members),
        ...members.flatMap((characterKey) =>
          withMember(
            characterKey,
            ...charTagMapNodeEntries({
              level: 60,
              promotion: 5,
              key: characterKey,
              mindscape: 0,
              potential: 0,
              basic: 0,
              dodge: 0,
              special: 0,
              assist: 0,
              chain: 0,
              core: 0,
            }),
            ...(wearers.includes(characterKey)
              ? wengineTagMapNodeEntries({
                  key: 'CrimsonMoonCasket',
                  level: 60,
                  modification: 5,
                  phase: 5,
                })
              : [])
          )
        ),
        ...wearers.map((characterKey) =>
          cond(
            characterKey,
            'CrimsonMoonCasket',
            CrimsonMoonCasket.conditionals.windExSpecialUsed.name,
            triggered
          )
        ),
      ]
      const calc = new Calculator(keys, values, compileTagMapValues(keys, data))
      return (characterKey: CharacterKey) => {
        const member = calc.withTag({ src: characterKey, dst: characterKey })
        const { final } = convert(ownTag, { et: 'own', src: characterKey })
        return {
          common_dmg_: member.compute(final.common_dmg_).val,
          crit_: member.compute(final.crit_).val,
          wind_resIgn_: member.compute(final.direct_resIgn_.wind).val,
          dazeInc_: member.compute(final.dazeInc_).val,
        }
      }
    }

    // Phase 5 values: HakushinData `weapon/14162.json` (3.4, c89ce79)
    it('gives the other squad members +32% DMG, not the wearer', () => {
      const on = squadMemberStats(['Anby'], 1)
      expect(on('Anby').common_dmg_).toBeCloseTo(0)
      expect(on('Lycaon').common_dmg_).toBeCloseTo(0.32)
      expect(on('Billy').common_dmg_).toBeCloseTo(0.32)
    })

    it('gives every member +32% DMG once when two members wear it', () => {
      const on = squadMemberStats(['Anby', 'Lycaon'], 1)
      for (const member of ['Anby', 'Lycaon', 'Billy'] as const)
        expect(on(member).common_dmg_).toBeCloseTo(0.32)
    })

    it('gives no squad DMG before the trigger', () => {
      const off = squadMemberStats(['Anby', 'Lycaon'], 0)
      for (const member of ['Anby', 'Lycaon', 'Billy'] as const)
        expect(off(member).common_dmg_).toBeCloseTo(0)
    })

    it("keeps the wearer's CRIT Rate, Wind RES ignore and Daze bonuses", () => {
      const off = squadMemberStats([], 0)('Anby')
      const passive = squadMemberStats(['Anby'], 0)('Anby')
      const on = squadMemberStats(['Anby'], 1)('Anby')
      expect(passive.crit_ - off.crit_).toBeCloseTo(0.32)
      expect(passive.wind_resIgn_ - off.wind_resIgn_).toBeCloseTo(0.24)
      expect(passive.dazeInc_ - off.dazeInc_).toBeCloseTo(0)
      expect(on.crit_ - off.crit_).toBeCloseTo(0.32)
      expect(on.wind_resIgn_ - off.wind_resIgn_).toBeCloseTo(0.24)
      expect(on.dazeInc_ - off.dazeInc_).toBeCloseTo(0.256)
    })
  })

  it('DeepSeaVisitor', () => {
    const { data, characterKey } = testCharacterData('DeepSeaVisitor')
    data.push(
      cond(
        characterKey,
        'DeepSeaVisitor',
        DeepSeaVisitor.conditionals.basicHit.name,
        1
      ),
      cond(
        characterKey,
        'DeepSeaVisitor',
        DeepSeaVisitor.conditionals.iceDashAtkHit.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.ice).val).toBeCloseTo(0.5)
    expect(calc.compute(char.combat.crit_).val).toBeCloseTo(0.2 + 0.2)
  })

  it('DemaraBatteryMarkII', () => {
    const { data, characterKey } = testCharacterData('DemaraBatteryMarkII')
    data.push(
      cond(
        characterKey,
        'DemaraBatteryMarkII',
        DemaraBatteryMarkII.conditionals.dodgeCounterOrAssistHit.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.electric).val).toBeCloseTo(0.24)
    expect(calc.compute(char.combat.enerGenRate_).val).toBeCloseTo(0.275)
    expect(calc.compute(char.combat.enerRegen_).val).toBeCloseTo(0)
  })

  it('DragonfireMirage', () => {
    const finalStats = (exSpecialOrEnterCombat: 0 | 1) => {
      const { data, characterKey } = testCharacterData('DragonfireMirage')
      data.push(
        cond(
          characterKey,
          'DragonfireMirage',
          DragonfireMirage.conditionals.exSpecialOrEnterCombat.name,
          exSpecialOrEnterCombat
        )
      )
      const calc = new Calculator(
        keys,
        values,
        compileTagMapValues(keys, data)
      ).withTag({ src: characterKey, dst: characterKey })
      const { final } = convert(ownTag, { et: 'own', src: characterKey })
      return {
        crit_: calc.compute(final.crit_).val,
        fire_dmg_: calc.compute(final.dmg_.fire).val,
        fire_sharp_dmg_: calc.compute(final.sharp_dmg_.fire).val,
        electric_dmg_: calc.compute(final.dmg_.electric).val,
        electric_sharp_dmg_: calc.compute(final.sharp_dmg_.electric).val,
      }
    }
    const off = finalStats(0)
    const on = finalStats(1)

    // Sunbringer's own CRIT Rate: base + Core Passive (35% of the 50% base
    // CRIT DMG)
    const ownCrit_ = 0.05 + 0.5 * 0.35

    // Passive
    expect(off.crit_).toBeCloseTo(ownCrit_ + 0.28)
    expect(on.crit_).toBeCloseTo(ownCrit_ + 0.28)

    // The equipper uses an EX Special Attack or enters combat
    expect(off.fire_dmg_).toBeCloseTo(0)
    expect(off.fire_sharp_dmg_).toBeCloseTo(0)
    expect(on.fire_dmg_).toBeCloseTo(0.32)
    expect(on.fire_sharp_dmg_).toBeCloseTo(0.16)

    // Only Fire is buffed
    expect(on.electric_dmg_).toBeCloseTo(0)
    expect(on.electric_sharp_dmg_).toBeCloseTo(0)
  })

  it('DrillRigRedAxis', () => {
    const { data, characterKey } = testCharacterData('DrillRigRedAxis')
    data.push(
      cond(
        characterKey,
        'DrillRigRedAxis',
        DrillRigRedAxis.conditionals.exSpecialOrChainUsed.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.electric.basic[0]).val).toBeCloseTo(0.8)
    expect(calc.compute(char.final.dmg_.electric.dash[0]).val).toBeCloseTo(0.8)
    expect(calc.compute(char.final.dmg_.electric.special[0]).val).toBeCloseTo(0)
    expect(calc.compute(char.final.dmg_.fire.basic[0]).val).toBeCloseTo(0)

    // One row covers both damage types
    expect(Object.keys(DrillRigRedAxis.buffs)).toEqual([
      'basic_dash_electric_dmg_',
    ])
    expect(
      calc.compute(
        read(DrillRigRedAxis.buffs.basic_dash_electric_dmg_.tag, undefined)
      ).val
    ).toBeCloseTo(0.8)
  })

  it('ElectroLipGloss', () => {
    const { data, characterKey } = testCharacterData('ElectroLipGloss')
    data.push(
      cond(
        characterKey,
        'ElectroLipGloss',
        ElectroLipGloss.conditionals.anomalyOnEnemy.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.16)
    expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0.25)
  })

  it('ElegantVanity', () => {
    const { data, characterKey } = testCharacterData('ElegantVanity')
    data.push(
      cond(
        characterKey,
        'ElegantVanity',
        ElegantVanity.conditionals.consumed25Energy.name,
        2
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(2 * 0.16)
  })

  it('FlamemakerShaker', () => {
    const { data, characterKey } = testCharacterData('FlamemakerShaker')
    data.push(
      cond(
        characterKey,
        'FlamemakerShaker',
        FlamemakerShaker.conditionals.offField.name,
        1
      ),
      cond(
        characterKey,
        'FlamemakerShaker',
        FlamemakerShaker.conditionals.exSpecialAssistHits.name,
        10
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.enerRegen).val).toBeCloseTo(1.2)
    expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(10 * 0.07 * 2)
    expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(100)
  })

  it('FusionCompiler', () => {
    const { data, characterKey } = testCharacterData('FusionCompiler')
    data.push(
      cond(
        characterKey,
        'FusionCompiler',
        FusionCompiler.conditionals.specialUsed.name,
        3
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.24)
    expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(3 * 50)
  })

  it('GildedBlossom', () => {
    const { data, characterKey } = testCharacterData('GildedBlossom')
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.096)
    expect(calc.compute(char.final.dmg_.exSpecial[0]).val).toBeCloseTo(0.24)
  })

  it('HailstormShrine', () => {
    const { data, characterKey } = testCharacterData('HailstormShrine')
    data.push(
      cond(
        characterKey,
        'HailstormShrine',
        HailstormShrine.conditionals.exSpecialOrAnomaly.name,
        2
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    // Base + passive
    expect(calc.compute(char.final.crit_dmg_).val).toBeCloseTo(0.5 + 0.8)
    expect(calc.compute(char.final.dmg_.ice).val).toBeCloseTo(2 * 0.32)
  })

  it('HeartstringNocturne', () => {
    const { data, characterKey } = testCharacterData('HeartstringNocturne')
    data.push(
      cond(
        characterKey,
        'HeartstringNocturne',
        HeartstringNocturne.conditionals.heartstring.name,
        2
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    // Base + passive
    expect(calc.compute(char.final.crit_dmg_).val).toBeCloseTo(0.5 + 0.8)
    expect(calc.compute(char.final.resIgn_.fire.chain[0]).val).toBeCloseTo(
      2 * 0.2
    )
    expect(calc.compute(char.final.resIgn_.fire.ult[0]).val).toBeCloseTo(
      2 * 0.2
    )
  })

  it('HellfireGears', () => {
    const { data, characterKey } = testCharacterData('HellfireGears')
    data.push(
      cond(
        characterKey,
        'HellfireGears',
        HellfireGears.conditionals.offField.name,
        1
      ),
      cond(
        characterKey,
        'HellfireGears',
        HellfireGears.conditionals.exSpecialUsed.name,
        2
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.enerRegen).val).toBeCloseTo(1.2)
    expect(calc.compute(char.combat.impact_).val).toBeCloseTo(2 * 0.2)
  })

  it('Housekeeper', () => {
    const { data, characterKey } = testCharacterData('Housekeeper')
    data.push(
      cond(
        characterKey,
        'Housekeeper',
        Housekeeper.conditionals.offField.name,
        1
      ),
      cond(
        characterKey,
        'Housekeeper',
        Housekeeper.conditionals.exSpecialHits.name,
        15
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.enerRegen).val).toBeCloseTo(0.72)
    expect(calc.compute(char.combat.dmg_.physical).val).toBeCloseTo(15 * 0.048)
  })

  it('IceJadeTeapot', () => {
    const { data, characterKey } = testCharacterData('IceJadeTeapot')
    data.push(
      cond(
        characterKey,
        'IceJadeTeapot',
        IceJadeTeapot.conditionals.teariffic.name,
        30
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.impact_).val).toBeCloseTo(30 * 0.014)
    expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0.32)
  })

  it('IdentityBase', () => {
    const { data, characterKey } = testCharacterData('IdentityBase')
    data.push(
      cond(
        characterKey,
        'IdentityBase',
        IdentityBase.conditionals.equipperAttacked.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.def_).val).toBeCloseTo(0.32)
  })

  // IdentityInflection should be here but no conds

  describe('IridescentStarsong', () => {
    function finalStats(
      characterKey: CharacterKey,
      shieldGranted: 0 | 1,
      aftershockStacks: number
    ) {
      const { data } = testCharacterData('IridescentStarsong', characterKey)
      data.push(
        cond(
          characterKey,
          'IridescentStarsong',
          IridescentStarsong.conditionals.shieldGranted.name,
          shieldGranted
        ),
        cond(
          characterKey,
          'IridescentStarsong',
          IridescentStarsong.conditionals.aftershock.name,
          aftershockStacks
        )
      )
      const calc = new Calculator(
        keys,
        values,
        compileTagMapValues(keys, data)
      ).withTag({ src: characterKey, dst: characterKey })
      const { final } = convert(ownTag, { et: 'own', src: characterKey })
      return {
        shield_: calc.compute(final.shield_).val,
        laceration_dmg_: calc.compute(final.laceration_dmg_).val,
        common_dmg_: calc.compute(final.common_dmg_).val,
      }
    }

    it('increases Shield granted by the equipper as a passive', () => {
      const stats = finalStats('Ben', 0, 0)
      expect(stats.shield_).toBeCloseTo(0.24)
      // No squad buff while both conditionals are off
      const billy = finalStats('Billy', 0, 0)
      expect(stats.laceration_dmg_).toBeCloseTo(billy.laceration_dmg_)
      expect(stats.common_dmg_).toBeCloseTo(0)
    })

    it('increases Laceration DMG once the equipper grants a Shield', () => {
      // Every agent starts with a base Laceration DMG, so compare the toggle
      const off = finalStats('Ben', 0, 0).laceration_dmg_
      const on = finalStats('Ben', 1, 0).laceration_dmg_
      expect(on - off).toBeCloseTo(0.24)
      expect(finalStats('Ben', 1, 0).common_dmg_).toBeCloseTo(0)
    })

    it('increases DMG per Aftershock stack, up to 2 stacks', () => {
      expect(finalStats('Ben', 0, 0).common_dmg_).toBeCloseTo(0)
      expect(finalStats('Ben', 0, 1).common_dmg_).toBeCloseTo(0.136)
      expect(finalStats('Ben', 0, 2).common_dmg_).toBeCloseTo(0.272)
    })

    it('adds nothing when the equipper is not a Defense agent', () => {
      const off = finalStats('Billy', 0, 0)
      const on = finalStats('Billy', 1, 2)
      expect(on.shield_).toBeCloseTo(0)
      expect(on.laceration_dmg_).toBeCloseTo(off.laceration_dmg_)
      expect(on.common_dmg_).toBeCloseTo(0)
    })

    /** Ben and Caesar (both Defense); `equippers` hold Iridescent Starsong */
    function squadMemberStats(
      equippers: readonly CharacterKey[],
      shieldGranted: 0 | 1,
      aftershockStacks: number
    ) {
      const members: CharacterKey[] = ['Ben', 'Caesar']
      const data: TagMapNodeEntries = [
        ...teamData(members),
        ...members.flatMap((characterKey) =>
          withMember(
            characterKey,
            ...charTagMapNodeEntries({
              level: 60,
              promotion: 5,
              key: characterKey,
              mindscape: 0,
              potential: 0,
              basic: 0,
              dodge: 0,
              special: 0,
              assist: 0,
              chain: 0,
              core: 0,
            }),
            ...(equippers.includes(characterKey)
              ? wengineTagMapNodeEntries({
                  key: 'IridescentStarsong',
                  level: 60,
                  modification: 5,
                  phase: 5,
                })
              : [])
          )
        ),
        ...equippers.flatMap((characterKey) => [
          cond(
            characterKey,
            'IridescentStarsong',
            IridescentStarsong.conditionals.shieldGranted.name,
            shieldGranted
          ),
          cond(
            characterKey,
            'IridescentStarsong',
            IridescentStarsong.conditionals.aftershock.name,
            aftershockStacks
          ),
        ]),
      ]
      const calc = new Calculator(keys, values, compileTagMapValues(keys, data))
      return (characterKey: CharacterKey) => {
        const member = calc.withTag({ src: characterKey, dst: characterKey })
        const { final } = convert(ownTag, { et: 'own', src: characterKey })
        return {
          laceration_dmg_: member.compute(final.laceration_dmg_).val,
          common_dmg_: member.compute(final.common_dmg_).val,
        }
      }
    }

    it('gives a teammate who does not equip it both squad buffs', () => {
      const off = squadMemberStats(['Ben'], 0, 0)('Caesar')
      const on = squadMemberStats(['Ben'], 1, 2)('Caesar')
      expect(on.laceration_dmg_ - off.laceration_dmg_).toBeCloseTo(0.24)
      expect(on.common_dmg_).toBeCloseTo(0.272)
    })

    it('applies each squad buff once when two members equip it', () => {
      const off = squadMemberStats(['Ben', 'Caesar'], 0, 0)
      const on = squadMemberStats(['Ben', 'Caesar'], 1, 2)
      for (const member of ['Ben', 'Caesar'] as const) {
        expect(
          on(member).laceration_dmg_ - off(member).laceration_dmg_
        ).toBeCloseTo(0.24)
        expect(on(member).common_dmg_).toBeCloseTo(0.272)
      }
    })
  })

  // Phase-5 text, dm-localization/assets/locales/en/wengine_JoyauDore_gen.json:
  // +110 AP; Vortex and Windswept DMG +11% per stack, up to 2; at 2 stacks all
  // squad members gain 96 AP, one instance per squad.
  describe('JoyauDore', () => {
    /** `members` with Joyau Dore on each of `equippers`, each at `stacks` */
    function squadStats(
      members: readonly CharacterKey[],
      equippers: readonly CharacterKey[],
      stacks: number
    ) {
      const data: TagMapNodeEntries = [
        ...teamData(members),
        ...members.flatMap((characterKey) =>
          withMember(
            characterKey,
            ...charTagMapNodeEntries({
              level: 60,
              promotion: 5,
              key: characterKey,
              mindscape: 0,
              potential: 0,
              basic: 0,
              dodge: 0,
              special: 0,
              assist: 0,
              chain: 0,
              core: 0,
            }),
            ...(equippers.includes(characterKey)
              ? wengineTagMapNodeEntries({
                  key: 'JoyauDore',
                  level: 60,
                  modification: 5,
                  phase: 5,
                })
              : [])
          )
        ),
        ...equippers.map((characterKey) =>
          cond(
            characterKey,
            'JoyauDore',
            JoyauDore.conditionals.windExSpecialUsed.name,
            stacks
          )
        ),
      ]
      const calc = new Calculator(keys, values, compileTagMapValues(keys, data))
      return (characterKey: CharacterKey) => {
        const member = calc.withTag({ src: characterKey, dst: characterKey })
        const { final } = convert(ownTag, { et: 'own', src: characterKey })
        const bonus = (tag: Tag) => member.compute(final.buff_.withTag(tag)).val
        return {
          anomProf: member.compute(final.anomProf).val,
          vortex: bonus({ attribute: 'fire', damageType1: 'vortex' }),
          windswept: bonus({ attribute: 'wind', damageType1: 'anomaly' }),
          windAbloom: bonus({
            attribute: 'wind',
            damageType1: 'anomaly',
            damageType2: 'abloom',
          }),
          windDisorder: bonus({ attribute: 'wind', damageType1: 'disorder' }),
        }
      }
    }

    // Remielle's Attribute Flux follows the next slot, including last-to-first.
    // Piper cannot use that conversion even in the same squad.
    it.each([
      ['Velina', ['Velina', 'Anby'], 0, 0, 0],
      ['Velina', ['Velina', 'Anby'], 1, 0.11, 0],
      ['Velina', ['Velina', 'Anby'], 2, 0.22, 96],
      ['Remielle', ['Remielle', 'Velina', 'Anby'], 1, 0.11, 0],
      ['Remielle', ['Velina', 'Anby', 'Remielle'], 2, 0.22, 96],
      ['Remielle', ['Remielle', 'Anby', 'Velina'], 2, 0, 0],
      ['Remielle', ['Remielle'], 2, 0, 0],
      ['Piper', ['Piper', 'Remielle', 'Velina'], 2, 0, 0],
    ] as const)(
      'uses %s’s EX Special damage attribute in %j at %i stacks',
      (key, squad, stacks, bonus, teamAnomProf) => {
        const none = squadStats(squad, [], 0)
        const equipped = squadStats(squad, [key], stacks)
        const base = none(key)
        const wearer = equipped(key)
        expect(wearer.vortex - base.vortex).toBeCloseTo(bonus)
        expect(wearer.windswept - base.windswept).toBeCloseTo(bonus)
        expect(wearer.windAbloom - base.windAbloom).toBeCloseTo(bonus)
        expect(wearer.windDisorder).toBeCloseTo(base.windDisorder)
        for (const member of squad)
          expect(equipped(member).anomProf - none(member).anomProf).toBeCloseTo(
            teamAnomProf + (member === key ? 110 : 0)
          )
      }
    )

    it('grants squad Anomaly Proficiency once when both wearers trigger', () => {
      const squad: CharacterKey[] = ['Remielle', 'Velina', 'Anby']
      const none = squadStats(squad, [], 0)
      const both = squadStats(squad, ['Remielle', 'Velina'], 2)
      for (const member of ['Remielle', 'Velina'] as const) {
        expect(both(member).vortex - none(member).vortex).toBeCloseTo(0.22)
        expect(both(member).anomProf - none(member).anomProf).toBeCloseTo(
          110 + 96
        )
      }
      expect(both('Anby').anomProf - none('Anby').anomProf).toBeCloseTo(96)
    })
  })

  it('KaboomTheCannon', () => {
    const { data, characterKey } = testCharacterData('KaboomTheCannon')
    data.push(
      cond(
        characterKey,
        'KaboomTheCannon',
        KaboomTheCannon.conditionals.allyHitsEnemy.name,
        4
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(4 * 0.04)
  })

  it('LunarDecrescent', () => {
    const { data, characterKey } = testCharacterData('LunarDecrescent')
    data.push(
      cond(
        characterKey,
        'LunarDecrescent',
        LunarDecrescent.conditionals.chainOrUltUsed.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0.25)
  })

  // LunarNoviluna should be here but no conds

  it('LunarPleniluna', () => {
    const { data, characterKey } = testCharacterData('LunarPleniluna')
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.final.dmg_.basic[0]).val).toBeCloseTo(0.2)
    expect(calc.compute(char.final.dmg_.dash[0]).val).toBeCloseTo(0.2)
    expect(calc.compute(char.final.dmg_.dodgeCounter[0]).val).toBeCloseTo(0.2)
    expect(calc.compute(char.final.dmg_.special[0]).val).toBeCloseTo(0)

    // One row covers all three damage types
    expect(Object.keys(LunarPleniluna.buffs)).toEqual([
      'basic_dash_dodgeCounter_dmg_',
    ])
    expect(
      calc.compute(
        read(LunarPleniluna.buffs.basic_dash_dodgeCounter_dmg_.tag, undefined)
      ).val
    ).toBeCloseTo(0.2)
  })

  it('MagneticStormAlpha', () => {
    const { data, characterKey } = testCharacterData('MagneticStormAlpha')
    data.push(
      cond(
        characterKey,
        'MagneticStormAlpha',
        MagneticStormAlpha.conditionals.anomalyBuildupIncreased.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.anomMas).val).toBeCloseTo(40)
  })

  it('MagneticStormBravo', () => {
    const { data, characterKey } = testCharacterData('MagneticStormBravo')
    data.push(
      cond(
        characterKey,
        'MagneticStormBravo',
        MagneticStormBravo.conditionals.anomalyBuildupIncreased.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(40)
  })

  // MagneticStormCharlie should be here but no conds

  it('MarcatoDesire', () => {
    const { data, characterKey } = testCharacterData('MarcatoDesire')
    data.push(
      cond(
        characterKey,
        'MarcatoDesire',
        MarcatoDesire.conditionals.exSpecialOrChainHitsEnemy.name,
        1
      ),
      cond(
        characterKey,
        'MarcatoDesire',
        MarcatoDesire.conditionals.attributeAnomalyInflicted.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(2 * 0.096)
  })

  it('OriginalTransmorpher', () => {
    const { data, characterKey } = testCharacterData('OriginalTransmorpher')
    data.push(
      cond(
        characterKey,
        'OriginalTransmorpher',
        OriginalTransmorpher.conditionals.equipperHit.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.hp_).val).toBeCloseTo(0.125)
    expect(calc.compute(char.combat.impact_).val).toBeCloseTo(0.16)
  })

  it('PeacekeeperSpecialized', () => {
    const { data, characterKey } = testCharacterData('PeacekeeperSpecialized')
    data.push(
      cond(
        characterKey,
        'PeacekeeperSpecialized',
        PeacekeeperSpecialized.conditionals.shielded.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.enerRegen).val).toBeCloseTo(0.64)
    // TODO: check anomaly buildup
  })

  // TODO: add PreciousFossilizedCore

  it('RainforestGourmet', () => {
    const { data, characterKey } = testCharacterData('RainforestGourmet')
    data.push(
      cond(
        characterKey,
        'RainforestGourmet',
        RainforestGourmet.conditionals.energyConsumed.name,
        10
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(10 * 0.04)
  })

  describe('RequiemAraneae', () => {
    function equippedOn(characterKey: CharacterKey, stacks: number) {
      const { data } = testCharacterData('RequiemAraneae', characterKey)
      data.push(
        cond(
          characterKey,
          'RequiemAraneae',
          RequiemAraneae.conditionals.electricExSpecialUsed.name,
          stacks
        )
      )
      const calc = new Calculator(
        keys,
        values,
        compileTagMapValues(keys, data)
      ).withTag({ src: characterKey, dst: characterKey })
      const char = convert(ownTag, { et: 'own', src: characterKey })
      return { calc, char }
    }

    it('adds Anomaly Proficiency, DMG and Disorder DMG at 3 stacks on an Electric Anomaly agent', () => {
      const { calc, char } = equippedOn('Yanagi', 3)

      expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(144)
      expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0.56)
      expect(calc.compute(char.final.buff_.disorder[0]).val).toBeCloseTo(0.24)
    })

    it('adds only Anomaly Proficiency below 3 stacks', () => {
      const { calc, char } = equippedOn('Yanagi', 2)

      expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(96)
      expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0)
      expect(calc.compute(char.final.buff_.disorder[0]).val).toBeCloseTo(0)
    })

    it('adds nothing on an Anomaly agent who is not Electric', () => {
      const { calc, char } = equippedOn('Piper', 3)

      expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(0)
      expect(calc.compute(char.final.common_dmg_).val).toBeCloseTo(0)
      expect(calc.compute(char.final.buff_.disorder[0]).val).toBeCloseTo(0)
    })
  })

  it('ReverbMarkI', () => {
    const { data, characterKey } = testCharacterData('ReverbMarkI')
    data.push(
      cond(
        characterKey,
        'ReverbMarkI',
        ReverbMarkI.conditionals.exSpecialUsed.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.impact_).val).toBeCloseTo(0.12)
  })

  it('ReverbMarkII', () => {
    const { data, characterKey } = testCharacterData('ReverbMarkII')
    data.push(
      cond(
        characterKey,
        'ReverbMarkII',
        ReverbMarkII.conditionals.exSpecialOrChainUsed.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.anomMas).val).toBeCloseTo(16)
    expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(16)
  })

  it('ReverbMarkIII', () => {
    const { data, characterKey } = testCharacterData('ReverbMarkIII')
    data.push(
      cond(
        characterKey,
        'ReverbMarkIII',
        ReverbMarkIII.conditionals.chainOrUltUsed.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.12)
  })

  it('RiotSuppressorMarkVI', () => {
    const { data, characterKey } = testCharacterData('RiotSuppressorMarkVI')
    data.push(
      cond(
        characterKey,
        'RiotSuppressorMarkVI',
        RiotSuppressorMarkVI.conditionals.charge.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    // Base + wengine bonus
    expect(calc.compute(char.final.crit_).val).toBeCloseTo(0.05 + 0.3)
    expect(calc.compute(char.final.dmg_.ether.basic[0]).val).toBeCloseTo(0.7)
  })

  it('RoaringRide', () => {
    const { data, characterKey } = testCharacterData('RoaringRide')
    data.push(
      cond(characterKey, 'RoaringRide', RoaringRide.conditionals.atk_.name, 1),
      cond(
        characterKey,
        'RoaringRide',
        RoaringRide.conditionals.anomProf.name,
        1
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.atk_).val).toBeCloseTo(0.128)
    expect(calc.compute(char.combat.anomProf).val).toBeCloseTo(64)
    // TODO: check anomaly buildup rate
  })

  it('SeveredInnocence', () => {
    const { data, characterKey } = testCharacterData('SeveredInnocence')
    data.push(
      cond(
        characterKey,
        'SeveredInnocence',
        SeveredInnocence.conditionals.basicSpecialAftershockHit.name,
        3
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    // Base + wengine bonus
    expect(calc.compute(char.combat.crit_dmg_).val).toBeCloseTo(0.48 + 3 * 0.16)
    expect(calc.compute(char.combat.dmg_.electric).val).toBeCloseTo(0.32)
  })

  it('SharpenedStinger', () => {
    const { data, characterKey } = testCharacterData('SharpenedStinger')
    data.push(
      cond(
        characterKey,
        'SharpenedStinger',
        SharpenedStinger.conditionals.predatoryInstinct.name,
        3
      )
    )
    const calc = new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: characterKey, dst: characterKey })
    const char = convert(ownTag, { et: 'own', src: characterKey })

    expect(calc.compute(char.combat.dmg_.physical).val).toBeCloseTo(3 * 0.24)
    // TODO: check anomaly buildup rate
  })
})

describe('A W-Engine on an Agent of another specialty', () => {
  const shownBuffs = (key: WengineKey, wearer?: CharacterKey) => {
    const { data, characterKey } = testCharacterData(key, wearer)
    return new Calculator(keys, values, compileTagMapValues(keys, data))
      .withTag({ src: characterKey, dst: characterKey })
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.sheet === key)
      .map(({ tag }) => tag.name)
  }

  it.each(allWengineKeys)('%s lists no buff', (key) => {
    const other = getWengineStat(key).type === 'stun' ? 'Billy' : 'Anby'
    expect(shownBuffs(key, other)).toEqual([])
  })

  it('lists them on one of its own', () => {
    expect(shownBuffs('ChiefSidekick')).toContain('cond_energyRegen')
    expect(shownBuffs('Timeweaver')).toContain('passive_disorder_dmg_')
  })
})
