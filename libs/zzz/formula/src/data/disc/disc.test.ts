import { prettify } from '@genshin-optimizer/common/util'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import { compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscMainStatKey,
  DiscSetKey,
  DiscSubStatKey,
} from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  discTagMapNodeEntries,
  teamData,
  withMember,
} from '../..'
import { Calculator } from '../../calculator'
import {
  AstralVoice,
  BloodwingNocturne,
  BranchBladeSong,
  ChaosJazz,
  ChaoticMetal,
  FangedMetal,
  FreedomBlues,
  HormonePunk,
  InfernoMetal,
  PhaethonsMelody,
  PolarMetal,
  ProtoPunk,
  PufferElectro,
  SoulRock,
  Sunbringer,
  SwingJazz,
  ThunderMetal,
  WoodpeckerElectro,
} from '../../meta'
import { enableDebugValues, keys, values } from '..'
import { formulas } from '../testFormulas'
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

enableDebugValues()

const enemyDef = 953

type DiscStats = Partial<Record<DiscMainStatKey | DiscSubStatKey, number>>

/** A squad member with the discs they wear */
type SquadMember = {
  charKey: CharacterKey
  /** Number of pieces worn of each disc set */
  sets?: Partial<Record<DiscSetKey, number>>
  discStats?: DiscStats
  otherCharData?: TagMapNodeEntries
}

function memberData({
  charKey,
  sets = {},
  discStats = {},
  otherCharData = [],
}: SquadMember): TagMapNodeEntries {
  return withMember(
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
    ...discTagMapNodeEntries(discStats, sets),
    ...otherCharData
  )
}

function testCharacterData(
  setKey: DiscSetKey,
  discStats: DiscStats = {},
  otherCharData: TagMapNodeEntries = [],
  {
    charKey = 'Anby',
    count = 4,
    teammates = [],
  }: {
    charKey?: CharacterKey
    count?: number
    /** Squad members besides the tested agent */
    teammates?: SquadMember[]
  } = {}
) {
  const data: TagMapNodeEntries = [
    ...teamData([charKey, ...teammates.map(({ charKey }) => charKey)]),
    ...memberData({
      charKey,
      sets: { [setKey]: count },
      discStats,
      otherCharData,
    }),
    ...teammates.flatMap(memberData),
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
/** Sets a conditional of a disc set worn by `charKey` */
function cond(
  setKey: DiscSetKey,
  name: string,
  value: number,
  charKey: CharacterKey = 'Anby'
) {
  return conditionalEntries(setKey, charKey, null)(name, value)
}
// biome-ignore lint/correctness/noUnusedVariables: helper util for tests
function printDebug(calc: Calculator, read: Read) {
  console.log(prettify(calc.toDebug().compute(read)))
}
describe('Disc sheets test', () => {
  it('AstralVoice', () => {
    const data = testCharacterData('AstralVoice')
    data.push(cond('AstralVoice', AstralVoice.conditionals.astral.name, 3))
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
        BranchBladeSong.conditionals.apply_or_trigger.name,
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
  describe('ChaosJazz', () => {
    function chaosJazz(count: number, offField: boolean) {
      const data = testCharacterData('ChaosJazz', {}, [], { count })
      data.push(
        cond(
          'ChaosJazz',
          ChaosJazz.conditionals.while_off_field.name,
          offField ? 1 : 0
        )
      )
      const calc = new Calculator(
        keys,
        values,
        compileTagMapValues(keys, data)
      ).withTag({ src: 'Anby', dst: 'Anby' })
      const anby = convert(ownTag, { et: 'own', src: 'Anby' })
      const val = (read: Read) => calc.compute(read).val
      return {
        anomProf: val(anby.initial.anomProf),
        fire: val(anby.final.dmg_.fire),
        electric: val(anby.final.dmg_.electric),
        special: val(anby.final.dmg_.special[0]),
        exSpecial: val(anby.final.dmg_.exSpecial[0]),
        assist: val(anby.final.dmg_.assistSkill[0]),
      }
    }
    it('gives the off-field bonus to EX Special and Assist Attacks', () => {
      const on = chaosJazz(4, true)
      expect(on.anomProf).toBeCloseTo(93 + 30) // 2p passive
      expect(on.fire).toBeCloseTo(0.15)
      expect(on.electric).toBeCloseTo(0.15)
      // Regular Special Attacks do not get the off-field bonus
      expect(on.special).toBeCloseTo(0)
      expect(on.exSpecial).toBeCloseTo(0.2)
      expect(on.assist).toBeCloseTo(0.2)
    })
    it('gives no off-field bonus with the toggle off', () => {
      const off = chaosJazz(4, false)
      expect(off.anomProf).toBeCloseTo(93 + 30)
      expect(off.fire).toBeCloseTo(0.15)
      expect(off.electric).toBeCloseTo(0.15)
      expect(off.special).toBeCloseTo(0)
      expect(off.exSpecial).toBeCloseTo(0)
      expect(off.assist).toBeCloseTo(0)
    })
    it('gives no 4p bonus with fewer than four pieces', () => {
      const threePiece = chaosJazz(3, true)
      expect(threePiece.anomProf).toBeCloseTo(93 + 30)
      expect(threePiece.fire).toBeCloseTo(0)
      expect(threePiece.electric).toBeCloseTo(0)
      expect(threePiece.special).toBeCloseTo(0)
      expect(threePiece.exSpecial).toBeCloseTo(0)
      expect(threePiece.assist).toBeCloseTo(0)
    })
  })
  it('ChaoticMetal', () => {
    const data = testCharacterData('ChaoticMetal')
    data.push(
      cond('ChaoticMetal', ChaoticMetal.conditionals.trigger_corruption.name, 6)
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
      cond('FangedMetal', FangedMetal.conditionals.inflict_assault.name, 1)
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
      cond('FreedomBlues', FreedomBlues.conditionals.exSpecialHit.name, 1)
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
      cond('HormonePunk', HormonePunk.conditionals.entering_combat.name, 1)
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
        InfernoMetal.conditionals.hitting_burning_enemy.name,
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
        PhaethonsMelody.conditionals.squad_use_ex.name,
        1
      ),
      cond(
        'PhaethonsMelody',
        PhaethonsMelody.conditionals.not_char_use_ex.name,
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
      cond('PolarMetal', PolarMetal.conditionals.freeze_shatter.name, 1)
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
        ProtoPunk.conditionals.def_assist_or_evasive_assist.name,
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
      cond('PufferElectro', PufferElectro.conditionals.launching_ult.name, 1)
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
    data.push(cond('SoulRock', SoulRock.conditionals.hitLostHp.name, 1))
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
    data.push(cond('SwingJazz', SwingJazz.conditionals.chain_or_ult.name, 1))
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
      cond('ThunderMetal', ThunderMetal.conditionals.enemy_shocked.name, 1)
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
        WoodpeckerElectro.conditionals.crit_basic_dodge_ex.name,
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

  function wearing(
    count: number,
    extraData: TagMapNodeEntries = [],
    wearer: CharacterKey = charKey
  ) {
    const data = testCharacterData('MonumentOfTheStar', undefined, undefined, {
      charKey: wearer,
      count,
    })
    data.push(...extraData)
    return new Calculator(
      keys,
      values,
      compileTagMapValues(keys, data)
    ).withTag({ src: wearer, dst: wearer })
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

    const fireSharpHit =
      formulas.Sunbringer['UltimateFaceTheRoadAheadTogether_0:sharpDmg']

    /**
     * The share of a hit's DMG that is left after the enemy's DEF:
     * its DMG against the enemy, over its DMG against the same enemy with 0 DEF
     */
    function dmgShareAfterDef(
      count: number,
      formula: { tag: Tag },
      extraData: TagMapNodeEntries = []
    ) {
      const dmg = (extra: TagMapNodeEntries) =>
        wearing(count, extra, formula.tag.sheet as CharacterKey).compute(
          read(formula.tag, undefined)
        ).val
      // Cancels the DEF of the test enemy
      const noDef = enemy.common.def.add(-enemyDef)
      return dmg(extraData) / dmg([...extraData, noDef])
    }

    it('ignores 20% of the enemy DEF on Fire Sharp DMG with 4 pieces', () => {
      for (const hit of [fireSharpHit, formulas.Sunbringer.sharpDmgInst]) {
        expect(dmgShareAfterDef(0, hit)).toBeCloseTo(expected(0))
        expect(dmgShareAfterDef(4, hit)).toBeCloseTo(expected(0.2))
      }
    })

    it("adds to Sunbringer's own DEF ignore", () => {
      // Eternal Day ignores 20% DEF at Core Skill F
      const eternalDay = [
        conditionalEntries(
          charKey,
          charKey,
          null
        )(Sunbringer.conditionals.eternalDay.name, 1),
      ]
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

describe('BloodwingNocturne', () => {
  const setKey: DiscSetKey = 'BloodwingNocturne'

  /** A squad member and what they do with the set */
  type Wearer = {
    charKey: CharacterKey
    /** Pieces of the set worn */
    count: number
    discStats?: DiscStats
    /** "Upon launching EX Special Attack or Chain Attack". Unset by default */
    launches?: boolean
  }

  /** Disc stats that bring the 5% base CRIT Rate of an agent to 55% */
  const critRate55: DiscStats = { crit_: 0.5 }

  /** The same squad wearing no piece of the set */
  const withoutSet = (members: readonly Wearer[]) =>
    members.map((member) => ({ ...member, count: 0 }))

  /** A squad in member order. Returns a stat of a member, from their own view */
  function squad(members: readonly Wearer[]) {
    const [equipper, ...teammates] = members
    const data = testCharacterData(setKey, equipper.discStats, undefined, {
      charKey: equipper.charKey,
      count: equipper.count,
      teammates: teammates.map(({ charKey, count, discStats }) => ({
        charKey,
        sets: { [setKey]: count },
        discStats,
      })),
    })
    for (const { charKey, launches } of members)
      if (launches !== undefined)
        data.push(
          cond(
            setKey,
            BloodwingNocturne.conditionals.launchExSpecialOrChain.name,
            +launches,
            charKey
          )
        )
    const calc = new Calculator(keys, values, compileTagMapValues(keys, data))
    return (charKey: CharacterKey, stat: NumNode) =>
      calc.withTag({ src: charKey, dst: charKey }).compute(stat).val
  }

  /** How much the set adds to a stat of a member: the squad against the same squad without the set */
  function gain(
    members: readonly Wearer[],
    charKey: CharacterKey,
    stat: NumNode
  ) {
    return (
      squad(members)(charKey, stat) - squad(withoutSet(members))(charKey, stat)
    )
  }

  it('gives Energy Regen +20% with 2 pieces', () => {
    for (const count of [2, 3, 4])
      expect(
        gain([{ charKey: 'Anby', count }], 'Anby', own.initial.enerRegen_),
        `${count} pieces`
      ).toBeCloseTo(0.2)
    expect(
      gain([{ charKey: 'Anby', count: 1 }], 'Anby', own.initial.enerRegen_)
    ).toBeCloseTo(0)
  })

  it('gives any equipper CRIT DMG +30% and Daze +5% on all attacks with 4 pieces', () => {
    // Anby is a Stun agent, Nicole is a Support agent
    for (const charKey of ['Anby', 'Nicole'] as const) {
      const members = [{ charKey, count: 4 }]
      const { crit_dmg_, dazeInc_ } = own.final
      expect(gain(members, charKey, crit_dmg_), charKey).toBeCloseTo(0.3)
      expect(gain(members, charKey, dazeInc_), charKey).toBeCloseTo(0.05)
      for (const attack of ['basic', 'exSpecial', 'chain', 'ult'] as const)
        expect(
          gain(members, charKey, dazeInc_[attack][0]),
          `${charKey} ${attack}`
        ).toBeCloseTo(0.05)
    }
  })

  it('gives Sharp DMG +8% of every attribute when a Stun equipper with at least 50% CRIT Rate launches', () => {
    const members = [
      { charKey: 'Anby', count: 4, discStats: critRate55, launches: true },
    ] as const
    const { sharp_dmg_ } = own.final
    expect(gain(members, 'Anby', sharp_dmg_)).toBeCloseTo(0.08)
    expect(gain(members, 'Anby', sharp_dmg_.fire)).toBeCloseTo(0.08)
    expect(gain(members, 'Anby', sharp_dmg_.electric)).toBeCloseTo(0.08)
  })

  it('gives Sharp DMG at exactly 50% CRIT Rate', () => {
    // 5% base and 45% from discs
    const members = [
      { charKey: 'Anby', count: 4, discStats: { crit_: 0.45 }, launches: true },
    ] as const
    expect(squad(members)('Anby', own.final.crit_)).toEqual(0.5)
    expect(gain(members, 'Anby', own.final.sharp_dmg_)).toBeCloseTo(0.08)
  })

  describe('gives no Sharp DMG', () => {
    const stunEquipper = {
      charKey: 'Anby',
      count: 4,
      discStats: critRate55,
      launches: true,
    } as const
    const sharpDmg = (equipper: Wearer) =>
      gain([equipper], equipper.charKey, own.final.sharp_dmg_)

    it('when the CRIT Rate of the equipper is below 50%', () => {
      const lowCrit = { ...stunEquipper, discStats: { crit_: 0.4 } }
      expect(sharpDmg(lowCrit)).toBeCloseTo(0)
      // The passives stay
      expect(gain([lowCrit], 'Anby', own.final.crit_dmg_)).toBeCloseTo(0.3)
      expect(gain([lowCrit], 'Anby', own.final.dazeInc_)).toBeCloseTo(0.05)
    })

    it('when the toggle is off, its default', () => {
      expect(sharpDmg({ ...stunEquipper, launches: false })).toBeCloseTo(0)
      expect(sharpDmg({ ...stunEquipper, launches: undefined })).toBeCloseTo(0)
    })

    it('when the equipper is not a Stun agent', () => {
      // Nicole is a Support agent
      const support = { ...stunEquipper, charKey: 'Nicole' } as const
      expect(sharpDmg(support)).toBeCloseTo(0)
      // The passives stay
      expect(gain([support], 'Nicole', own.final.crit_dmg_)).toBeCloseTo(0.3)
      expect(gain([support], 'Nicole', own.final.dazeInc_)).toBeCloseTo(0.05)
    })

    it('below 4 pieces', () => {
      for (const count of [2, 3])
        expect(sharpDmg({ ...stunEquipper, count })).toBeCloseTo(0)
    })
  })

  describe('with a teammate who does not wear the set', () => {
    // Sunbringer is not a Stun agent, and her hits are Fire Sharp DMG
    const members: Wearer[] = [
      { charKey: 'Anby', count: 4, discStats: critRate55, launches: true },
      { charKey: 'Sunbringer', count: 0 },
    ]
    const without = withoutSet(members)
    const hit = (formula: keyof typeof formulas.Sunbringer) =>
      read(formulas.Sunbringer[formula].tag as Tag, undefined)

    it('gives the teammate Sharp DMG +8%, and no CRIT DMG or Daze', () => {
      const { sharp_dmg_, crit_dmg_, dazeInc_ } = own.final
      expect(gain(members, 'Sunbringer', sharp_dmg_)).toBeCloseTo(0.08)
      expect(gain(members, 'Sunbringer', sharp_dmg_.fire)).toBeCloseTo(0.08)
      expect(gain(members, 'Sunbringer', crit_dmg_)).toBeCloseTo(0)
      expect(gain(members, 'Sunbringer', dazeInc_)).toBeCloseTo(0)
    })

    it('raises the Sharp DMG hits of the teammate by 8%, and no other hit', () => {
      for (const sharpHit of [
        hit('UltimateFaceTheRoadAheadTogether_0:sharpDmg'),
        hit('sharpDmgInst'),
      ])
        expect(
          squad(members)('Sunbringer', sharpHit) /
            squad(without)('Sunbringer', sharpHit)
        ).toBeCloseTo(1.08)
      const anomaly = hit('anomalyDmgInst')
      expect(squad(members)('Sunbringer', anomaly)).toBeCloseTo(
        squad(without)('Sunbringer', anomaly)
      )
    })
  })

  describe('with two equippers', () => {
    // Anby and Koleda are Stun agents
    const equipper = { count: 4, discStats: critRate55, launches: true }
    const members: Wearer[] = [
      { ...equipper, charKey: 'Anby' },
      { ...equipper, charKey: 'Koleda' },
      { charKey: 'Sunbringer', count: 0 },
    ]
    const charKeys = members.map(({ charKey }) => charKey)

    it('gives the squad one instance of Sharp DMG +8%', () => {
      for (const charKey of charKeys)
        expect(
          gain(members, charKey, own.final.sharp_dmg_),
          charKey
        ).toBeCloseTo(0.08)
    })

    it('still gives Sharp DMG +8% when only one of them triggers it', () => {
      const onlyKoleda = [
        { ...members[0], launches: false },
        ...members.slice(1),
      ]
      const onlyAnby = [
        members[0],
        { ...members[1], discStats: { crit_: 0.4 } },
        members[2],
      ]
      for (const squadMembers of [onlyKoleda, onlyAnby])
        for (const charKey of charKeys)
          expect(
            gain(squadMembers, charKey, own.final.sharp_dmg_),
            charKey
          ).toBeCloseTo(0.08)
    })

    it('gives each equipper their own CRIT DMG +30% and Daze +5%', () => {
      for (const charKey of ['Anby', 'Koleda'] as const) {
        expect(
          gain(members, charKey, own.final.crit_dmg_),
          charKey
        ).toBeCloseTo(0.3)
        expect(gain(members, charKey, own.final.dazeInc_), charKey).toBeCloseTo(
          0.05
        )
      }
    })
  })

  it('gives no CRIT DMG or Daze below 4 pieces', () => {
    for (const count of [2, 3]) {
      const members = [{ charKey: 'Anby' as const, count }]
      expect(gain(members, 'Anby', own.final.crit_dmg_)).toBeCloseTo(0)
      expect(gain(members, 'Anby', own.final.dazeInc_)).toBeCloseTo(0)
    }
  })
})
