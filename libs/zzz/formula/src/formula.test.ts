import { fail } from 'node:assert'
import { compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import {
  allCharacterKeys,
  allDiscSetKeys,
  allFactionKeys,
  allWengineKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { ICharacter } from '@genshin-optimizer/zzz/schema'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  charTagMapNodeEntries,
  discTagMapNodeEntries,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
} from '.'
import { Calculator } from './calculator'
import { data, enableDebugValues, keys, values } from './data'
import {
  conditionalEntries,
  convert,
  enemy,
  enemyDebuff,
  enemyTag,
  member0,
  member1,
  nextMember,
  own,
  ownBuff,
  ownTag,
  prevMember,
  type TagMapNodeEntries,
  tagStr,
  target,
  team,
} from './data/util'
import { enemyMeta, Vivian } from './meta'

enableDebugValues()
describe('read test', () => {
  it('Throws an error when trying to add to dmg_ without modifier', () => {
    expect(() => ownBuff.final.dmg_.add(1)).toThrowError('dmg_')
    ownBuff.final.dmg_.ice.add(1)
  })
})

function agent(
  key: CharacterKey,
  {
    level = 1,
    promotion = 0,
    core = 0,
    basic = 0,
  }: Partial<Pick<ICharacter, 'level' | 'promotion' | 'core' | 'basic'>> = {},
  ...entries: TagMapNodeEntries
) {
  return withMember(
    key,
    ...charTagMapNodeEntries({
      key,
      level,
      promotion,
      core,
      basic,
      dodge: 0,
      special: 0,
      assist: 0,
      chain: 0,
      mindscape: 0,
      potential: 0,
    }),
    ...entries
  )
}

function calculator(entries: TagMapNodeEntries) {
  return new Calculator(keys, values, compileTagMapValues(keys, entries))
}

const anby = convert(ownTag, { et: 'own', src: 'Anby' })
const level60 = { level: 60, promotion: 5, core: 6 } as const
const attackBuffs = [
  ownBuff.initial.atk.add(25),
  ownBuff.combat.atk.add(100),
  ownBuff.combat.atk_.add(0.08),
]
const statBuffs = [
  ...attackBuffs,
  ownBuff.initial.crit_.add(0.7),
  ownBuff.initial.crit_dmg_.add(1.04),
  ownBuff.initial.dmg_.electric.add(0.4),
  ownBuff.initial.pen_.add(0.05),
  ownBuff.initial.pen.add(90),
  ownBuff.initial.resIgn_.add(0.02),
  ownBuff.initial.anomProf.add(338),
]

describe('character test', () => {
  it.each([
    [1, 0, 0, 95, 49, 603, 118, 94, 93],
    [10, 0, 0, 143.807, 109.1938, 1339.5834, 118, 94, 93],
    [10, 1, 0, 177.807, 143.1938, 1753.5834, 118, 94, 93],
    [20, 2, 0, 266.037, 244.0758, 2986.0094, 118, 94, 93],
    [60, 5, 0, 583.957, 612.6038, 7500.7134, 118, 94, 93],
    [60, 5, 3, 608.957, 612.6038, 7500.7134, 130, 94, 93],
    [60, 5, 6, 658.957, 612.6038, 7500.7134, 136, 94, 93],
  ] as const)(
    'Calculate character base stats for lvl %i, promo %i, core %i',
    (lvl, promotion, core, atk, def, hp, impact, anomMas, anomProf) => {
      const calc = calculator(agent('Anby', { level: lvl, promotion, core }))
      expect(calc.compute(anby.final.atk).val).toBeCloseTo(atk)
      expect(calc.compute(anby.final.def).val).toBeCloseTo(def)
      expect(calc.compute(anby.final.hp).val).toBeCloseTo(hp)
      expect(calc.compute(anby.final.impact).val).toBeCloseTo(impact)
      expect(calc.compute(anby.final.anomMas).val).toBeCloseTo(anomMas)
      expect(calc.compute(anby.final.anomProf).val).toBeCloseTo(anomProf)
    }
  )
})

describe('wengine test', () => {
  // ZZZ 3.4 HakushinData weapon/13005.json and weapon/14156.json.
  // In-game rounding: https://github.com/hiranaka99/zzz-optimizer/issues/289#issuecomment-7866370158
  it.each([
    ['SteamOven', 0, 0, 40, 0.2],
    ['SteamOven', 10, 0, 102, 0.2],
    ['SteamOven', 10, 1, 138, 0.26],
    ['SteamOven', 60, 5, 594, 0.5],
    ['JoyauDore', 60, 5, 713, 0.6],
  ] as const)(
    'Calculate %s base stats for lvl %i, mod %i',
    (key, level, modification, atk, substat) => {
      const calc = calculator(
        agent(
          'Anby',
          {},
          ...wengineTagMapNodeEntries({ key, level, modification, phase: 1 })
        )
      )

      const wengine0 = convert(ownTag, {
        et: 'own',
        src: 'Anby',
        sheet: 'wengine',
      })
      expect(calc.compute(wengine0.base.atk).val).toBe(atk)
      expect(calc.compute(wengine0.initial.enerRegen_).val).toBeCloseTo(substat)
    }
  )
})

describe('char+wengine test', () => {
  const vortexRevolver = wengineTagMapNodeEntries({
    key: 'VortexRevolver',
    level: 60,
    modification: 5,
    phase: 1,
  })
  it('calculate base stats', () => {
    const calc = calculator(
      agent(
        'Anby',
        {},
        ...wengineTagMapNodeEntries({
          key: 'SteamOven',
          level: 0,
          modification: 0,
          phase: 1,
        })
      )
    )
    expect(calc.compute(anby.final.atk).val).toBeCloseTo(135)
  })
  // Anby's 658.957 plus 475 from [Vortex] Revolver (3.4 HakushinData
  // weapon.json, ID 12007). Only the W-Engine contribution is floored.
  const baseAtk = 658.957 + 475
  const finalAtk = (baseAtk * 1.2 + 25) * 1.08 + 100
  it('calculate base+initial+combat stats', () => {
    const calc = calculator(
      agent('Anby', level60, ...vortexRevolver, ...attackBuffs)
    )
    expect(calc.compute(anby.base.atk).val).toBeCloseTo(baseAtk)
    expect(calc.compute(anby.final.atk).val).toBeCloseTo(finalAtk)
  })
  it.each([
    [false, 'avg', 4461.02, 14870.067],
    [false, 'crit', 5258.001, 14870.067],
    [false, 'nonCrit', 2070.079, 14870.067],
    [true, 'avg', 6691.53, 22305.1],
    [true, 'crit', 7887, 22305.1],
    [true, 'nonCrit', 3105.119, 22305.1],
  ])(
    'calculate standard+anomaly damage, stunned: %o, critMode: %s',
    (isStunned, critMode, expectedStandardDmg, expectedAnomalyDmg) => {
      const calc = calculator([
        ...agent('Anby', level60, ...vortexRevolver, ...statBuffs),
        own.common.critMode.add(critMode),
        enemy.common.def.add(635),
        enemy.common.res_.electric.add(0.1),
        conditionalEntries(
          'enemy',
          'Anby',
          null
        )(enemyMeta.conditionals.isStunned.name, isStunned ? 1 : 0),
        enemyDebuff.common.resRed_.electric.add(0.15),
        enemyDebuff.common.dmgInc_.add(0.1),
        enemyDebuff.common.dmgRed_.add(0.15),
        enemyDebuff.common.stun_.add(1.5),
        enemyDebuff.common.unstun_.add(1),
      ])
      expect(calc.compute(anby.base.atk).val).toBeCloseTo(baseAtk)
      expect(calc.compute(anby.final.atk).val).toBeCloseTo(finalAtk)

      expect(
        calc.withTag({ src: 'Anby', dst: 'Anby' }).compute(
          read(
            toTag({
              sheet: 'Anby',
              name: 'standardDmgInst',
              dim: 'standardDmg',
            })!,
            undefined
          )
        ).val
      ).toBeCloseTo(expectedStandardDmg)

      expect(
        calc.withTag({ src: 'Anby', dst: 'Anby' }).compute(
          read(
            toTag({
              sheet: 'Anby',
              name: 'anomalyDmgInst',
              dim: 'anomalyDmg',
            })!,
            undefined
          )
        ).val
      ).toBeCloseTo(expectedAnomalyDmg)
    }
  )
  it('calculate specific elemental damage bonus separate from common', () => {
    const calc = calculator([
      ...agent(
        'Anby',
        level60,
        ...vortexRevolver,
        ...statBuffs,
        ownBuff.initial.common_dmg_.add(0.2),
        ...ownBuff.combat.dmg_.electric.addWithDmgType('chain', 0.3)
      ),
      own.common.critMode.add('avgHit'),
      enemy.common.def.add(635),
      enemy.common.res_.electric.add(0.1),
      conditionalEntries('enemy', 'Anby', null)('isStunned', 1),
      enemyDebuff.common.resRed_.electric.add(0.15),
      enemyDebuff.common.dmgInc_.add(0.1),
      enemyDebuff.common.dmgRed_.add(0.15),
      enemyDebuff.common.stun_.add(1.5),
      enemyDebuff.common.unstun_.add(1),
    ])
    expect(calc.compute(anby.final.dmg_).val).toBeCloseTo(0)
    expect(calc.compute(anby.final.dmg_.electric).val).toBeCloseTo(0.4)
    for (const hit of anby.final.dmg_.electric.withDmgType('chain'))
      expect(calc.compute(hit).val).toBeCloseTo(0.7)
    for (const hit of anby.final.dmg_.withDmgType('chain'))
      expect(calc.compute(hit).val).toBeCloseTo(0)
    expect(calc.compute(anby.final.common_dmg_).val).toBeCloseTo(0.2)
  })
  it('keeps bundled damage, daze, and anomaly buildup bases isolated', () => {
    const calc = calculator(agent('Anby', { basic: 1 })).withTag({
      src: 'Anby',
      dst: 'Anby',
    })

    expect(
      calc.compute(
        read(
          toTag({
            sheet: 'Anby',
            name: 'BasicAttackTurboVolt_0',
            dim: 'dazeBuildup',
          })!,
          undefined
        )
      ).val
    ).toBeCloseTo(18.408)
    expect(
      calc.compute(
        read(
          toTag({
            sheet: 'Anby',
            name: 'BasicAttackTurboVolt_0',
            dim: 'anomBuildup',
          })!,
          undefined
        )
      ).val
    ).toBeCloseTo(0)
  })
})

describe('disc2p test', () => {
  it('calculate initial stats', () => {
    const calc = calculator(
      agent(
        'Anby',
        {},
        ...discTagMapNodeEntries({ atk: 100 }, { BranchBladeSong: 2 })
      )
    ).withTag({ src: 'Anby', dst: 'Anby' })
    expect(calc.compute(anby.final.atk).val).toBeCloseTo(195)
    expect(calc.compute(anby.final.crit_dmg_).val).toBeCloseTo(0.66)
  })
})

/** A squad of level 1 agents with nothing levelled */
function level1SquadCalculator(
  members: readonly CharacterKey[],
  roster: readonly CharacterKey[] = members
) {
  return calculator([
    ...teamData(members, roster),
    ...roster.flatMap((key) => agent(key)),
  ])
}

describe('team', () => {
  test('can count faction and specialty', () => {
    const calc = level1SquadCalculator(['Anby', 'Anton'])
    expect(calc.compute(team.common.count.withSpecialty('attack')).val).toEqual(
      1
    )
    expect(calc.compute(team.common.count.withSpecialty('stun')).val).toEqual(1)
    expect(
      calc.compute(team.common.count.withSpecialty('anomaly')).val
    ).toEqual(0)
    expect(
      calc.compute(team.common.count.withFaction('CunningHares')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withFaction('BelebogHeavyIndustries')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withFaction('StarsOfLyra')).val
    ).toEqual(0)
    expect(
      calc.compute(team.common.count.withFaction('UnknownRealm')).val
    ).toEqual(0)
  })
  test('counts faction, specialty and attribute for members outside the roster', () => {
    const calc = level1SquadCalculator(['Anby', 'Anton', 'Koleda'], ['Anby'])
    expect(calc.compute(team.common.count.withSpecialty('attack')).val).toEqual(
      1
    )
    expect(calc.compute(team.common.count.withSpecialty('stun')).val).toEqual(2)
    expect(
      calc.compute(team.common.count.withSpecialty('anomaly')).val
    ).toEqual(0)
    expect(
      calc.compute(team.common.count.withFaction('CunningHares')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withFaction('BelebogHeavyIndustries')).val
    ).toEqual(2)
    expect(calc.compute(team.common.count.electric).val).toEqual(2)
    expect(calc.compute(team.common.count.fire).val).toEqual(1)
    expect(calc.compute(team.common.count.ice).val).toEqual(0)

    // Per-member counts stay 0 outside the roster so Anomaly stat lookups skip them.
    expect(
      calc.withTag({ src: 'Anby' }).compute(own.common.count.electric).val
    ).toEqual(1)
    expect(
      calc.withTag({ src: 'Anton' }).compute(own.common.count.electric).val
    ).toEqual(0)
    expect(
      calc.withTag({ src: 'Koleda' }).compute(own.common.count.fire).val
    ).toEqual(0)
    expect(calc.withTag({ src: 'Anton' }).compute(own.char.key).val).toEqual('')
    expect(
      calc.withTag({ src: 'Anton' }).compute(own.char.specialty).val
    ).toEqual('')
    expect(
      calc.withTag({ src: 'Anton' }).compute(own.char.attribute).val
    ).toEqual('electric')
  })
  test('target works', () => {
    const calc = calculator([
      ...teamData(['Seth', 'Vivian']),
      ...agent('Vivian', level60, ...statBuffs),
      ...agent('Seth', level60, ...statBuffs),
      own.common.critMode.add('avg'),
      enemy.common.def.add(635),
      enemy.common.res_.electric.add(0.1),
      conditionalEntries(
        'Vivian',
        'Vivian',
        'Seth'
      )(Vivian.conditionals.abloom.name, 1),
      enemyDebuff.common.resRed_.electric.add(0.15),
      enemyDebuff.common.dmgInc_.add(0.1),
      enemyDebuff.common.dmgRed_.add(0.15),
      enemyDebuff.common.stun_.add(1.5),
      enemyDebuff.common.unstun_.add(1),
    ]).withTag({ src: 'Vivian', dst: 'Seth', preset: 'preset0' })
    expect(calc.compute(own.final.atk).val).toBeCloseTo(1078.2, 1)
    expect(calc.compute(member1.final.atk).val).toBeCloseTo(1078.2, 1)
    expect(calc.compute(target.final.atk).val).toBeCloseTo(821.76, 1)
    expect(calc.compute(target.final.anomProf).val).toBeCloseTo(428, 1)
    expect(calc.compute(member0.final.anomProf).val).toBeCloseTo(428, 1)

    expect(
      calc
        .withTag({ src: 'Vivian', dst: 'Vivian', preset: 'preset0' })
        .compute(prevMember.final.anomProf).val
    ).toBeCloseTo(428, 1)
    expect(
      calc
        .withTag({ src: 'Vivian', dst: 'Vivian', preset: 'preset0' })
        .compute(nextMember.final.anomProf).val
    ).toBeCloseTo(428, 1)

    expect(
      calc.compute(
        read(Vivian.buffs.core_electric_anom_mv_mult_.tag, undefined)
      ).val
    ).toBeCloseTo(456 * 0.1 * 0.032)
  })
})

describe('generated stats', () => {
  test.each(allCharacterKeys)('%s has a known faction', (key) => {
    const { faction } = getCharacterMeta(key)
    expect(
      allFactionKeys,
      `${key} has unknown faction ${String(faction)}`
    ).toContain(faction)
  })
  test('counts Robin as an Unknown Realm Defense agent', () => {
    const calc = level1SquadCalculator(['Anby', 'Robin'])
    expect(
      calc.compute(team.common.count.withFaction('UnknownRealm')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withFaction('CunningHares')).val
    ).toEqual(1)
    expect(
      calc.compute(team.common.count.withSpecialty('defense')).val
    ).toEqual(1)
  })
})

describe('sheet', () => {
  test('buff entries', () => {
    const sheets = new Set([
      ...allCharacterKeys,
      'wengine',
      ...allWengineKeys,
      'disc',
      ...allDiscSetKeys,
      'anomaly',
    ])
    for (const { tag } of data) {
      if (tag.et && tag.qt && tag.q) {
        switch (tag.et) {
          case 'notOwnBuff':
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'teamBuff': {
            const { sheet } = (ownTag as any)[tag.qt][tag.q]
            // Buff entries are for agg queries inside a sheet
            if (sheet === 'agg' && sheets.has(tag.sheet as any)) continue
            fail(`Ill-form entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'enemyDeBuff': {
            const { sheet } = (enemyTag as any)[tag.qt][tag.q]
            if (sheet === 'agg' && sheets.has(tag.sheet as any)) continue
            if (sheet === tag.sheet) continue
            fail(`Ill-form entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'own': {
            const desc = (ownTag as any)[tag.qt]?.[tag.q]
            if (!desc) continue
            const { sheet } = desc
            if (!sheet) continue
            if (sheet === 'iso' || sheet === 'agg' || sheet === tag.sheet)
              continue
            fail(`Illform entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          case 'enemy': {
            const desc = (enemyTag as any)[tag.qt]?.[tag.q]
            if (!desc) continue
            const { sheet } = desc
            if (!sheet) continue
            if (sheet === 'agg' || sheet === tag.sheet) continue
            fail(`Illform entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
        }
      }
    }
  })
})
