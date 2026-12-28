import type { BaseRead } from '@genshin-optimizer/pando/engine'
import { read } from '@genshin-optimizer/pando/engine'
import {
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { formulas } from '../testFormulas'
import { wearing } from '../testGear'
import {
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type Tag,
  type TagMapNodeEntries,
} from '../util'

const enemyDef = 953

describe('Disc sheets test', () => {
  it('AstralVoice', () => {
    const val = wearing('AstralVoice', { core: 6, gearConds: { astral: 3 } })
    expect(val(own.initial.atk_)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.24)
  })
  it('BranchBladeSong', () => {
    const val = wearing('BranchBladeSong', {
      core: 6,
      stats: [ownBuff.initial.anomMas.add(25)],
      gearConds: { apply_or_trigger: 1 },
    })
    expect(val(own.final.anomMas)).toBeCloseTo(119) // should be greater than 115
    expect(val(own.final.crit_dmg_)).toBeCloseTo(0.5 + 0.16 + 0.3) //.16 from 2p, 3p from anommas
    expect(val(own.final.crit_)).toBeCloseTo(0.05 + 0.12) //.12 from cond
  })
  // 3.4 HakushinData c89ce79, equipment/31800.json:4–5.
  it.each([
    { count: 4, offField: true, elemental: 0.15, skill: 0.2 },
    { count: 4, offField: false, elemental: 0.15, skill: 0 },
    { count: 3, offField: true, elemental: 0, skill: 0 },
  ])(
    'Chaos Jazz with $count pieces and off-field set to $offField',
    ({ count, offField, elemental, skill }) => {
      const val = wearing('ChaosJazz', {
        core: 6,
        count,
        gearConds: { while_off_field: +offField },
      })
      expect(val(own.initial.anomProf)).toBeCloseTo(93 + 30)
      const { dmg_ } = own.final
      expect(val(dmg_.fire)).toBeCloseTo(elemental)
      expect(val(dmg_.electric)).toBeCloseTo(elemental)
      expect(val(dmg_.withDmgType('special')[0])).toBeCloseTo(0)
      expect(val(dmg_.withDmgType('exSpecial')[0])).toBeCloseTo(skill)
      for (const hit of dmg_.withSkillType('assistSkill'))
        expect(val(hit)).toBeCloseTo(skill)
    }
  )
  it('ChaoticMetal', () => {
    const val = wearing('ChaoticMetal', {
      core: 6,
      gearConds: { trigger_corruption: 6 },
    })
    expect(val(own.final.dmg_.ether)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.final.crit_dmg_)).toBeCloseTo(0.5 + 0.2 + 0.055 * 6)
  })
  it('FangedMetal', () => {
    const val = wearing('FangedMetal', {
      core: 6,
      gearConds: { inflict_assault: 1 },
    })
    expect(val(own.final.dmg_.physical)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.35)
  })
  it("Freedom Blues lowers only the RES to the wearer's Attribute", () => {
    const val = wearing('FreedomBlues', {
      key: 'Anby',
      core: 6,
      gearConds: { exSpecialHit: 1 },
    })
    expect(val(own.initial.anomProf)).toBeCloseTo(93 + 30) // 2p passive
    const res = enemyDebuff.common.anomBuildupRes_
    expect(val(res.electric)).toBeCloseTo(-0.2)
    expect(val(res.physical)).toBe(0)
  })
  // Remielle keeps her Lumiflux base Attribute during Attribute Flux (#690).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/AvatarBattleTemplateTb.json#L4574-L4592
  it('leaves every RES unchanged when Remielle triggers Freedom Blues', () => {
    const val = wearing('FreedomBlues', [
      { key: 'Remielle', gearConds: { exSpecialHit: 1 } },
      { key: 'Anby', count: 0 },
    ])
    for (const attribute of allAttributeAnomalyKeys)
      expect(val(enemyDebuff.common.anomBuildupRes_[attribute], 'Anby')).toBe(0)
  })
  it('HormonePunk', () => {
    const val = wearing('HormonePunk', {
      core: 6,
      gearConds: { entering_combat: 1 },
    })
    expect(val(own.initial.atk_)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.combat.atk_)).toBeCloseTo(0.25) //4p passive
  })
  it('InfernoMetal', () => {
    const val = wearing('InfernoMetal', {
      core: 6,
      gearConds: { hitting_burning_enemy: 1 },
    })
    expect(val(own.final.dmg_.fire)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.final.crit_)).toBeCloseTo(0.05 + 0.28)
  })
  it('PhaethonsMelody', () => {
    const val = wearing('PhaethonsMelody', {
      core: 6,
      gearConds: { squad_use_ex: 1, not_char_use_ex: 1 },
    })
    expect(val(own.final.anomMas)).toBeCloseTo(94 * 1.08) // 2p passive
    expect(val(own.final.anomProf)).toBeCloseTo(93 + 45)
    expect(val(own.final.dmg_.ether)).toBeCloseTo(0.25)
  })
  it('PolarMetal', () => {
    const val = wearing('PolarMetal', { core: 6 })
    expect(val(own.final.dmg_.ice)).toBeCloseTo(0.1) // 2p passive
  })
  it('ProtoPunk', () => {
    const val = wearing('ProtoPunk', {
      core: 6,
      gearConds: { def_assist_or_evasive_assist: 1 },
    })
    expect(val(own.final.shield_)).toBeCloseTo(0.15) // 2p passive
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.15)
  })
  it('PufferElectro', () => {
    const val = wearing('PufferElectro', {
      core: 6,
      gearConds: { launching_ult: 1 },
    })
    expect(val(own.final.pen_)).toBeCloseTo(0.08) // 2p passive
    expect(val(own.final.dmg_.withDmgType('ult')[0])).toBeCloseTo(0.2) // 4p passive
    expect(val(own.combat.atk_)).toBeCloseTo(0.15) // 4p cond
  })
  it('SoulRock', () => {
    const val = wearing('SoulRock', { core: 6, gearConds: { hitLostHp: 1 } })
    expect(val(own.initial.def_)).toBeCloseTo(0.16) // 2p passive
    expect(val(own.final.dmg_red_)).toBeCloseTo(0.4) // 4p cond
  })
  it('SwingJazz', () => {
    const val = wearing('SwingJazz', {
      core: 6,
      stats: [ownBuff.initial.anomMas.add(25)],
      gearConds: { chain_or_ult: 1 },
    })
    expect(val(own.initial.enerRegen_)).toBeCloseTo(0.2) // 2p
    expect(val(own.final.common_dmg_)).toBeCloseTo(0.15)
  })
  it('ThunderMetal', () => {
    const val = wearing('ThunderMetal', {
      core: 6,
      gearConds: { enemy_shocked: 1 },
    })
    expect(val(own.final.dmg_.electric)).toBeCloseTo(0.1) // 2p passive
    expect(val(own.combat.atk_)).toBeCloseTo(0.28) // 4p cond
  })
  it('WoodpeckerElectro', () => {
    const val = wearing('WoodpeckerElectro', {
      core: 6,
      gearConds: { crit_basic_dodge_ex: 3 },
    })
    expect(val(own.final.crit_)).toBeCloseTo(0.05 + 0.08) // 2p passive
    expect(val(own.combat.atk_)).toBeCloseTo(0.09 * 3) // 4p cond
  })
})

describe('MonumentOfTheStar', () => {
  // Sunbringer is a Fire agent whose hits are Sharp DMG
  const charKey: CharacterKey = 'Sunbringer'
  const worn = (
    count: number,
    conds: Record<string, number> = {},
    key: CharacterKey = charKey,
    extra: TagMapNodeEntries = []
  ) => wearing('MonumentOfTheStar', { key, core: 6, count, conds }, 5, extra)

  function gains(count: number) {
    const on = worn(count)
    const off = worn(0)
    return (stat: BaseRead) => on(stat) - off(stat)
  }

  it('gives DEF +16% and CRIT Rate +12% with 4 pieces', () => {
    const gain = gains(4)
    expect(gain(own.initial.def_)).toBeCloseTo(0.16)
    expect(gain(own.final.crit_)).toBeCloseTo(0.12)
  })

  it('gives 20% Sharp DMG DEF ignore to Fire only with 4 pieces', () => {
    const with4 = worn(4)
    const { sharp_defIgn_ } = own.final
    expect(with4(sharp_defIgn_.fire)).toBeCloseTo(0.2)
    expect(with4(sharp_defIgn_.electric)).toBeCloseTo(0)
  })

  it('gives only the DEF bonus with 2 pieces', () => {
    const gain = gains(2)
    expect(gain(own.initial.def_)).toBeCloseTo(0.16)
    expect(gain(own.final.crit_)).toBeCloseTo(0)
    expect(gain(own.final.sharp_defIgn_.fire)).toBeCloseTo(0)
  })

  describe('DEF multiplier of a hit', () => {
    // Level factor of a level 60 agent
    const levelFactor = 794
    /** The DEF multiplier the game formula gives when `defIgn_` of the enemy's DEF is ignored */
    const expected = (defIgn_: number) =>
      levelFactor / (enemyDef * (1 - defIgn_) + levelFactor)

    const fireSharpHit =
      formulas.Sunbringer['UltimateFaceTheRoadAheadTogether_0:sharpDmg']

    /**
     * The share of a hit's DMG that is left after the enemy's DEF:
     * its DMG against the enemy, over its DMG against the same enemy with 0 DEF
     */
    function dmgShareAfterDef(
      count: number,
      formula: { tag: Tag },
      conds?: Record<string, number>
    ) {
      const key = formula.tag.sheet as CharacterKey
      const dmg = (extra?: TagMapNodeEntries) =>
        worn(count, conds, key, extra)(read(formula.tag))
      // Cancels the DEF of the test enemy
      return dmg() / dmg([enemy.common.def.add(-enemyDef)])
    }

    it('ignores 20% of the enemy DEF on Fire Sharp DMG with 4 pieces', () => {
      for (const hit of [fireSharpHit, formulas.Sunbringer.sharpDmgInst]) {
        expect(dmgShareAfterDef(0, hit)).toBeCloseTo(expected(0))
        expect(dmgShareAfterDef(4, hit)).toBeCloseTo(expected(0.2))
      }
    })

    it("adds to Sunbringer's own DEF ignore", () => {
      // Eternal Day ignores 20% DEF at Core Skill F
      const eternalDay = { eternalDay: 1 }
      expect(dmgShareAfterDef(0, fireSharpHit, eternalDay)).toBeCloseTo(
        expected(0.2)
      )
      expect(dmgShareAfterDef(4, fireSharpHit, eternalDay)).toBeCloseTo(
        expected(0.4)
      )
    })

    it('leaves the DEF multiplier of Electric Sharp, Fire Standard and Fire Anomaly DMG unchanged', () => {
      for (const formula of [
        formulas.Claret.sharpDmgInst,
        formulas.Soldier11.standardDmgInst,
        formulas.Sunbringer.anomalyDmgInst,
      ]) {
        expect(dmgShareAfterDef(0, formula)).toBeCloseTo(expected(0))
        expect(dmgShareAfterDef(4, formula)).toBeCloseTo(expected(0))
      }
    })
  })
})

// 3.4 HakushinData c89ce79, equipment/34400.json:4–5.
describe('BloodwingNocturne', () => {
  /** A squad member and what they do with the set */
  type Wearer = {
    charKey: CharacterKey
    /** Pieces of the set worn */
    count: number
    /** Added to the 5% base CRIT Rate */
    crit_?: number
    /** "Upon launching EX Special Attack or Chain Attack". Unset by default */
    launches?: boolean
  }

  /** A squad in member order. Returns a stat of a member, from their own view */
  function squad(members: readonly Wearer[]) {
    const val = wearing(
      'BloodwingNocturne',
      members.map(({ charKey, count, crit_ = 0, launches }) => ({
        key: charKey,
        core: 6,
        count,
        stats: [ownBuff.initial.crit_.add(crit_)],
        gearConds:
          launches === undefined ? {} : { launchExSpecialOrChain: +launches },
      }))
    )
    return (charKey: CharacterKey, stat: BaseRead) => val(stat, charKey)
  }

  /** Compare the same members and settings with and without the set. */
  function compare(members: readonly Wearer[]) {
    const on = squad(members)
    const off = squad(members.map((member) => ({ ...member, count: 0 })))
    return {
      on,
      off,
      gain: (key: CharacterKey, stat: BaseRead) =>
        on(key, stat) - off(key, stat),
    }
  }

  it('gives Energy Regen +20% with 2 pieces', () => {
    const regen = (count: number) =>
      compare([{ charKey: 'Anby', count }]).gain('Anby', own.initial.enerRegen_)
    for (const count of [2, 3, 4])
      expect(regen(count), `${count} pieces`).toBeCloseTo(0.2)
    expect(regen(1)).toBeCloseTo(0)
  })

  it('gives any equipper CRIT DMG +30% and Daze +5% on all attacks with 4 pieces', () => {
    // Anby is a Stun agent, Nicole is a Support agent
    for (const charKey of ['Anby', 'Nicole'] as const) {
      const { gain } = compare([{ charKey, count: 4 }])
      const { crit_dmg_, dazeInc_ } = own.final
      expect(gain(charKey, crit_dmg_), charKey).toBeCloseTo(0.3)
      expect(gain(charKey, dazeInc_), charKey).toBeCloseTo(0.05)
      for (const attack of ['basic', 'exSpecial', 'chain', 'ult'] as const)
        expect(
          gain(charKey, dazeInc_.withDmgType(attack)[0]),
          `${charKey} ${attack}`
        ).toBeCloseTo(0.05)
    }
  })

  it('gives Sharp DMG +8% of every attribute when a Stun equipper with at least 50% CRIT Rate launches', () => {
    const members = [
      { charKey: 'Anby', count: 4, crit_: 0.5, launches: true },
    ] as const
    const { gain } = compare(members)
    const { sharp_dmg_ } = own.final
    expect(gain('Anby', sharp_dmg_)).toBeCloseTo(0.08)
    expect(gain('Anby', sharp_dmg_.fire)).toBeCloseTo(0.08)
    expect(gain('Anby', sharp_dmg_.electric)).toBeCloseTo(0.08)
  })

  it('gives Sharp DMG at exactly 50% CRIT Rate', () => {
    // 5% base and 45% from discs
    const members = [
      { charKey: 'Anby', count: 4, crit_: 0.45, launches: true },
    ] as const
    const { on, gain } = compare(members)
    expect(on('Anby', own.final.crit_)).toEqual(0.5)
    expect(gain('Anby', own.final.sharp_dmg_)).toBeCloseTo(0.08)
  })

  describe('gives no Sharp DMG', () => {
    const stunEquipper = {
      charKey: 'Anby',
      count: 4,
      crit_: 0.5,
      launches: true,
    } as const
    const sharpDmg = (equipper: Wearer) =>
      compare([equipper]).gain(equipper.charKey, own.final.sharp_dmg_)

    it('when the CRIT Rate of the equipper is below 50%', () => {
      const lowCrit = { ...stunEquipper, crit_: 0.4 }
      const { gain } = compare([lowCrit])
      expect(gain('Anby', own.final.sharp_dmg_)).toBeCloseTo(0)
      // The passives stay
      expect(gain('Anby', own.final.crit_dmg_)).toBeCloseTo(0.3)
      expect(gain('Anby', own.final.dazeInc_)).toBeCloseTo(0.05)
    })

    it('when the toggle is off, its default', () => {
      expect(sharpDmg({ ...stunEquipper, launches: false })).toBeCloseTo(0)
      expect(sharpDmg({ ...stunEquipper, launches: undefined })).toBeCloseTo(0)
    })

    it('when the equipper is not a Stun agent', () => {
      // Nicole is a Support agent
      const support = { ...stunEquipper, charKey: 'Nicole' } as const
      const { gain } = compare([support])
      expect(gain('Nicole', own.final.sharp_dmg_)).toBeCloseTo(0)
      // The passives stay
      expect(gain('Nicole', own.final.crit_dmg_)).toBeCloseTo(0.3)
      expect(gain('Nicole', own.final.dazeInc_)).toBeCloseTo(0.05)
    })

    it('below 4 pieces', () => {
      for (const count of [2, 3])
        expect(sharpDmg({ ...stunEquipper, count })).toBeCloseTo(0)
    })
  })

  describe('with a teammate who does not wear the set', () => {
    // Sunbringer is not a Stun agent, and her hits are Fire Sharp DMG
    const members: Wearer[] = [
      { charKey: 'Anby', count: 4, crit_: 0.5, launches: true },
      { charKey: 'Sunbringer', count: 0 },
    ]
    const hit = (formula: string) => read(formulas.Sunbringer[formula].tag)

    it('gives the teammate Sharp DMG +8%, and no CRIT DMG or Daze', () => {
      const { gain } = compare(members)
      const { sharp_dmg_, crit_dmg_, dazeInc_ } = own.final
      expect(gain('Sunbringer', sharp_dmg_)).toBeCloseTo(0.08)
      expect(gain('Sunbringer', sharp_dmg_.fire)).toBeCloseTo(0.08)
      expect(gain('Sunbringer', crit_dmg_)).toBeCloseTo(0)
      expect(gain('Sunbringer', dazeInc_)).toBeCloseTo(0)
    })

    it('raises the Sharp DMG hits of the teammate by 8%, and no other hit', () => {
      const { on, off } = compare(members)
      for (const sharpHit of [
        hit('UltimateFaceTheRoadAheadTogether_0:sharpDmg'),
        hit('sharpDmgInst'),
      ])
        expect(
          on('Sunbringer', sharpHit) / off('Sunbringer', sharpHit)
        ).toBeCloseTo(1.08)
      const anomaly = hit('anomalyDmgInst')
      expect(on('Sunbringer', anomaly)).toBeCloseTo(off('Sunbringer', anomaly))
    })
  })

  describe('with two equippers', () => {
    // Anby and Koleda are Stun agents
    const equipper = { count: 4, crit_: 0.5, launches: true }
    const members: Wearer[] = [
      { ...equipper, charKey: 'Anby' },
      { ...equipper, charKey: 'Koleda' },
      { charKey: 'Sunbringer', count: 0 },
    ]
    const charKeys = members.map(({ charKey }) => charKey)

    it('gives the squad one instance of Sharp DMG +8%', () => {
      const { gain } = compare(members)
      for (const charKey of charKeys)
        expect(gain(charKey, own.final.sharp_dmg_), charKey).toBeCloseTo(0.08)
    })

    it('still gives Sharp DMG +8% when only one of them triggers it', () => {
      const onlyKoleda = [
        { ...members[0], launches: false },
        ...members.slice(1),
      ]
      const onlyAnby = [members[0], { ...members[1], crit_: 0.4 }, members[2]]
      for (const squadMembers of [onlyKoleda, onlyAnby]) {
        const { gain } = compare(squadMembers)
        for (const charKey of charKeys)
          expect(gain(charKey, own.final.sharp_dmg_), charKey).toBeCloseTo(0.08)
      }
    })

    it('gives each equipper their own CRIT DMG +30% and Daze +5%', () => {
      const { gain } = compare(members)
      for (const charKey of ['Anby', 'Koleda'] as const) {
        expect(gain(charKey, own.final.crit_dmg_), charKey).toBeCloseTo(0.3)
        expect(gain(charKey, own.final.dazeInc_), charKey).toBeCloseTo(0.05)
      }
    })
  })

  it('gives no CRIT DMG or Daze below 4 pieces', () => {
    for (const count of [2, 3]) {
      const { gain } = compare([{ charKey: 'Anby', count }])
      expect(gain('Anby', own.final.crit_dmg_)).toBeCloseTo(0)
      expect(gain('Anby', own.final.dazeInc_)).toBeCloseTo(0)
    }
  })
})
