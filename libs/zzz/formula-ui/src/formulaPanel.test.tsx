import { Calculator } from '@genshin-optimizer/game-opt/engine'
import {
  bangbooMaxLevels,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  bangbooTagMapNodeEntries,
  conditionalEntries,
  discTagMapNodeEntries,
  enemy,
  loadFormulaSheets,
  own,
  ownBuff,
  wengineTagMapNodeEntries,
  withPreset,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Setup } from './formulaTestUtils'
import {
  addSourceNames,
  hitTag,
  linesOf,
  open,
  openPanel,
  rowsIn,
} from './formulaTestUtils'
import { loadTeamSheets } from './teamSheets'

// Numbers of a kit are cited by file and line of the 3.4 game text in
// libs/zzz/dm-localization/assets/locales/en, e.g. char_Lucy_gen.json
// mindscapes.4

beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(
    [
      'Anby',
      'Lucy',
      'Sunbringer',
      'Ben',
      'Caesar',
      'Miyabi',
      'Yixuan',
      'PanYinhu',
      'Lighter',
      'Nicole',
      'Trigger',
      'Dialyn',
      'Jane',
      'Phoenix',
      'Vivian',
      'Promeia',
      'NangongYu',
      'Velina',
      'Sunna',
      'Sigrid',
      'Kafka',
      'Robin',
      'Remielle',
      'Billy',
    ],
    [
      'SteamOven',
      'IridescentStarsong',
      'SpectralGaze',
      'HailstormShrine',
      'DeepSeaVisitor',
    ],
    ['Snap', 'Sleepwalkerboo', 'BiggestFan']
  )
})
afterEach(() => {
  vi.restoreAllMocks()
})

const basicHit = 'BasicAttackTurboVolt_0:standardDmg'
const benHit = 'BasicAttackDebtReconciliation_0:standardDmg'
const yixuanHit = 'BasicAttackCirrusStrike_0:sheerDmg'

// Her bonus from initial Anomaly Mastery starts above 150
// (char_Promeia_gen.json core)
const promeiaSetup: Setup = {
  squad: ['Promeia'],
  squadMindscape: { Promeia: 6 },
  squadMember: { Promeia: [ownBuff.initial.anomMas.add(100)] },
  team: ['mercilessJudgmentAbloom', 'presumptionOfGuilt'].map((name) =>
    conditionalEntries('Promeia', 'Promeia', null)(name, 1)
  ),
}
// char_Promeia_gen.json mindscapes.6
const promeiaM6ResIgn = expect.stringMatching(/^Promeia · Mindscape 6 .* 15%$/)

// Steam Oven, 4 Fanged Metal and disc stats. 2 Fanged Metal give 10% Physical
// DMG (disc_FangedMetal_gen.json desc2)
const anbyGear: TagMapNodeEntries = [
  ...wengineTagMapNodeEntries({
    key: 'SteamOven',
    level: 60,
    modification: 5,
    phase: 1,
  }),
  ...discTagMapNodeEntries(
    { physical_dmg_: 0.3, crit_: 0.24, crit_dmg_: 0.48, pen: 27, pen_: 0.24 },
    { FangedMetal: 4 }
  ),
]
const setup = { member: anbyGear }
const anbyDiscs = discTagMapNodeEntries({ atk: 316, atk_: 0.3 }, {})

const starsong = wengineTagMapNodeEntries({
  key: 'IridescentStarsong',
  level: 60,
  modification: 5,
  phase: 5,
})

const lineValue = (line: string) =>
  Number(line.match(/(-?[\d.,]+)%?$/)?.[1].replace(',', '') ?? 0)

/** Opens everything below a stat, and checks each value against its parts. */
function expectToCombine(row: HTMLElement, isStat = true) {
  open(row)
  const lines = linesOf(row)
  expect(lines.join()).not.toMatch(/agg|dyn|_|undefined|NaN/)
  if (isStat) {
    const percent = lines.find((line) => /% [\d.]+%$/.test(line))
    const [base, ...rest] = lines.filter((line) => line !== percent)
    const factor = 1 + (percent ? lineValue(percent) / 100 : 0)
    const total = rest.reduce(
      (total, line) => total + lineValue(line),
      lineValue(base) * factor
    )
    const text = row.textContent.trim()
    // Values are shown rounded to about five digits
    const tolerance = 0.05 * (lines.length + 1) + Math.abs(total) * 0.0006
    expect(Math.abs(total - lineValue(text)), `${text}: ${lines}`).toBeLessThan(
      tolerance
    )
  }
  for (const line of rowsIn(row))
    expectToCombine(
      line,
      /^(Base|Initial|Combat|Final) /.test(line.textContent.trim())
    )
}

describe('stats in the formula panel', () => {
  it('opens each stat into its sources, Drive Disc stats apart from set effects', () => {
    const { sources } = openPanel('Anby', basicHit, setup)
    expect(sources('Physical Basic DMG Bonus 40%')).toEqual([
      'Fanged Metal · 2-Set 10%',
      'Drive Disc stats 30%',
    ])
    expect(sources('CRIT Rate 29.0%')).toEqual([
      'Drive Disc stats 24%',
      'Base stat 5%',
    ])
    expect(sources('CRIT DMG 98%')).toEqual([
      'Drive Disc stats 48%',
      'Base stat 50%',
    ])
    expect(sources('PEN 27')).toEqual(['Drive Disc stats 27'])
    expect(sources('PEN Ratio 24%')).toEqual(['Drive Disc stats 24%'])
  })

  it('opens RES Ignore and every kind of DEF Ignore', () => {
    const { sources } = openPanel(
      'Sunbringer',
      'BasicAttackThornbreak_0:sharpDmg',
      {
        member: [
          ownBuff.initial.resIgn_.add(0.1),
          ownBuff.combat.defIgn_.add(0.2),
          ownBuff.combat.sharp_defIgn_.add(0.3),
        ],
      }
    )
    expect(sources('RES Ignore 10%')).toEqual(['Other source 10%'])
    expect(sources('DEF Ignore 20%')).toEqual(['Other source 20%'])
    expect(sources('Sharp DMG DEF Ignore 30%')).toEqual(['Other source 30%'])
  })

  it('lists what only direct hits ignore on those hits alone', () => {
    // Robin's M1 ignores 20% DEF and her M2 15% RES (char_Robin_gen.json
    // mindscapes.1 and mindscapes.2). Both work in `OnHitOther`, which covers
    // direct hits only:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Robin_Talent_01.json#L292-L302
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Robin_Talent_02.json#L31-L41
    const robin = conditionalEntries('Robin', 'Robin', null)
    const setup: Setup = {
      squad: ['Robin'],
      squadMindscape: { Robin: 2 },
      team: [robin('accentBeat', 1), robin('aftershock', 1)],
    }
    const { sources } = openPanel('Anby', basicHit, setup)
    expect(sources('Direct DMG DEF Ignore 20%')).toEqual([
      expect.stringMatching(/^Robin · Mindscape 1 .*20%$/),
    ])
    expect(sources('Direct DMG RES Ignore 15%')).toEqual([
      expect.stringMatching(/^Robin · Mindscape 2 .*15%$/),
    ])
    cleanup()

    const anomaly = openPanel('Anby', 'anomalyDmgInst', setup)
    expect(anomaly.statRows(/^Anomaly Proficiency/)).toHaveLength(1)
    expect(anomaly.dialog.textContent).not.toMatch(/Direct DMG|Robin/)
  })

  it.each([
    ['Anby', basicHit],
    ['Anby', 'UltimateOverdriveEngine_0:standardDmg'],
    ['Anby', 'anomalyDmgInst'],
    ['Miyabi', 'ChainAttackSpringsCall_0:standardDmg'],
    ['Yixuan', yixuanHit],
    ['Ben', benHit],
    ['Ben', 'core_shield'],
    ['Sunbringer', 'BasicAttackThornbreak_0:sharpDmg'],
  ] as const)(
    'lists named parts that combine to every stat of %s %s, at every level',
    (key, hit) => {
      const { statRows } = openPanel(key, hit, {
        member: [
          ...anbyGear,
          ownBuff.combat.anomProf.add(30),
          ownBuff.combat.hp_.add(0.15),
        ],
        mindscape: 6,
        squad: ['Lucy', 'Caesar', 'PanYinhu'].filter(
          (teammate) => teammate !== key
        ) as CharacterKey[],
        squadMindscape: { Lucy: 4, Caesar: 1 },
        squadMember: { Caesar: starsong },
        team: [
          conditionalEntries('Lucy', 'Lucy', null)('cheerOn', 1),
          conditionalEntries('PanYinhu', 'PanYinhu', null)('meridian_flow', 1),
          conditionalEntries(
            'IridescentStarsong',
            'Caesar',
            null
          )('aftershock', 2),
          conditionalEntries('Caesar', 'Caesar', null)('radiant_aegis', 1),
          enemy.common.res_.add(0.3),
          enemy.common.defRed_.add(0.1),
          enemy.common.dmgInc_.add(0.2),
          conditionalEntries('enemy', key, null)('isStunned', 1),
        ],
      })
      const rows = statRows(/\d/)
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) expectToCombine(row)
    }
  )

  it('splits ATK into base, percentage and flat parts at each stage', () => {
    const { sources, follow } = openPanel('Anby', basicHit, {
      member: [
        ...anbyDiscs,
        ownBuff.combat.atk_.add(0.2),
        ownBuff.combat.atk.add(100),
      ],
    })
    // Up to rounding: 658.96 × 1.3 + 316 = 1172.65, then 1172.65 × 1.2 + 100 = 1507.18
    expect(sources('Final ATK 1507.2')).toEqual([
      'Initial ATK 1172.6',
      'Combat ATK% 20%',
      'Combat flat ATK 100',
    ])
    expect(follow('Final ATK 1507.2', 'Combat ATK% 20%')).toEqual([
      'Other source 20%',
    ])
    expect(follow('Final ATK 1507.2', 'Combat flat ATK 100')).toEqual([
      'Other source 100',
    ])
    expect(follow('Final ATK 1507.2', 'Initial ATK 1172.6')).toEqual([
      'Base ATK 658.96',
      'Initial ATK% 30%',
      'Initial flat ATK 316',
    ])
  })

  it('leaves out empty parts, and a stage without bonuses', () => {
    const { sources } = openPanel('Anby', basicHit, {
      member: discTagMapNodeEntries({ atk_: 0.3 }, {}),
    })
    expect(sources(/^Final ATK/)).toEqual([
      'Base ATK 658.96',
      'Initial ATK% 30%',
    ])
    cleanup()
    const bare = openPanel('Anby', basicHit)
    expect(bare.sources(/^Final ATK/)).toEqual(['Base ATK 658.96'])
    expect(bare.follow(/^Final ATK/, /^Base/)).toEqual([
      'Anby 583.96',
      'Anby · Core Skill 75',
    ])
  })

  it('opens DEF, AP and Anomaly Mastery', () => {
    const member = discTagMapNodeEntries(
      { def: 184, def_: 0.48, anomProf: 92, anomMas_: 0.3 },
      {}
    )
    const shield = openPanel('Ben', 'core_shield', { member })
    expect(shield.sources(/^Final DEF/)).toEqual([
      'Base DEF 724.04',
      'Initial DEF% 48%',
      'Initial flat DEF 184',
    ])
    cleanup()
    const anomaly = openPanel('Anby', 'anomalyDmgInst', {
      member: [...member, ownBuff.combat.anomProf.add(50)],
    })
    expect(anomaly.sources(/^Anomaly Proficiency/)).toEqual([
      'Initial Anomaly Proficiency 185',
      'Combat flat Anomaly Proficiency 50',
    ])
    cleanup()
    const mastery = openPanel('Anby', own.final.anomMas.tag, { member })
    expect(mastery.sources(/Anomaly Mastery/)).toEqual([
      'Base Anomaly Mastery 94',
      'Initial Anomaly Mastery% 30%',
    ])
  })

  it('opens a bonus that scales on another stat into that stat', () => {
    const { follow } = openPanel('Ben', benHit)
    expect(follow(/^Final ATK/, /flat ATK/)).toEqual([
      'Ben · Core Passive: Guardian 579.23',
    ])
    expect(follow(/^Final ATK/, /flat ATK/, /^Ben/)).toEqual([
      'Initial DEF 724.04',
    ])
    expect(follow(/^Final ATK/, /flat ATK/, /^Ben/, /DEF/)).toEqual([
      'Base DEF 724.04',
    ])
  })

  it('opens a teammate’s buff into the teammate’s stat', () => {
    const { follow } = openPanel('Anby', basicHit, {
      squad: ['Lucy'],
      squadMember: { Lucy: discTagMapNodeEntries({ atk: 316 }, {}) },
      team: [conditionalEntries('Lucy', 'Lucy', null)('cheerOn', 1)],
    })
    expect(follow(/^Final ATK/, /flat ATK/, /^Lucy/)).toEqual([
      'Initial ATK (Lucy) 974.96',
    ])
    expect(follow(/^Final ATK/, /flat ATK/, /^Lucy/, /ATK/)).toEqual([
      'Base ATK (Lucy) 658.96',
      'Initial flat ATK (Lucy) 316',
    ])
  })

  it('opens Sheer Force into ATK and HP, and direct bonuses', () => {
    const { sources, follow } = openPanel('Yixuan', yixuanHit, {
      member: [
        ...discTagMapNodeEntries({ atk: 316, hp: 2200, hp_: 0.3 }, {}),
        ownBuff.combat.atk_.add(0.1),
        ownBuff.combat.hp_.add(0.1),
      ],
      squad: ['PanYinhu'],
      team: [
        conditionalEntries('PanYinhu', 'PanYinhu', null)('meridian_flow', 1),
      ],
    })
    // 30% of ATK and 10% of HP, row 1371501 of
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AvatarSkillLevelTemplateTb.json#L47997-L48019
    // and 18% of Pan Yinhu’s initial ATK (char_PanYinhu_gen.json core)
    expect(sources(/^Sheer Force/)).toEqual([
      'From ATK 392.23',
      'From HP 1439.5',
      'Pan Yinhu · Core Passive: Meridian Enlightenment EX Special Attack: Mountainous Pulse Strike hits an enemy and triggers Quick Assist 119.14',
    ])
    expect(follow(/^Sheer Force/, /^From ATK/)).toEqual(['Final ATK 1307.4'])
    expect(follow(/^Sheer Force/, /^From ATK/, /ATK/)).toEqual([
      'Initial ATK 1188.6',
      'Combat ATK% 10%',
    ])
    expect(follow(/^Sheer Force/, /^From HP/, /HP/, /^Initial HP/)).toEqual([
      'Base HP 8373.9',
      'Initial HP% 30%',
      'Initial flat HP 2200',
    ])
    expect(follow(/^Sheer Force/, /^Pan/)).toEqual([
      'Initial ATK (Pan Yinhu) 661.92',
    ])
  })

  it('opens in-combat Sheer Force into what ATK and HP gain in combat', () => {
    const { statRows, sources } = openPanel(
      'Yixuan',
      own.combat.sheerForce.tag,
      {
        member: [
          ...discTagMapNodeEntries({ atk: 316 }, {}),
          ownBuff.combat.atk_.add(0.1),
          ownBuff.combat.atk.add(100),
        ],
      }
    )
    // 30% of 1188.57 × 10% + 100
    expect(sources(/Sheer Force 65.66/)).toEqual(['From ATK 65.66'])
    const [gain] = rowsIn(statRows(/Sheer Force 65.66/)[0])
    open(gain)
    expect(linesOf(gain)).toEqual([
      'Initial ATK 1188.6',
      'Combat ATK% 10%',
      'Combat flat ATK 100',
    ])
  })

  it('works a deeper level out only once it is opened', () => {
    const trace = vi.spyOn(Calculator.prototype, 'traceStat')
    const { sources, follow, dialog } = openPanel('Yixuan', yixuanHit)
    sources(/^Sheer Force/)
    expect(trace).toHaveBeenCalledTimes(1)
    expect(dialog.textContent).not.toContain('Final ATK')
    follow(/^Sheer Force/, /^From ATK/)
    expect(trace).toHaveBeenCalledTimes(2)
    expect(dialog.textContent).toContain('Final ATK')
    expect(dialog.textContent).not.toContain('Base ATK')
  })

  it('says so when a stat has no sources', () => {
    const { sources } = openPanel('Anby', basicHit)
    expect(sources('RES Ignore 0%')).toEqual(['No sources'])
  })

  it('shows the cap of a CRIT Rate above it', () => {
    const { sources } = openPanel('Anby', basicHit, {
      member: [...anbyGear, ownBuff.combat.crit_.add(0.8)],
    })
    expect(sources('CRIT Rate 100%')).toEqual([
      'Drive Disc stats 24%',
      'Base stat 5%',
      'Other source 80%',
      'Total 109.0%',
      'Cap 100%',
    ])
  })

  it('lists only the bonuses that apply to the hit', () => {
    const bonuses = [
      ...ownBuff.combat.dmg_.addWithDmgType('ult', 0.5),
      ...ownBuff.combat.dmg_.addWithDmgType('basic', 0.25),
    ]
    const dmgBonus = (hit: string) => {
      const { sources } = openPanel('Anby', hit, { member: bonuses })
      const lines = sources(/ DMG Bonus \d/)
      cleanup()
      return lines
    }
    expect(dmgBonus(basicHit)).toEqual(['Other source 25%'])
    expect(dmgBonus('UltimateOverdriveEngine_0:standardDmg')).toEqual([
      'Other source 50%',
    ])
  })

  it('names the teammate a buff comes from', () => {
    // Lucy's M4 gives the squad 10% CRIT DMG (char_Lucy_gen.json mindscapes.4)
    const { sources } = openPanel('Anby', basicHit, {
      squad: ['Lucy'],
      squadMindscape: { Lucy: 4 },
      team: [conditionalEntries('Lucy', 'Lucy', null)('cheerOn', 1)],
    })
    expect(sources(/^CRIT DMG/)).toEqual([
      'Base stat 50%',
      'Lucy · Mindscape 4 In the Cheer On! state 10%',
    ])
  })

  it('counts a non-stacking buff once, under the member whose copy applies', () => {
    const { sources } = openPanel('Anby', basicHit, {
      squad: ['Ben', 'Caesar'],
      squadMember: { Ben: starsong, Caesar: starsong },
      team: (['Ben', 'Caesar'] as const).map((key) =>
        conditionalEntries('IridescentStarsong', key, null)('aftershock', 2)
      ),
    })
    expect(sources('DMG Bonus 27.2%')).toEqual([
      'Iridescent Starsong · Grand Nocturne (Caesar) The equipper launches an Aftershock 27.2%',
    ])
  })

  it('names a buff by its label and its place on the sheet', () => {
    // Of Yixuan's Basic Attacks only two get this bonus (char_Yixuan_gen.json
    // core)
    const { sources } = openPanel('Yixuan', 'BasicAttackAuricArray_0:sheerDmg')
    expect(sources(/^DMG Bonus/)).toEqual([
      'Yixuan · Core Passive: Grandmaster of Mysticism Basic Attack: Auric Array, Basic Attack: Qingming Eruption DMG 60%',
    ])
  })

  it('tells the buffs of one sheet to the same stat apart', () => {
    // Anby's M2 applies to Basic Attack: Thunderbolt only, and M6 to every Basic
    // Attack (char_Anby_gen.json mindscapes.2, mindscapes.6)
    const { sources } = openPanel('Anby', 'BasicAttackThunderbolt_0', {
      mindscape: 6,
      conds: { m6ChargeConsumed: 1 },
      team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)],
    })
    expect(sources(/ DMG Bonus \d/)).toEqual([
      'Anby · Mindscape 6 Basic DMG Bonus · Stack of Charge consumed 45%',
      'Anby · Mindscape 2 Basic Attack: Thunderbolt DMG Bonus 30%',
    ])
  })

  it('names a buff that is applied per damage type, apart from another to the same stat', () => {
    // The 50% CRIT DMG that Assault has against Gnawed enemies, and 50% more at
    // M2 (char_Jane_gen.json core, mindscapes.2)
    const { sources } = openPanel('Jane', 'anomalyDmgInst', {
      mindscape: 2,
      conds: { gnawed: 1 },
    })
    expect(sources(/^Anomaly CRIT DMG/)).toEqual([
      'Jane · Core Passive: Insight Enemy in Gnawed state 50%',
      'Jane · Mindscape 2 Enemy in Gnawed state 50%',
    ])
  })

  // The bonuses of one Abloom source, which every squad member's hit takes:
  // Phoenix's 40% CRIT DMG and M6 DEF Ignore (char_Phoenix_gen.json
  // basic.BasicAttackPurifyingFlame and mindscapes.6), and Vivian's M2 RES
  // Ignore (char_Vivian_gen.json mindscapes.2)
  it.each(['Miyabi', 'Phoenix', 'Vivian'] as const)(
    'names the owner of an Abloom source on the hit of %s',
    (src) => {
      const setup: Setup = {
        squad: ['Phoenix', 'Vivian'],
        squadMindscape: { Phoenix: 6, Vivian: 2 },
        team: [
          conditionalEntries('Phoenix', 'Phoenix', null)('basicAbloom', 1),
          conditionalEntries('Phoenix', 'Phoenix', null)('ultAbloom', 1),
          conditionalEntries('Vivian', 'Vivian', null)('abloom', 1),
        ],
      }
      const abloom = (owner: CharacterKey, name: string) =>
        openPanel('Miyabi', { ...hitTag(owner, name), src }, setup)

      const basic = abloom('Phoenix', 'basicAbloomDmg')
      expect(basic.sources(/^Anomaly CRIT DMG/)).toEqual([
        expect.stringMatching(
          /^Phoenix · Basic Attack: Purifying Flame [^()]* 40%$/
        ),
      ])
      expect(basic.sources(/^DEF Ignore/)).toEqual([
        expect.stringMatching(/^Phoenix · Mindscape 6 [^()]*40%$/),
      ])
      expect(basic.dialog.textContent).not.toContain('Vivian')
      cleanup()

      const ult = abloom('Phoenix', 'ultAbloomDmg')
      expect(ult.sources(/^Anomaly CRIT DMG/)).toEqual([
        expect.stringMatching(/^Phoenix · Soul-Searching Blaze [^()]* 40%$/),
      ])
      cleanup()

      const core = abloom('Vivian', 'coreAbloomDmg')
      // Phoenix's M6 also gives her own hits RES Ignore (line 368)
      expect(core.sources(/^RES Ignore/)).toContainEqual(
        expect.stringMatching(/^Vivian · Mindscape 2 [^()]*15%$/)
      )
      expect(core.statRows(/^DEF Ignore [1-9]/)).toEqual([])
    }
  )

  it.each([
    { src: 'Miyabi', name: 'mercilessJudgmentAbloomDmg', resIgn: false },
    { src: 'Miyabi', name: 'promeiaM6AbloomDmg', resIgn: false },
    { src: 'Promeia', name: 'mercilessJudgmentAbloomDmg', resIgn: true },
    { src: 'Promeia', name: 'promeiaM6AbloomDmg', resIgn: true },
  ] as const)(
    'names what Promeia adds to $name from the Anomaly of $src',
    ({ src, name, resIgn }) => {
      const { sources } = openPanel(
        'Miyabi',
        { ...hitTag('Promeia', name), src },
        promeiaSetup
      )
      expect(sources(/^Buff Bonus/)).toEqual([
        expect.stringMatching(/^Promeia · Core Passive: Thief of Flames .*%$/),
      ])
      // char_Promeia_gen.json ability, mindscapes.1
      expect(sources(/^Enemy DEF Reduction/)).toEqual([
        expect.stringMatching(
          /^Promeia · Additional Ability: Vessel of Ice .* 40%$/
        ),
        expect.stringMatching(/^Promeia · Mindscape 1 .* 20%$/),
      ])
      expect(sources(/^RES Ignore/)).toEqual(
        resIgn ? [promeiaM6ResIgn] : ['No sources']
      )
    }
  )

  it('names the Mindscape 6 of Promeia on her Attribute Anomaly', () => {
    const { sources, statRows } = openPanel(
      'Miyabi',
      { ...hitTag('Promeia', 'anomalyDmgInst'), src: 'Promeia' },
      promeiaSetup
    )
    expect(sources(/^RES Ignore/)).toEqual([promeiaM6ResIgn])
    // Her other bonuses are for Abloom alone
    expect(sources(/^Buff Bonus/)).toEqual(['No sources'])
    expect(statRows(/^Enemy DEF Reduction/)).toEqual([])
  })

  it.each([
    { src: 'Miyabi', name: 'vibratoAbloomDmg' },
    { src: 'NangongYu', name: 'vibratoAbloomDmg' },
    { src: 'Miyabi', name: 'vibratoModifiedAbloomDmg' },
    { src: 'NangongYu', name: 'vibratoModifiedAbloomDmg' },
    { src: 'NangongYu', name: 'polarityDisorder_dmg' },
  ] as const)(
    'names what Nangong Yu adds to $name with the stats of $src',
    ({ src, name }) => {
      const nangongYu = conditionalEntries('NangongYu', 'NangongYu', null)
      const { sources, follow } = openPanel(
        'Miyabi',
        { ...hitTag('NangongYu', name), src },
        {
          squad: ['NangongYu'],
          squadMindscape: { NangongYu: 6 },
          team: [
            nangongYu('vibratoStacks', 4),
            nangongYu('vibratoModifiedStacks', 4),
            nangongYu('coreBuff', 1),
            nangongYu('m1Debuff', 1),
            // Burn, whose Fire attribute Polarity Disorder takes
            conditionalEntries('anomaly', 'NangongYu', null)('enemyAnomaly', 1),
            enemy.common.res_.fire.add(0.1),
          ],
        }
      )
      // char_NangongYu_gen.json core, mindscapes.1, mindscapes.4
      expect(sources(/^DMG Bonus/)).toEqual([
        expect.stringMatching(
          /^Nangong Yu · Core Passive: Prodigious Idol .* 25%$/
        ),
      ])
      expect(sources(/^Enemy RES Reduction/)).toEqual([
        expect.stringMatching(/^Nangong Yu · Mindscape 1 .* 18%$/),
      ])
      if (src === 'NangongYu')
        expect(follow(/^Anomaly Proficiency/, /^Combat flat/)).toEqual([
          expect.stringMatching(
            /^Nangong Yu · Core Passive: Prodigious Idol .* 120$/
          ),
          expect.stringMatching(/^Nangong Yu · Mindscape 4 .* 40$/),
        ])
      if (name === 'polarityDisorder_dmg')
        expect(sources(/^Enemy RES \d/)).toEqual(['Enemy settings 10%'])
    }
  )

  it('names the one of two buffs that a hit gets', () => {
    // Velina's M4 gives 15% ATK (char_Velina_gen.json mindscapes.4), which an
    // Anomaly gets for the share of its buildup that had the bonus, here half
    // (inferred, see velinaM4.ts)
    const conds = { exSpecialAtk: 1, windBuildupAtk: 0.5 }
    const atk = (hit: string) => {
      const { follow } = openPanel('Velina', hit, { mindscape: 4, conds })
      const lines = follow(/^Final ATK/, /^Combat ATK%/)
      cleanup()
      return lines
    }
    expect(atk('standardDmgInst')).toEqual([
      'Velina · Mindscape 4 Current ATK bonus 15%',
    ])
    expect(atk('anomalyDmgInst')).toEqual([
      'Velina · Mindscape 4 Weighted ATK bonus 7.5%',
    ])
  })

  it('credits a bonus that another sheet passes on to where it comes from', () => {
    // Sunna's Core Passive gives Cat's Gaze 150% CRIT DMG if an Anomaly Agent
    // triggers it, and her M6 50% DMG (char_Sunna_gen.json core, mindscapes.6)
    const catsGaze = (key: CharacterKey, setup: Setup) => {
      const { sources } = openPanel(key, 'catsGaze', setup)
      const lines = [sources(/^DMG Bonus/), sources(/^CRIT DMG/)]
      cleanup()
      return lines
    }
    const focused =
      'Sunna · Mindscape 6 Squad DMG Bonus for Cat’s Gaze only 50%'
    expect(
      catsGaze('Miyabi', {
        squad: ['Sunna'],
        squadMindscape: { Sunna: 6 },
        team: [
          conditionalEntries('Sunna', 'Sunna', null)('focusedCreation', 1),
        ],
      })
    ).toEqual([
      [focused],
      ['Base stat 50%', 'Sunna · Core Passive: Cuteness Is Justice 150%'],
    ])
    const [dmgBonus] = catsGaze('Sunna', {
      mindscape: 6,
      conds: { focusedCreation: 1 },
    })
    expect(dmgBonus).toEqual([focused])
  })

  it('names an Additional Ability', () => {
    const { sources } = openPanel('Yixuan', 'BasicAttackCirrusStrike_0', {
      conds: { meditation: 1 },
      squad: ['Lucy'],
    })
    expect(sources(/^CRIT DMG/)).toEqual([
      'Base stat 50%',
      'Yixuan · Additional Ability: Auric Ink Undercurrent Meditation State 40%',
    ])
  })

  it('tells the stats of a W-Engine from its effect', () => {
    const { sources } = openPanel('Miyabi', 'BasicAttackKazahana_0', {
      member: wengineTagMapNodeEntries({
        key: 'HailstormShrine',
        level: 60,
        modification: 5,
        phase: 1,
      }),
    })
    expect(sources(/^CRIT DMG/)).toEqual([
      'Base stat 50%',
      'Hailstorm Shrine · Frost-Stained Star 50%',
    ])
    expect(sources(/^CRIT Rate/)).toEqual([
      'Hailstorm Shrine 24%',
      'Base stat 5%',
    ])
  })

  it('shows the label a setting has for its current value', () => {
    // 1.5% DMG per Special Attack level (char_Remielle_gen.json
    // special.SpecialAttackOdeToDawnRadiantTurn), in either state of the
    // setting
    const dmgBonus = (phaseFlow: number) => {
      const { sources } = openPanel('Remielle', 'BasicAttackSoloDance_0', {
        conds: { phaseFlow },
      })
      const lines = sources(/DMG Bonus/)
      cleanup()
      return lines
    }
    const radiantTurn = 'Remielle · Special Attack: Ode to Dawn - Radiant Turn'
    expect(dmgBonus(1)).toEqual([`${radiantTurn} Phase Flow active 18%`])
    expect(dmgBonus(2)).toEqual([
      `${radiantTurn} Radiant Turn only (60s from last entry) 18%`,
    ])
  })

  it('traces a bonus from the previous squad member to their stat', () => {
    // Dialyn's Additional Ability: 320% of the ATK of an Attack Agent, or 400%
    // of the Sheer Force of a Rupture Agent (char_Dialyn_gen.json ability)
    const flatDmg = (squad: CharacterKey[], ...path: RegExp[]) => {
      const { follow } = openPanel('Dialyn', 'EXSpecialAttackRock_0', {
        squad,
        squadMember: {
          Billy: [ownBuff.combat.atk.add(100)],
          Yixuan: [ownBuff.combat.sheerForce.add(100)],
        },
      })
      const lines = follow(/Flat DMG/, ...path)
      cleanup()
      return lines
    }
    const bonus =
      'Dialyn · Additional Ability: External Line EX Special Attack: Rock, Scissors, and Paper! Base DMG from the previous squad member'
    // Billy is Attack: 887.28 × 320%
    expect(flatDmg(['Nicole', 'Billy'])).toEqual([`${bonus} 2839.3`])
    expect(flatDmg(['Nicole', 'Billy'], /^Dialyn/)).toEqual([
      'Initial ATK (Billy) 787.28',
      'Combat flat ATK (Billy) 100',
    ])
    // Yixuan is Rupture: 1199.16 × 400%
    expect(flatDmg(['Nicole', 'Yixuan'])).toEqual([`${bonus} 4796.6`])
    expect(flatDmg(['Nicole', 'Yixuan'], /^Dialyn/)).toEqual([
      'Initial Sheer Force (Yixuan) 1099.2',
      'Combat Sheer Force (Yixuan) 100',
    ])
  })

  it('loads the sheet of a buff if only its formulas are loaded', async () => {
    await loadFormulaSheets(['Ellen'], [])
    const { sources } = openPanel('Ellen', 'BasicAttackFlashFreezeTrimming_0', {
      mindscape: 6,
      conds: { exSpecial_chain_quickCharge: 1 },
    })
    // Opening the stat imports her sheet, which can take a while.
    await waitFor(
      () =>
        expect(sources(/^PEN Ratio/)).toEqual([
          'Ellen · Mindscape 6 When Ellen uses an EX Special Attack, Chain Attack, or gains Quick Charge 20%',
        ]),
      { timeout: 10000 }
    )
  }, 20000)

  it('updates the names with the language', async () => {
    const { sources } = openPanel('Anby', basicHit, setup)
    try {
      i18n.addResourceBundle('de', 'discNames_gen', {
        FangedMetal: 'Reißmetall',
      })
      await act(async () => {
        await i18n.changeLanguage('de')
      })
      expect(sources('Physical Basic DMG Bonus 40%')).toContain(
        'Reißmetall · 2-Set 10%'
      )
    } finally {
      await act(async () => {
        await i18n.changeLanguage('en')
      })
    }
  })

  it('shows the same breakdown wherever a stat appears', () => {
    // The Laceration Multiplier also uses the CRIT Rate above its cap
    const { statRows, sources } = openPanel(
      'Sunbringer',
      'BasicAttackThornbreak_0:sharpDmg',
      { member: [ownBuff.combat.crit_.add(1)] }
    )
    expect(statRows(/CRIT Rate/)).toHaveLength(2)
    const uncapped = sources(/CRIT Rate 1[1-9]/)
    expect(uncapped).toContain('Other source 100%')
    expect(sources('CRIT Rate 100%')).toEqual([
      ...uncapped,
      expect.stringMatching(/^Total 1[1-9]/),
      'Cap 100%',
    ])
  })

  it('opens a stat the panel is about', () => {
    const { sources } = openPanel('Anby', own.final.crit_dmg_.tag, setup)
    expect(sources(/^CRIT DMG 98%/)).toEqual([
      'Drive Disc stats 48%',
      'Base stat 50%',
    ])
  })

  it('does not offer one buff of that stat as if it were the stat', () => {
    // Deep Sea Visitor has two buffs that give 10% CRIT Rate each
    // (wengine_DeepSeaVisitor_gen.json phaseDescs)
    const crit = conditionalEntries('DeepSeaVisitor', 'Ellen', null)
    const { statRows, sources } = openPanel('Ellen', own.final.crit_.tag, {
      member: wengineTagMapNodeEntries({
        key: 'DeepSeaVisitor',
        level: 60,
        modification: 5,
        phase: 1,
      }),
      team: [crit('basicHit', 1), crit('iceDashAtkHit', 1)],
    })
    // Final, initial, in combat and base
    expect(
      statRows(/^CRIT Rate/).map((row) => row.textContent!.trim())
    ).toEqual([
      'CRIT Rate 63.4%',
      'CRIT Rate 43.4%',
      'CRIT Rate 20%',
      'CRIT Rate 19.4%',
    ])
    expect(sources('CRIT Rate 20%')).toEqual([
      'Deep Sea Visitor · Lord of Seas Enemy hit with a Basic Attack 10%',
      'Deep Sea Visitor · Lord of Seas Dealing Ice DMG with a Dash Attack 10%',
    ])
  })

  it('works a stat out only once it is opened, and tells whether it is', () => {
    const trace = vi.spyOn(Calculator.prototype, 'traceStat')
    const { statRows, sources, dialog } = openPanel('Anby', basicHit, setup)
    const [row] = statRows('PEN 27')
    expect(row.getAttribute('aria-expanded')).toBe('false')
    expect(dialog.textContent).not.toContain('Drive Disc stats')
    expect(trace).not.toHaveBeenCalled()

    sources('PEN 27')
    expect(row.getAttribute('aria-expanded')).toBe('true')
    expect(trace).toHaveBeenCalledTimes(1)

    fireEvent.click(row)
    expect(row.getAttribute('aria-expanded')).toBe('false')
    expect(dialog.textContent).not.toContain('Drive Disc stats')
  })

  it('leaves the tooltip without rows to open', () => {
    openPanel('Anby', basicHit, setup)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const icon = screen.getByRole('button', {
      name: /formula$/,
      hidden: true,
    })
    fireEvent.pointerEnter(icon, { pointerType: 'mouse' })
    fireEvent.mouseEnter(icon)
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.textContent).toContain('CRIT Rate 29.0%')
    expect(tooltip.querySelector('button')).toBeNull()
  })

  it('names the Bangboo that raises a stat, its skill and what turns that on', () => {
    // 10% at Lv. 10 (bangboo/54015.json in HakushinData c89ce79)
    const { sources } = openPanel('Anby', basicHit, {
      member: anbyGear,
      team: [
        ...bangbooTagMapNodeEntries({ key: 'Snap', ...bangbooMaxLevels }, [
          'Anby',
        ]),
        conditionalEntries('Snap', 'Anby', null)('superstar', 1),
      ],
    })
    expect(sources('DMG Bonus 10%')).toEqual([
      'Snap · Snap! Look at the Camera! Triggers a Dodge Counter, Quick Assist or Assist Follow-Up 10%',
    ])
  })

  // bangboo/54024.json and 54010.json in HakushinData c89ce79
  it('shows the bonus of Sleepwalkerboo as a factor of its own, with its source', () => {
    const factor = /^Independent DMG/
    const hit = 'BasicAttackThornbreak_0:sharpDmg'
    const squad = (key: 'Sleepwalkerboo' | 'BiggestFan') => ({
      squad: ['Sunna' as const],
      team: bangbooTagMapNodeEntries({ key, ...bangbooMaxLevels }, [
        'Sunbringer',
        'Sunna',
      ]),
    })
    const named = openPanel('Sunbringer', hit, squad('Sleepwalkerboo'))
    expect(named.dialog.textContent).toMatch(
      /Independent DMG Multiplier 1\.050 1 \+\s+Independent DMG Bonus 5%/
    )
    expect(named.sources('Independent DMG Bonus 5%')).toEqual([
      'Sleepwalkerboo · Eternal Banner 5%',
    ])
    cleanup()
    const other = openPanel('Sunbringer', hit, squad('BiggestFan'))
    expect(other.statRows(factor)).toEqual([])
    expect(other.dialog.textContent).not.toMatch(/Independent/)
    cleanup()
    const atk = openPanel('Sunna', hitTag('Sunna', 'standardDmgInst'), {
      ...squad('BiggestFan'),
      squad: ['Sunbringer'],
    })
    expect(atk.follow(/^Final ATK/, /^Combat flat ATK/).join()).toContain(
      'Biggest Fan · Fandom Power Unleashed 100'
    )
  })
})

describe('enemy values in the formula panel', () => {
  // Trigger's Core Passive (35%) and M1 (20%), on Stunned and other enemies
  // (char_Trigger_gen.json core, mindscapes.1)
  const trigger = conditionalEntries('Trigger', 'Trigger', null)
  const isStunned = (key: CharacterKey) =>
    conditionalEntries('enemy', key, null)('isStunned', 1)

  it('opens the enemy settings, whether they raise or lower the damage', () => {
    const { sources } = openPanel('Anby', basicHit, {
      team: [
        enemy.common.res_.physical.add(0.1),
        enemy.common.defRed_.add(0.25),
      ],
    })
    expect(sources('Enemy DEF 953')).toEqual(['Enemy settings 953'])
    expect(sources('Enemy RES 10%')).toEqual(['Enemy settings 10%'])
    expect(sources('Enemy DEF Reduction 25%')).toEqual(['Enemy settings 25%'])
    expect(sources('Enemy DMG Taken Increase 0%')).toEqual(['No sources'])
    expect(sources('Enemy DMG Taken Reduction 0%')).toEqual(['No sources'])
  })

  it('lists only the debuffs for the attribute of the hit, each with who applies it', () => {
    // Lighter reduces Ice and Fire RES by 15% (char_Lighter_gen.json core),
    // Caesar's M1 every RES by 15% (char_Caesar_gen.json mindscapes.1)
    const setup: Setup = {
      squad: ['Lighter', 'Caesar'],
      squadMindscape: { Caesar: 1 },
      team: [
        conditionalEntries('Lighter', 'Lighter', null)('morale_burst_hit', 1),
        conditionalEntries('Caesar', 'Caesar', null)('radiant_aegis', 1),
        enemy.common.resRed_.add(0.05),
        enemy.common.resRed_.ice.add(0.5),
      ],
    }
    const resReduction = (key: CharacterKey, hit: string) => {
      const { sources } = openPanel(key, hit, setup)
      const lines = sources(/RES Reduction/)
      cleanup()
      return lines
    }
    expect(
      resReduction('Sunbringer', 'BasicAttackThornbreak_0:sharpDmg')
    ).toEqual([
      'Enemy settings 5%',
      'Lighter · Core Passive: Accelerant In the Morale Burst state, when startup light punches or jab combos hit enemies 15%',
      'Caesar · Mindscape 1 While Radiant Aegis is active 15%',
    ])
    expect(resReduction('Anby', basicHit)).toEqual([
      'Enemy settings 5%',
      'Caesar · Mindscape 1 While Radiant Aegis is active 15%',
    ])
  })

  it('lists a debuff for one damage type on hits of that type alone', () => {
    // Promeia's Additional Ability and M1 ignore DEF for Abloom alone
    // (char_Promeia_gen.json ability, mindscapes.1)
    const defReduction = (name: string) => {
      const { sources } = openPanel(
        'Miyabi',
        { ...hitTag('Promeia', name), src: 'Promeia' },
        {
          ...promeiaSetup,
          team: [...promeiaSetup.team!, enemy.common.defRed_.add(0.05)],
        }
      )
      const lines = sources(/^Enemy DEF Reduction/)
      cleanup()
      return lines
    }
    expect(defReduction('BasicAttackSweepingEdge_0:standardDmg')).toEqual([
      'Enemy settings 5%',
    ])
    expect(defReduction('anomalyDmgInst')).toEqual(['Enemy settings 5%'])
    expect(defReduction('mercilessJudgmentAbloomDmg')).toEqual([
      'Enemy settings 5%',
      expect.stringMatching(
        /^Promeia · Additional Ability: Vessel of Ice .* 40%$/
      ),
      expect.stringMatching(/^Promeia · Mindscape 1 .* 20%$/),
    ])
  })

  it.each([
    ['BasicAttackColdBoreShot_0:standardDmg'],
    ['BasicAttackHarmonizingShot_0:standardDmg'],
    ['anomalyDmgInst'],
  ])(
    'names the Core Passive and M1 of Trigger on %s, Stunned or not',
    (hit) => {
      const setup = { mindscape: 1, team: [trigger('aftershock_hit', 1)] }
      const core =
        "Trigger · Core Passive: Soul-Searching Gaze When Trigger's Aftershock hits an enemy 0.350"
      const stunned = openPanel('Trigger', hit, {
        ...setup,
        team: [...setup.team, isStunned('Trigger')],
      })
      expect(stunned.sources(/^Stun DMG Multiplier 2.050/)).toEqual([
        'Enemy settings 1.500',
        core,
        'Trigger · Mindscape 1 0.200',
      ])
      cleanup()

      const { sources } = openPanel('Trigger', hit, setup)
      expect(sources(/^Stun DMG Multiplier 1.550/)).toEqual([
        'Default value 1.000',
        core,
        'Trigger · Mindscape 1 0.200',
      ])
    }
  )

  it('names who applies a debuff that is not on their own sheet, even the Agent shown', () => {
    const gaze = wengineTagMapNodeEntries({
      key: 'SpectralGaze',
      level: 60,
      modification: 5,
      phase: 1,
    })
    const gazeHit = conditionalEntries(
      'SpectralGaze',
      'Trigger',
      null
    )('hit_aftershock_electric', 1)
    const { sources } = openPanel('Anby', basicHit, {
      squad: ['Trigger', 'Nicole'],
      squadMember: { Trigger: gaze },
      team: [
        gazeHit,
        conditionalEntries('Nicole', 'Nicole', null)('bulletsOrFieldHit', 1),
      ],
    })
    expect(sources('Enemy DEF Reduction 65%').sort()).toEqual([
      'Nicole · Core Passive: Mechanical Case When her enhanced bullets or Energy Field hits an enemy 40%',
      'Spectral Gaze · Wind Seeker (Trigger) When the equipper hits an enemy with an Aftershock, causing Electric DMG 25%',
    ])
    cleanup()

    const own = openPanel('Trigger', 'BasicAttackColdBoreShot_0:standardDmg', {
      member: gaze,
      team: [gazeHit],
    })
    expect(own.sources('Enemy DEF Reduction 25%')).toEqual([
      'Spectral Gaze · Wind Seeker (Trigger) When the equipper hits an enemy with an Aftershock, causing Electric DMG 25%',
    ])
  })

  it('tells the default Unstun DMG Multiplier from the enemy settings', () => {
    const { sources } = openPanel('Anby', basicHit)
    expect(sources('Enemy Unstun DMG Multiplier 1.000')).toEqual([
      'Default value 1.000',
    ])
    cleanup()

    const raised = openPanel('Anby', basicHit, {
      team: withPreset('preset0', enemy.common.unstun_.add(0.25)),
    })
    expect(raised.sources('Stun DMG Multiplier 1.250')).toEqual([
      'Default value 1.000',
      'Enemy settings 0.250',
    ])
  })

  it('opens a Stun DMG Multiplier that an Agent adds to', () => {
    // Sigrid adds 20% (char_Sigrid_gen.json core)
    const setup: Setup = {
      conds: { aerialPatrolSpear: 1 },
      team: [isStunned('Sigrid')],
    }
    const spear =
      'Sigrid · Core Passive: Sky Knight Aerial Patrol Spear active (Sigrid’s hits against Stunned enemies) 0.200'
    const { sources } = openPanel('Sigrid', 'standardDmgInst', setup)
    expect(sources(/^Stun DMG Multiplier 1.700/)).toEqual([
      'Enemy settings 1.500',
      spear,
    ])
    cleanup()

    // Sigrid's 20% is for direct hits only. Kafka raises the multiplier of
    // Disorder to at least 135%, which is less than 150%
    // (char_Kafka_gen.json ability)
    const disorder = openPanel('Sigrid', 'disorderDmgInst_ice', {
      ...setup,
      squad: ['Kafka'],
    })
    expect(disorder.sources(/^Stun DMG Multiplier 1.500/)).toEqual([
      'Enemy settings 1.500',
    ])
  })

  it('opens the Stun DMG Multiplier of a Stunned enemy', () => {
    const { sources } = openPanel('Anby', basicHit, {
      squad: ['Trigger'],
      team: [isStunned('Anby'), trigger('aftershock_hit', 1)],
    })
    expect(sources(/Stun DMG Multiplier 1/)).toEqual([
      'Enemy settings 1.500',
      "Trigger · Core Passive: Soul-Searching Gaze When Trigger's Aftershock hits an enemy 0.350",
    ])
    cleanup()

    const undebuffed = openPanel('Anby', basicHit, {
      team: [isStunned('Anby')],
    })
    expect(undebuffed.sources('Enemy Stun DMG Multiplier 1.500')).toEqual([
      'Enemy settings 1.500',
    ])
  })
})
