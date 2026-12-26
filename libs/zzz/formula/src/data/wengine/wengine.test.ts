import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { DrillRigRedAxis, LunarPleniluna } from '../../meta'
import { squadCalculator } from '../char/testSquad'
import { gearEntries, wearing } from '../testGear'
import { own, type Tag } from '../util'

describe('W-Engine sheets', () => {
  it('BashfulDemon', () => {
    const val = wearing('BashfulDemon', { gearConds: { launch_ex_attack: 4 } })
    expect(val(own.final.dmg_.ice)).toBeCloseTo(0.24) // passive
    expect(val(own.combat.atk_)).toBeCloseTo(4 * 0.032) // cond
  })

  // BigCyliner should be here but no conds

  it('BlazingLaurel', () => {
    const val = wearing('BlazingLaurel', {
      gearConds: { quickOrPerfectAssistUsed: 1, wilt: 30 },
    })
    // Base + W-engine cond
    expect(val(own.final.crit_dmg_.ice)).toBeCloseTo(0.5 + 30 * 0.024)
    expect(val(own.final.crit_dmg_.fire)).toBeCloseTo(0.5 + 30 * 0.024)
  })

  it('BoxCutter', () => {
    const val = wearing('BoxCutter', { gearConds: { launchedAftershock: 1 } })
    expect(val(own.final.dmg_.physical)).toBeCloseTo(0.24)
  })

  it('BunnyBand', () => {
    const val = wearing('BunnyBand', { gearConds: { wearerShielded: 1 } })
    expect(val(own.combat.hp_)).toBeCloseTo(0.128)
    expect(val(own.combat.atk_)).toBeCloseTo(0.16)
  })

  it('CannonRotor', () => {
    const val = wearing('CannonRotor')
    expect(val(own.combat.atk_)).toBeCloseTo(0.12)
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
      const val = wearing(
        'CrimsonMoonCasket',
        (['Anby', 'Lycaon', 'Billy'] as const).map((key) =>
          wearers.includes(key)
            ? { key, gearConds: { windExSpecialUsed: triggered } }
            : { key, count: 0 }
        )
      )
      const { final } = own
      return (key: CharacterKey) => ({
        common_dmg_: val(final.common_dmg_, key),
        crit_: val(final.crit_, key),
        wind_resIgn_: val(final.direct_resIgn_.wind, key),
        dazeInc_: val(final.dazeInc_, key),
      })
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
    const val = wearing('DeepSeaVisitor', {
      gearConds: { basicHit: 1, iceDashAtkHit: 1 },
    })
    expect(val(own.final.dmg_.ice)).toBeCloseTo(0.5)
    expect(val(own.combat.crit_)).toBeCloseTo(0.2 + 0.2)
  })

  it('DemaraBatteryMarkII', () => {
    const val = wearing('DemaraBatteryMarkII', {
      gearConds: { dodgeCounterOrAssistHit: 1 },
    })
    expect(val(own.final.dmg_.electric)).toBeCloseTo(0.24)
  })

  it('DragonfireMirage', () => {
    const finalStats = (exSpecialOrEnterCombat: 0 | 1) => {
      const val = wearing('DragonfireMirage', {
        gearConds: { exSpecialOrEnterCombat },
      })
      const { final } = own
      return {
        crit_: val(final.crit_),
        fire_dmg_: val(final.dmg_.fire),
        fire_sharp_dmg_: val(final.sharp_dmg_.fire),
        electric_dmg_: val(final.dmg_.electric),
        electric_sharp_dmg_: val(final.sharp_dmg_.electric),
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
    const val = wearing('DrillRigRedAxis', {
      gearConds: { exSpecialOrChainUsed: 1 },
    })
    expect(val(own.final.dmg_.electric.basic[0])).toBeCloseTo(0.8)
    expect(val(own.final.dmg_.electric.dash[0])).toBeCloseTo(0.8)
    expect(val(own.final.dmg_.electric.special[0])).toBeCloseTo(0)
    expect(val(own.final.dmg_.fire.basic[0])).toBeCloseTo(0)

    // One row covers both damage types
    expect(Object.keys(DrillRigRedAxis.buffs)).toEqual([
      'basic_dash_electric_dmg_',
    ])
    expect(
      val(read(DrillRigRedAxis.buffs.basic_dash_electric_dmg_.tag, undefined))
    ).toBeCloseTo(0.8)
  })

  it('ElectroLipGloss', () => {
    const val = wearing('ElectroLipGloss', { gearConds: { anomalyOnEnemy: 1 } })
    expect(val(own.combat.atk_)).toBeCloseTo(0.16)
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.25)
  })

  it('ElegantVanity', () => {
    const val = wearing('ElegantVanity', { gearConds: { consumed25Energy: 2 } })
    expect(val(own.final.common_dmg_)).toBeCloseTo(2 * 0.16)
  })

  it('FlamemakerShaker', () => {
    const val = wearing('FlamemakerShaker', {
      gearConds: { offField: 1, exSpecialAssistHits: 10 },
    })
    expect(val(own.combat.enerRegen)).toBeCloseTo(1.2)
    expect(val(own.final.common_dmg_)).toBeCloseTo(10 * 0.07 * 2)
    expect(val(own.combat.anomProf)).toBeCloseTo(100)
  })

  it('FusionCompiler', () => {
    const val = wearing('FusionCompiler', { gearConds: { specialUsed: 3 } })
    expect(val(own.combat.atk_)).toBeCloseTo(0.24)
    expect(val(own.combat.anomProf)).toBeCloseTo(3 * 50)
  })

  it('GildedBlossom', () => {
    const val = wearing('GildedBlossom')
    expect(val(own.combat.atk_)).toBeCloseTo(0.096)
    expect(val(own.final.dmg_.exSpecial[0])).toBeCloseTo(0.24)
  })

  it('HailstormShrine', () => {
    const val = wearing('HailstormShrine', {
      gearConds: { exSpecialOrAnomaly: 2 },
    })
    // Base + passive
    expect(val(own.final.crit_dmg_)).toBeCloseTo(0.5 + 0.8)
    expect(val(own.final.dmg_.ice)).toBeCloseTo(2 * 0.32)
  })

  it('HeartstringNocturne', () => {
    const val = wearing('HeartstringNocturne', {
      gearConds: { heartstring: 2 },
    })
    // Base + passive
    expect(val(own.final.crit_dmg_)).toBeCloseTo(0.5 + 0.8)
  })

  it('HellfireGears', () => {
    const val = wearing('HellfireGears', {
      gearConds: { offField: 1, exSpecialUsed: 2 },
    })
    expect(val(own.combat.enerRegen)).toBeCloseTo(1.2)
    expect(val(own.combat.impact_)).toBeCloseTo(2 * 0.2)
  })

  it('Housekeeper', () => {
    const val = wearing('Housekeeper', {
      gearConds: { offField: 1, exSpecialHits: 15 },
    })
    expect(val(own.combat.enerRegen)).toBeCloseTo(0.72)
    expect(val(own.combat.dmg_.physical)).toBeCloseTo(15 * 0.048)
  })

  it('IceJadeTeapot', () => {
    const val = wearing('IceJadeTeapot', { gearConds: { teariffic: 30 } })
    expect(val(own.combat.impact_)).toBeCloseTo(30 * 0.014)
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.32)
  })

  it('IdentityBase', () => {
    const val = wearing('IdentityBase', { gearConds: { equipperAttacked: 1 } })
    expect(val(own.combat.def_)).toBeCloseTo(0.32)
  })

  // IdentityInflection should be here but no conds

  describe('IridescentStarsong', () => {
    function finalStats(
      characterKey: CharacterKey,
      shieldGranted: 0 | 1,
      aftershockStacks: number
    ) {
      const val = wearing('IridescentStarsong', {
        key: characterKey,
        gearConds: { shieldGranted, aftershock: aftershockStacks },
      })
      const { final } = own
      return {
        shield_: val(final.shield_),
        laceration_dmg_: val(final.laceration_dmg_),
        common_dmg_: val(final.common_dmg_),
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
      const gearConds = { shieldGranted, aftershock: aftershockStacks }
      const val = wearing(
        'IridescentStarsong',
        (['Ben', 'Caesar'] as const).map((key) =>
          equippers.includes(key) ? { key, gearConds } : { key, count: 0 }
        )
      )
      return (key: CharacterKey) => ({
        laceration_dmg_: val(own.final.laceration_dmg_, key),
        common_dmg_: val(own.final.common_dmg_, key),
      })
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
      const val = wearing(
        'JoyauDore',
        members.map((key) =>
          equippers.includes(key)
            ? { key, gearConds: { windExSpecialUsed: stacks } }
            : { key, count: 0 }
        )
      )
      return (key: CharacterKey) => {
        const { final } = own
        const bonus = (tag: Tag) => val(final.buff_.withTag(tag), key)
        return {
          anomProf: val(final.anomProf, key),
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
    const val = wearing('KaboomTheCannon', { gearConds: { allyHitsEnemy: 4 } })
    expect(val(own.combat.atk_)).toBeCloseTo(4 * 0.04)
  })

  it('LunarDecrescent', () => {
    const val = wearing('LunarDecrescent', { gearConds: { chainOrUltUsed: 1 } })
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.25)
  })

  // LunarNoviluna should be here but no conds

  it('LunarPleniluna', () => {
    const val = wearing('LunarPleniluna')
    expect(val(own.final.dmg_.basic[0])).toBeCloseTo(0.2)
    expect(val(own.final.dmg_.dash[0])).toBeCloseTo(0.2)
    expect(val(own.final.dmg_.dodgeCounter[0])).toBeCloseTo(0.2)
    expect(val(own.final.dmg_.special[0])).toBeCloseTo(0)

    // One row covers all three damage types
    expect(Object.keys(LunarPleniluna.buffs)).toEqual([
      'basic_dash_dodgeCounter_dmg_',
    ])
    expect(
      val(
        read(LunarPleniluna.buffs.basic_dash_dodgeCounter_dmg_.tag, undefined)
      )
    ).toBeCloseTo(0.2)
  })

  it('MagneticStormAlpha', () => {
    const val = wearing('MagneticStormAlpha', {
      gearConds: { anomalyBuildupIncreased: 1 },
    })
    expect(val(own.combat.anomMas)).toBeCloseTo(40)
  })

  it('MagneticStormBravo', () => {
    const val = wearing('MagneticStormBravo', {
      gearConds: { anomalyBuildupIncreased: 1 },
    })
    expect(val(own.combat.anomProf)).toBeCloseTo(40)
  })

  // MagneticStormCharlie should be here but no conds

  it('MarcatoDesire', () => {
    const val = wearing('MarcatoDesire', {
      gearConds: { exSpecialOrChainHitsEnemy: 1, attributeAnomalyInflicted: 1 },
    })
    expect(val(own.combat.atk_)).toBeCloseTo(2 * 0.096)
  })

  it('OriginalTransmorpher', () => {
    const val = wearing('OriginalTransmorpher', {
      gearConds: { equipperHit: 1 },
    })
    expect(val(own.combat.hp_)).toBeCloseTo(0.125)
    expect(val(own.combat.impact_)).toBeCloseTo(0.16)
  })

  it('PeacekeeperSpecialized', () => {
    const val = wearing('PeacekeeperSpecialized', {
      gearConds: { shielded: 1 },
    })
    expect(val(own.combat.enerRegen)).toBeCloseTo(0.64)
    // TODO: check anomaly buildup
  })

  // TODO: add PreciousFossilizedCore

  it('RainforestGourmet', () => {
    const val = wearing('RainforestGourmet', {
      gearConds: { energyConsumed: 10 },
    })
    expect(val(own.combat.atk_)).toBeCloseTo(10 * 0.04)
  })

  describe('RequiemAraneae', () => {
    function equippedOn(characterKey: CharacterKey, stacks: number) {
      return wearing('RequiemAraneae', {
        key: characterKey,
        gearConds: { electricExSpecialUsed: stacks },
      })
    }

    it('adds Anomaly Proficiency, DMG and Disorder DMG at 3 stacks on an Electric Anomaly agent', () => {
      const val = equippedOn('Yanagi', 3)

      expect(val(own.combat.anomProf)).toBeCloseTo(144)
      expect(val(own.final.common_dmg_)).toBeCloseTo(0.56)
      expect(val(own.final.buff_.disorder[0])).toBeCloseTo(0.24)
    })

    it('adds only Anomaly Proficiency below 3 stacks', () => {
      const val = equippedOn('Yanagi', 2)

      expect(val(own.combat.anomProf)).toBeCloseTo(96)
      expect(val(own.final.common_dmg_)).toBeCloseTo(0)
      expect(val(own.final.buff_.disorder[0])).toBeCloseTo(0)
    })

    it('adds nothing on an Anomaly agent who is not Electric', () => {
      const val = equippedOn('Piper', 3)

      expect(val(own.combat.anomProf)).toBeCloseTo(0)
      expect(val(own.final.common_dmg_)).toBeCloseTo(0)
      expect(val(own.final.buff_.disorder[0])).toBeCloseTo(0)
    })
  })

  it('ReverbMarkI', () => {
    const val = wearing('ReverbMarkI', { gearConds: { exSpecialUsed: 1 } })
    expect(val(own.combat.impact_)).toBeCloseTo(0.12)
  })

  it('ReverbMarkII', () => {
    const val = wearing('ReverbMarkII', {
      gearConds: { exSpecialOrChainUsed: 1 },
    })
    expect(val(own.combat.anomMas)).toBeCloseTo(16)
    expect(val(own.combat.anomProf)).toBeCloseTo(16)
  })

  it('ReverbMarkIII', () => {
    const val = wearing('ReverbMarkIII', { gearConds: { chainOrUltUsed: 1 } })
    expect(val(own.combat.atk_)).toBeCloseTo(0.12)
  })

  it('RiotSuppressorMarkVI', () => {
    const val = wearing('RiotSuppressorMarkVI', { gearConds: { charge: 1 } })
    // Base + wengine bonus
    expect(val(own.final.crit_)).toBeCloseTo(0.05 + 0.3)
    expect(val(own.final.dmg_.ether.basic[0])).toBeCloseTo(0.7)
  })

  it('RoaringRide', () => {
    const val = wearing('RoaringRide', { gearConds: { atk_: 1, anomProf: 1 } })
    expect(val(own.combat.atk_)).toBeCloseTo(0.128)
    expect(val(own.combat.anomProf)).toBeCloseTo(64)
    // TODO: check anomaly buildup rate
  })

  it('SeveredInnocence', () => {
    const val = wearing('SeveredInnocence', {
      gearConds: { basicSpecialAftershockHit: 3 },
    })
    // Base + wengine bonus
    expect(val(own.combat.crit_dmg_)).toBeCloseTo(0.48 + 3 * 0.16)
    expect(val(own.combat.dmg_.electric)).toBeCloseTo(0.32)
  })

  it('SharpenedStinger', () => {
    const val = wearing('SharpenedStinger', {
      gearConds: { predatoryInstinct: 3 },
    })
    expect(val(own.combat.dmg_.physical)).toBeCloseTo(3 * 0.24)
    // TODO: check anomaly buildup rate
  })
})

describe('A W-Engine on an Agent of another specialty', () => {
  const shownBuffs = (key: WengineKey, wearer: CharacterKey) =>
    squadCalculator([{ key: wearer, stats: gearEntries(key) }])
      .withTag({ src: wearer, dst: wearer })
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.sheet === key)
      .map(({ tag }) => tag.name)

  it.each(allWengineKeys)('%s lists no buff', (key) => {
    const other = getWengineStat(key).type === 'stun' ? 'Billy' : 'Anby'
    expect(shownBuffs(key, other)).toEqual([])
  })

  it('lists them on one of its own', () => {
    expect(shownBuffs('ChiefSidekick', 'Anby')).toContain('cond_energyRegen')
    expect(shownBuffs('Timeweaver', 'Piper')).toContain('passive_disorder_dmg_')
  })
})
