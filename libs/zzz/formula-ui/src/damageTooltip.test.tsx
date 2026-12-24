import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import { constant, read, sum, tag } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  conditionalEntries,
  enemy,
  enemyDebuff,
  isGenericDmgInstName,
  loadFormulaSheets,
  own,
  ownBuff,
  wengineTagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import { buffs as CorinBuffs } from '@genshin-optimizer/zzz/formula/meta/char/Corin'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { beforeAll, describe, expect, it } from 'vitest'
import charHugo from '../../localization/assets/locales/en/char_Hugo.json'
import {
  groupJoinedRows,
  joinCatalogRows,
  refFromJoinedRow,
} from './catalogListing'
import { calc, hitTag, type Setup, text } from './formulaTestUtils'
import { formulaText } from './formulaText'

beforeAll(async () => {
  await loadFormulaSheets(
    [
      'Anby',
      'Jane',
      'Yixuan',
      'Miyabi',
      'Claret',
      'Sunbringer',
      'Burnice',
      'Corin',
      'Lighter',
      'Velina',
      'Alice',
      'Kafka',
      'Ben',
      'Grace',
      'StarlightBilly',
      'NangongYu',
      'Aria',
      'Phoenix',
      'Vivian',
      'Hugo',
    ],
    ['SteamOven', 'BigCylinder']
  )
})

/** The tooltip of a hit, as the tooltip shows it: a headline, then one row per factor. */
function tooltip(key: CharacterKey, name: string, setup: Setup = {}) {
  const result = calc(key, setup).compute(
    read(hitTag(setup.sheet ?? key, name), undefined)
  )
  const fText: FormulaText = formulaText(result as never)
  return {
    value: result.val,
    headline: text(fText.formula),
    rows: fText.deps.map((dep) => `${text(dep.name)} := ${text(dep.formula)}`),
  }
}

function rowNamed(rows: string[], name: string) {
  const row = rows.find((row) => row.startsWith(`${name} `))
  if (!row) throw new Error(`no row named ${name} in\n${rows.join('\n')}`)
  return row
}

// Anby Lv60 with Steam Oven, plus PEN 27, Physical DMG 30% and CRIT Rate 16.8%
// ATK = 658.957 + 594 (3.4 Anby.json and HakushinData weapon.json, ID 13005).
const anbyBuild: TagMapNodeEntries = [
  ...wengineTagMapNodeEntries({
    key: 'SteamOven',
    level: 60,
    modification: 5,
    phase: 1,
  }),
  ownBuff.initial.pen.add(27),
  ownBuff.initial.dmg_.physical.add(0.3),
  ownBuff.initial.crit_.add(0.168),
]
const basicHit = 'BasicAttackTurboVolt_0:standardDmg'
/** Each ignore that every hit takes, and the one that only direct hits take */
const directIgnores: TagMapNodeEntries = [
  ownBuff.combat.resIgn_.add(0.02),
  ownBuff.combat.direct_resIgn_.add(0.15),
  ownBuff.combat.defIgn_.add(0.1),
  ownBuff.combat.direct_defIgn_.add(0.2),
]

// 3.4 HakushinData c89ce79, character/1261.json: 1261007 and 1261030, and the
// 6th hit of Dancing Blades, a Dash Attack from Potential Lv. 1.
describe.each([
  [0, '602.2% := Base 300.8% + Growth 27.4%', 'Physical Basic DMG Bonus 0%'],
  [
    1,
    '965.0% := Base 482.1% + Growth 43.9%',
    'Physical Basic Dash DMG Bonus 0%',
  ],
])('damage tooltip of Jane at Potential Lv. %i', (potential, parts, bonus) => {
  it('shows the Base and Growth of that version of Salchow Jump', () => {
    const { rows } = tooltip('Jane', 'BasicAttackSalchowJump_0', { potential })
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      `DMG Multiplier ${parts} × (Basic Attack Level 12 − 1)`
    )
  })

  it('breaks the 6th hit down like any other, with its damage types', () => {
    const { headline, rows } = tooltip('Jane', 'BasicAttackDancingBlades_5', {
      potential,
    })
    expect(headline).toMatch(/^Base DMG [\d.]+ × CRIT Multiplier /)
    expect(rowNamed(rows, 'DMG Bonus Multiplier')).toBe(
      `DMG Bonus Multiplier 1.000 := 1 + ${bonus} + DMG Bonus 0%`
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toContain('Base ')
  })
})

describe('tooltip of Daze and Anomaly Buildup', () => {
  const rows = (
    key: CharacterKey,
    hit: string,
    name: string,
    team: TagMapNodeEntries = [],
    mindscape = 0
  ) => rowNamed(tooltip(key, hit, { team, mindscape }).rows, name)

  it('shows the enemy’s RES for the hit’s Attribute', () => {
    const daze = (team?: TagMapNodeEntries) =>
      rows(
        'Anby',
        'EXSpecialAttackLightningBolt_0:dazeBuildup',
        'Enemy Daze Resistance Multiplier',
        team
      )
    expect(daze()).toBe(
      'Enemy Daze Resistance Multiplier 1.000 := max(1 − Enemy Daze RES 0%, 0)'
    )
    expect(daze([enemy.common.dazeRes_.electric.add(0.2)])).toBe(
      'Enemy Daze Resistance Multiplier 0.800 := max(1 − Enemy Daze RES 20%, 0)'
    )
    expect(daze([enemy.common.dazeRes_.add(1.5)])).toBe(
      'Enemy Daze Resistance Multiplier 0.000 := max(1 − Enemy Daze RES 150%, 0)'
    )
  })

  it('shows the RES that a hit ignores', () => {
    const buildup = (mindscape: number, team?: TagMapNodeEntries) =>
      rows(
        'Aria',
        'BasicAttackSweetMelody_0:anomBuildup',
        'Enemy Anomaly Buildup RES Multiplier',
        team,
        mindscape
      )
    const res = [enemy.common.anomBuildupRes_.ether.add(1.05)]
    expect(buildup(0)).toBe(
      'Enemy Anomaly Buildup RES Multiplier 1.000 := max(1 − Enemy Anomaly Buildup RES 0% + Anomaly Buildup RES Ignore 0%, 0)'
    )
    expect(buildup(0, res)).toBe(
      'Enemy Anomaly Buildup RES Multiplier 0.000 := max(1 − Enemy Anomaly Buildup RES 105%, 0)'
    )
    expect(buildup(1, res)).toBe(
      'Enemy Anomaly Buildup RES Multiplier 0.050 := max(1 − Enemy Anomaly Buildup RES 105% + Anomaly Buildup RES Ignore 10%, 0)'
    )
  })
})

describe('damage tooltip of a Basic Attack hit', () => {
  it('shows every factor, including those equal to 1, each with its row', () => {
    const { headline, rows } = tooltip('Anby', basicHit, { member: anbyBuild })
    expect(headline).toBe(
      'Base DMG 790.62 × CRIT Multiplier 1.109 × DMG Bonus Multiplier 1.300 × Buff Multiplier 1.000 × RES Multiplier 1.000 × DMG Taken Multiplier 1.000 × Stun DMG Multiplier 1.000 × Direct DMG Multiplier 1.000 × DEF Multiplier 0.462'
    )
    expect(rows).toEqual([
      'Base DMG 790.62 := Final ATK 1253.0 × DMG Multiplier 63.1%',
      'DMG Multiplier 63.1% := Base 31.2% + Growth 2.9% × (Basic Attack Level 12 − 1)',
      'CRIT Multiplier 1.109 := 1 + CRIT Rate 21.8% × CRIT DMG 50%',
      'DMG Bonus Multiplier 1.300 := 1 + Physical Basic DMG Bonus 30%',
      'Buff Multiplier 1.000 := 1 + Buff Bonus 0%',
      'RES Multiplier 1.000 := 1 − Enemy RES 0% + Enemy RES Reduction 0% + RES Ignore 0% + Direct DMG RES Ignore 0%',
      'DMG Taken Multiplier 1.000 := 1 + Enemy DMG Taken Increase 0% − Enemy DMG Taken Reduction 0%',
      'Stun DMG Multiplier 1.000 := Enemy Unstun DMG Multiplier 1.000 + Special Stun DMG Multiplier 0.000',
      'Direct DMG Multiplier 1.000 := 1 + Direct DMG Bonus 0%',
      'DEF Multiplier 0.462 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 − PEN 27, 0))',
    ])
  })

  it('names what changes the RES, DMG Taken and Stun DMG Multipliers', () => {
    const { headline, rows } = tooltip('Anby', basicHit, {
      member: [...anbyBuild, ownBuff.initial.resIgn_.add(0.02)],
      team: [
        conditionalEntries('enemy', 'Anby', null)('isStunned', 1),
        enemy.common.res_.physical.add(0.1),
        enemyDebuff.common.dmgInc_.add(0.1),
        enemyDebuff.common.dmgRed_.add(0.15),
      ],
    })
    expect(headline).toContain(
      ' × RES Multiplier 0.920 × DMG Taken Multiplier 0.950 × Stun DMG Multiplier 1.500 × '
    )
    expect(rowNamed(rows, 'RES Multiplier')).toBe(
      'RES Multiplier 0.920 := 1 − Enemy RES 10% + RES Ignore 2%'
    )
    expect(rowNamed(rows, 'DMG Taken Multiplier')).toBe(
      'DMG Taken Multiplier 0.950 := 1 + Enemy DMG Taken Increase 10% − Enemy DMG Taken Reduction 15%'
    )
    expect(rowNamed(rows, 'Stun DMG Multiplier')).toBe(
      'Stun DMG Multiplier 1.500 := Enemy Stun DMG Multiplier 1.500'
    )
  })

  it('names what raises the Stun DMG Multiplier of direct hits only', () => {
    const { rows } = tooltip('Anby', basicHit, {
      member: [...anbyBuild, ownBuff.combat.direct_stun_.add(0.2)],
      team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)],
    })
    expect(rowNamed(rows, 'Stun DMG Multiplier')).toBe(
      'Stun DMG Multiplier 1.700 := Enemy Stun DMG Multiplier 1.500 + Direct DMG Stun DMG Multiplier 0.200'
    )
  })

  it('names what lowers the enemy DEF in the DEF Multiplier row', () => {
    const { rows } = tooltip('Anby', basicHit, {
      member: [
        ...anbyBuild,
        ownBuff.initial.pen_.add(0.24),
        ownBuff.combat.defIgn_.add(0.2),
      ],
      team: [enemyDebuff.common.defRed_.add(0.25)],
    })
    expect(rowNamed(rows, 'DEF Multiplier')).toBe(
      'DEF Multiplier 0.681 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 × (1 − Enemy DEF Reduction 25% − DEF Ignore 20%) × (1 − PEN Ratio 24%) − PEN 27, 0))'
    )
  })

  it('names the direct-only ignores in the RES and DEF Multiplier rows', () => {
    const { rows } = tooltip('Anby', basicHit, {
      member: [...anbyBuild, ...directIgnores],
    })
    expect(rowNamed(rows, 'RES Multiplier')).toBe(
      'RES Multiplier 1.170 := 1 + RES Ignore 2% + Direct DMG RES Ignore 15%'
    )
    expect(rowNamed(rows, 'DEF Multiplier')).toBe(
      'DEF Multiplier 0.554 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 × (1 − (DEF Ignore 10% + Direct DMG DEF Ignore 20%)) − PEN 27, 0))'
    )
  })

  it('has a row for the DMG Multiplier inside Base DMG', () => {
    const { rows } = tooltip('Anby', basicHit, { member: anbyBuild })
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 63.1% := Base 31.2% + Growth 2.9% × (Basic Attack Level 12 − 1)'
    )
  })
})

describe('damage tooltip of a Basic Attack hit at skill level 1', () => {
  it('still names the DMG Multiplier, which is only its Base', () => {
    const { rows } = tooltip('Anby', basicHit, {
      member: anbyBuild,
      skillLevel: 1,
    })
    expect(rowNamed(rows, 'Base DMG')).toMatch(
      / := Final ATK [\d.]+ × DMG Multiplier 31\.2%$/
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 31.2% := Base 31.2%'
    )
  })
})

describe('damage tooltip of an Anomaly hit', () => {
  it('shows every Anomaly factor in the headline, the AP and Anomaly Level Multipliers named', () => {
    const { headline, rows } = tooltip('Anby', 'anomalyDmgInst', {
      member: anbyBuild,
    })
    expect(headline).toBe(
      'Base DMG 1566.2 × Anomaly Base DMG Multiplier 1.000 × Anomaly CRIT Multiplier 1.000 × DMG Bonus Multiplier 1.000 × Buff Multiplier 1.000 × RES Multiplier 1.000 × DMG Taken Multiplier 1.000 × Stun DMG Multiplier 1.000 × DEF Multiplier 0.462 × AP Multiplier 0.930 × Anomaly Level Multiplier 2.000'
    )
    expect(rowNamed(rows, 'AP Multiplier')).toBe(
      'AP Multiplier 0.930 := Anomaly Proficiency 93 / 100'
    )
    expect(rowNamed(rows, 'Anomaly Level Multiplier')).toBe(
      'Anomaly Level Multiplier 2.000 := 1 + (Character Level 60 − 1) / 59'
    )
    // The hit's own DMG Bonus and the generic one are told apart
    expect(rowNamed(rows, 'DMG Bonus Multiplier')).toBe(
      'DMG Bonus Multiplier 1.000 := 1 + Electric Anomaly DMG Bonus 0% + DMG Bonus 0%'
    )
    // Stats get no rows of their own
    expect(
      rows.filter((row) => /^(Anomaly Proficiency|Character Level)/.test(row))
    ).toEqual([])
  })
})

describe('direct-only ignores in other damage tooltips', () => {
  it('leaves them out of an Anomaly hit', () => {
    const { headline, rows } = tooltip('Anby', 'anomalyDmgInst', {
      member: [...anbyBuild, ...directIgnores],
    })
    expect(rowNamed(rows, 'RES Multiplier')).toBe(
      'RES Multiplier 1.020 := 1 + RES Ignore 2%'
    )
    expect(rowNamed(rows, 'DEF Multiplier')).toBe(
      'DEF Multiplier 0.489 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 × (1 − DEF Ignore 10%) − PEN 27, 0))'
    )
    expect([headline, ...rows].join()).not.toContain('Direct DMG')
  })

  it('names the RES one on a Sheer hit, which has no DEF Multiplier', () => {
    const { headline, rows } = tooltip('Yixuan', 'sheerDmgInst', {
      member: directIgnores,
    })
    expect(rowNamed(rows, 'RES Multiplier')).toContain(
      'Direct DMG RES Ignore 15%'
    )
    expect([headline, ...rows].join()).not.toContain('DEF')
  })

  it('names both on a Sharp hit', () => {
    const { rows } = tooltip('Sunbringer', 'sharpDmgInst', {
      member: directIgnores,
    })
    expect(rowNamed(rows, 'RES Multiplier')).toContain(
      'Direct DMG RES Ignore 15%'
    )
    expect(rowNamed(rows, 'Sharp DMG DEF Multiplier')).toContain(
      '(DEF Ignore 10% + Direct DMG DEF Ignore 20%)'
    )
  })
})

describe('damage tooltip of Sheer and Sharp hits', () => {
  it('names the factors of Sheer DMG', () => {
    const { headline, rows } = tooltip(
      'Yixuan',
      'BasicAttackCirrusStrike_0:sheerDmg'
    )
    expect(headline).toMatch(/ × Sheer DMG Multiplier 1\.000$/)
    expect(headline).not.toContain('DEF Multiplier')
    expect(rowNamed(rows, 'Base DMG')).toBe(
      'Base DMG 1011.2 := Sheer Force 1099.2 × DMG Multiplier 92%'
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 92% := Base 45.8% + Growth 4.2% × (Basic Attack Level 12 − 1)'
    )
    expect(rowNamed(rows, 'Sheer DMG Multiplier')).toBe(
      'Sheer DMG Multiplier 1.000 := 1 + Sheer DMG 0%'
    )
  })

  // ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
  it('shows the Sheer Force that Brilliant Starlight adds to the Ultimate', () => {
    const { rows } = tooltip(
      'StarlightBilly',
      'UltimateStarlightKnightFlyingKick_0:sheerDmg',
      { mindscape: 6, conds: { brilliantStarlight: 2 } }
    )
    expect(rowNamed(rows, 'Base DMG')).toMatch(
      / := Sheer Force [\d.]+ × \(DMG Multiplier [\d.]+% \+ Additional DMG Multiplier 200%\)$/
    )
    expect(rowNamed(rows, 'Sheer DMG Multiplier')).toBe(
      'Sheer DMG Multiplier 1.180 := 1 + Sheer DMG 18%'
    )
  })

  it.each([
    ['Claret', 'Electric'],
    ['Sunbringer', 'Fire'],
  ] as const)(
    'lists one %s generic target with a Sharp breakdown',
    (key, attribute) => {
      const listing = calc(key, {}).listFormulas(own.listing.formulas)
      const { otherRows } = groupJoinedRows(joinCatalogRows(key, listing))
      const direct = otherRows.filter(({ entry }) =>
        isGenericDmgInstName(entry.name)
      )
      expect(direct.map((row) => refFromJoinedRow(row))).toEqual([
        { sheet: key, name: 'sharpDmgInst', dim: 'sharpDmg' },
      ])
      const { rows } = tooltip(key, 'sharpDmgInst')
      expect(rowNamed(rows, 'Base DMG')).toContain(
        'DMG Multiplier 150% × Final DEF'
      )
      expect(rowNamed(rows, 'DMG Bonus Multiplier')).toContain(
        `${attribute} DMG Bonus`
      )
      expect(rowNamed(rows, 'Laceration Multiplier')).toContain(
        'Laceration DMG 150%'
      )
    }
  )

  it('names the factors of Sharp DMG', () => {
    const { headline, rows } = tooltip(
      'Sunbringer',
      'BasicAttackThornbreak_0:sharpDmg'
    )
    expect(headline).toMatch(
      /^Base DMG 735\.34 × Laceration Multiplier 1\.769 × /
    )
    expect(headline).toMatch(
      / × Sharp DMG DEF Multiplier 0\.454 × Sharp DMG Multiplier 1\.000$/
    )
    expect(rowNamed(rows, 'Base DMG')).toBe(
      'Base DMG 735.34 := Final DEF 441.11 × DMG Multiplier 166.7%'
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 166.7% := Base 83.1% + Growth 7.6% × (Basic Attack Level 12 − 1)'
    )
    expect(rowNamed(rows, 'Laceration Multiplier')).toMatch(
      /^Laceration Multiplier 1\.769 := 1 \+ CRIT Rate [\d.]+% × Laceration DMG 150%$/
    )
    expect(rowNamed(rows, 'Sharp DMG DEF Multiplier')).toBe(
      'Sharp DMG DEF Multiplier 0.454 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953, 0))'
    )
  })

  it('names the DEF Ignore of Sharp DMG in its DEF Multiplier row', () => {
    const { rows } = tooltip('Sunbringer', 'BasicAttackThornbreak_0:sharpDmg', {
      member: [
        ownBuff.combat.sharp_defIgn_.add(0.3),
        ownBuff.combat.defIgn_.add(0.2),
        ownBuff.initial.pen_.add(0.1),
      ],
      team: [enemyDebuff.common.defRed_.add(0.25)],
    })
    expect(rowNamed(rows, 'Sharp DMG DEF Multiplier')).toBe(
      'Sharp DMG DEF Multiplier 0.787 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 × (1 − Enemy DEF Reduction 25% − (DEF Ignore 20% + Sharp DMG DEF Ignore 30%)) × (1 − PEN Ratio 10%), 0))'
    )
  })
})

describe('damage tooltip of a hit with several parts', () => {
  it('sums the Base and Growth of the parts in its DMG Multiplier', () => {
    const { rows } = tooltip('Miyabi', 'ChainAttackSpringsCall_0:standardDmg')
    expect(rows.slice(0, 2)).toEqual([
      'Base DMG 11082 := Final ATK 880.70 × DMG Multiplier 1258.3%',
      'DMG Multiplier 1258.3% := Base 628% + Growth 57.3% × (Chain Attack Level 12 − 1)',
    ])
    // Base and Growth are no factors: they get no rows of their own
    expect(rows.filter((row) => /^(Base|Growth) [\d.]+% :=/.test(row))).toEqual(
      []
    )
  })
})

// 25% of Vivian's hit is Physical DMG and the rest is Ether DMG, see #512
describe('damage tooltip of a hit that deals two attributes', () => {
  const frostwingGuard = () =>
    tooltip('Vivian', 'QuickAssistFrostwingGuard_0:standardDmg', {
      member: [ownBuff.combat.dmg_.physical.add(0.3)],
      team: [enemy.common.res_.ether.add(0.2)],
    })

  it('adds up the DMG of each attribute at its share', () => {
    expect(frostwingGuard().headline).toMatch(
      /^0\.250 × Physical DMG [\d.]+ \+ 0\.750 × Ether DMG [\d.]+$/
    )
  })

  it("lists each attribute's factors below its DMG", () => {
    const { rows } = frostwingGuard()
    const etherRow = rows.findIndex((row) => row.startsWith('Ether DMG '))
    const byAttribute = [rows.slice(0, etherRow), rows.slice(etherRow)]
    expect(byAttribute.map(([first]) => first)).toEqual([
      expect.stringMatching(/^Physical DMG [\d.]+ := Base DMG /),
      expect.stringMatching(/^Ether DMG [\d.]+ := Base DMG /),
    ])
    for (const factors of byAttribute)
      expect(rowNamed(factors, 'DMG Multiplier')).toBe(
        'DMG Multiplier 195.2% := Base 97.3% + Growth 8.9% × (Assist Level 12 − 1)'
      )
    expect(
      byAttribute.map((factors) => [
        rowNamed(factors, 'DMG Bonus Multiplier'),
        rowNamed(factors, 'RES Multiplier'),
      ])
    ).toEqual([
      [
        'DMG Bonus Multiplier 1.300 := 1 + Physical Quick Assist DMG Bonus 30%',
        expect.stringMatching(/^RES Multiplier 1\.000 /),
      ],
      [
        expect.stringMatching(
          /^DMG Bonus Multiplier 1\.000 := 1 \+ Ether Quick Assist DMG Bonus 0%/
        ),
        'RES Multiplier 0.800 := 1 − Enemy RES 20%',
      ],
    ])
  })
})

// Totalize only covers the second part of Hugo's hit row, see #638
describe('damage tooltip of a hit row that adds up its parts', () => {
  const punishment = () => {
    i18n.addResourceBundle('en', 'char_Hugo', charHugo)
    return tooltip(
      'Hugo',
      'EXSpecialAttackSoulHunterPunishment_0:standardDmg',
      {
        mindscape: 6,
        conds: { dark_abyss_reverb: 1 },
      }
    )
  }

  it('adds up the DMG of each part by name', () => {
    expect(punishment().headline).toMatch(
      /^First Hit DMG [\d.]+ \+ Finishing Move DMG [\d.]+$/
    )
  })

  it("lists each part's factors below its DMG", () => {
    const { rows } = punishment()
    const second = rows.findIndex((row) => row.startsWith('Finishing Move DMG'))
    const byPart = [rows.slice(0, second), rows.slice(second)]
    const factors = byPart.map((part) =>
      [
        'DMG Multiplier',
        'CRIT Multiplier',
        'DMG Bonus Multiplier',
        'DEF Multiplier',
      ].map((name) => rowNamed(part, name))
    )
    expect(byPart.map(([first]) => first)).toEqual([
      expect.stringMatching(/^First Hit DMG [\d.]+ := Base DMG /),
      expect.stringMatching(/^Finishing Move DMG [\d.]+ := Base DMG /),
    ])
    expect(factors).toEqual([
      [
        'DMG Multiplier 44.2% := Base 18.7% + Growth 1.7% × (Special Attack Level 16 − 1)',
        'CRIT Multiplier 1.236 := 1 + CRIT Rate 31.4% × CRIT DMG 75%',
        'DMG Bonus Multiplier 1.000 := 1 + Ice EX Special DMG Bonus 0% + DMG Bonus 0%',
        'DEF Multiplier 0.454 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953, 0))',
      ],
      [
        'DMG Multiplier 839% := Base 354.5% + Growth 32.3% × (Special Attack Level 16 − 1)',
        'CRIT Multiplier 1.456 := 1 + CRIT Rate 43.4% × CRIT DMG 105%',
        'DMG Bonus Multiplier 1.600 := 1 + Ice EX Special DMG Bonus 60%',
        'DEF Multiplier 0.495 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 × (1 − DEF Ignore 15%), 0))',
      ],
    ])
  })
})

describe('Derived DMG tooltip', () => {
  it('shows the hits it is derived from, without their factors', () => {
    // Emberburst deals 40% of the DMG of each Maim
    const { headline, rows } = tooltip('Sunbringer', 'core_emberburst', {
      conds: { maimInstances: 3 },
    })
    expect(headline).toBe('0.400 × maimInstances 3 × sharpDmg 574.35')
    expect(rows).toHaveLength(2)
    expect(rows[1]).toMatch(
      /^sharpDmg 574\.35 := Base DMG 714\.16 × Laceration Multiplier 1\.769 × /
    )
  })
})

describe('damage values', () => {
  // Baseline from #93, updated for floored Steam Oven Base ATK (#289).
  it.each([
    ['Anby', basicHit, { member: anbyBuild }, 526.1777505758121],
    [
      'Anby',
      basicHit,
      {
        member: [...anbyBuild, ownBuff.initial.resIgn_.add(0.02)],
        team: [
          conditionalEntries('enemy', 'Anby', null)('isStunned', 1),
          enemy.common.res_.physical.add(0.1),
          enemyDebuff.common.dmgInc_.add(0.1),
          enemyDebuff.common.dmgRed_.add(0.15),
        ],
      },
      689.8190310048896,
    ],
    ['Anby', 'anomalyDmgInst', { member: anbyBuild }, 1344.7798080523257],
    ['Yixuan', 'BasicAttackCirrusStrike_0:sheerDmg', {}, 1109.314875926],
    ['Sunbringer', 'BasicAttackThornbreak_0:sharpDmg', {}, 591.3779099677644],
    [
      'Sunbringer',
      'core_emberburst',
      { conds: { maimInstances: 3 } },
      689.2195581795879,
    ],
  ] as [CharacterKey, string, Setup, number][])(
    'are unchanged for %s %s',
    (key, name, setup, value) => {
      expect(tooltip(key, name, setup).value).toBeCloseTo(value, 9)
    }
  )
})

describe('names in formulas', () => {
  it('labels a constant named with a tag', () => {
    const named = tag(constant(794), { qt: 'dmg', q: 'def_mult_' })
    const fText = formulaText(calc('Anby', {}).compute(named) as never)
    expect(text(fText.name)).toBe('DEF Multiplier 794.000')
  })

  it('keeps the named zero terms of a sum that is 1 up to rounding', () => {
    const almostOne = sum(constant(1 + 1e-7), own.final.resIgn_)
    const fText = formulaText(calc('Anby', {}).compute(almostOne) as never)
    expect(text(fText.formula)).toBe('1.000 + RES Ignore 0%')
  })
})

// Expected damage was captured before the multiplier labels were added (#104).
describe('Base DMG for hand-built hits', () => {
  function expectInlineDmgMultiplier(
    { rows, value }: ReturnType<typeof tooltip>,
    formula: string,
    expectedDamage: number
  ) {
    expect(rowNamed(rows, 'Base DMG')).toContain(` := ${formula}`)
    expect(rows.some((row) => row.startsWith('DMG Multiplier '))).toBe(false)
    expect(value).toBeCloseTo(expectedDamage, 9)
  }

  it.each([
    [
      'Yixuan',
      'm1_dmg',
      { mindscape: 1 },
      'Sheer Force 1099.2 × DMG Multiplier 50%',
      630.3674857750001,
    ],
    [
      'Miyabi',
      'core_frostburnBreak_dmg',
      {},
      'Final ATK 880.70 × DMG Multiplier 1500%',
      6154.15387967945,
    ],
    [
      'Alice',
      'm6_dmg',
      { mindscape: 6 },
      'Anomaly Proficiency 118 × DMG Multiplier 3300%',
      2920.1656554092733,
    ],
    [
      'Anby',
      'standardDmgInst',
      {},
      'DMG Multiplier 150% × Final ATK 658.96',
      460.46836386662847,
    ],
    [
      'Yixuan',
      'sheerDmgInst',
      {},
      'DMG Multiplier 150% × Sheer Force 1099.2',
      1808.665558575,
    ],
  ] as const)(
    'names the inline multiplier for %s %s',
    (key, name, setup, formula, expected) => {
      expectInlineDmgMultiplier(tooltip(key, name, setup), formula, expected)
    }
  )

  it.each([
    [1, '600%', 4146.271754115626],
    [5, '960%', 6634.034806585003],
  ] as const)(
    'uses the equipped Big Cylinder phase %i',
    (phase, multiplier, expected) => {
      const hit = tooltip('Ben', 'damage', {
        sheet: 'BigCylinder',
        member: wengineTagMapNodeEntries({
          key: 'BigCylinder',
          level: 60,
          modification: 5,
          phase,
        }),
      })
      expectInlineDmgMultiplier(
        hit,
        `Final DEF 1013.6 × DMG Multiplier ${multiplier}`,
        expected
      )
    }
  )

  it.each([
    [
      'anomalyDmgInst',
      'Anomaly Effect Strength',
      ownBuff.combat.anomEffect_.add(0.25),
      '125% × Final ATK 1253.0 × (1 + Anomaly Effect Strength 25%)',
      1680.9747600654068,
    ],
    [
      'anomalyDmgInst',
      'share of the Anomaly',
      ownBuff.combat.anom_mv_mult_.electric.add(0.75),
      '125% × Final ATK 1253.0 × Anomaly Damage Multiplier 0.750',
      1008.5848560392443,
    ],
    // Grace's Abloom deals 280% of Shock (3.4 char_Grace_gen.json), so
    // 2.8 times the first row
    [
      'grenadeAbloomDmg',
      'Anomaly Effect Strength',
      ownBuff.combat.anomEffect_.add(0.25),
      '350% × Final ATK 1253.0 × (1 + Anomaly Effect Strength 25%)',
      4706.729328183139,
    ],
  ] as const)(
    'keeps %s’s multiplier separate from its %s',
    (name, _, modifier, formula, expected) => {
      const { rows, value } = tooltip('Anby', name, {
        member: [...anbyBuild, modifier],
        ...(name === 'grenadeAbloomDmg' && {
          sheet: 'Grace',
          squad: ['Grace'],
          squadPotential: { Grace: 1 },
          team: [conditionalEntries('Grace', 'Grace', null)('abloom', 1)],
        }),
      })
      expect(rowNamed(rows, 'Base DMG')).toContain(
        ` := DMG Multiplier ${formula}`
      )
      expect(value).toBeCloseTo(expected, 9)
    }
  )

  // Mindscape 6 adds 3% of ATK per Charge to the Base DMG of the detonations
  it('shows Corin’s Charge as an Additional DMG Multiplier of a detonation', () => {
    const setup = { mindscape: 6, conds: { charge: 3 } }
    const { rows } = tooltip('Corin', 'EXSpecialAttackSkirtAlert_2', setup)
    expect(rowNamed(rows, 'Base DMG')).toMatch(
      /^Base DMG [\d.]+ := Final ATK 807\.14 × \(DMG Multiplier 816\.1% \+ Additional DMG Multiplier 9%\)$/
    )
    const bonus = calc('Corin', setup).compute(
      read(CorinBuffs.m6_detonation_addlMult_.tag, undefined)
    )
    expect(text(formulaText(bonus as never).formula)).toBe(
      'DMG Multiplier 3% × Charge Count 3'
    )
  })

  it.each([
    [0, '350% := Base 350%', 1576.7982599986262],
    [1, '450% := Base 350% + Mindscape 1 Bonus 100%', 2027.3120485696625],
  ] as const)(
    'breaks down Burnice’s Afterburn at M%i',
    (mindscape, formula, expected) => {
      const { rows, value } = tooltip('Burnice', 'core_afterburn_dmg', {
        mindscape,
      })
      expect(rowNamed(rows, 'DMG Multiplier')).toBe(`DMG Multiplier ${formula}`)
      expect(value).toBeCloseTo(expected, 9)
    }
  )

  it.each([
    [0, 137, '250%', 929.3320307169433],
    [50, 187, '335%', 1245.304921160704],
    [200, 337, '750%', 2787.99609215083],
  ] as const)(
    'shows Lighter’s M6 threshold and cap with %i extra Impact',
    (extra, impact, multiplier, expected) => {
      const { rows, value } = tooltip('Lighter', 'm6_blazing_impact_dmg', {
        mindscape: 6,
        member: [ownBuff.combat.impact.add(extra)],
      })
      expect(rowNamed(rows, 'DMG Multiplier')).toBe(
        `DMG Multiplier ${multiplier} := Base 250% + min(Cap 500%, max(0, (Impact ${impact} − Impact Threshold 170) × DMG per Impact 5%))`
      )
      expect(value).toBeCloseTo(expected, 9)
    }
  )
})

// Windswept raises direct Wind DMG (HakushinData noun.json 3000011), so the
// Direct DMG Multiplier of a direct hit shows it only when the hit deals Wind DMG.
describe('Direct DMG Multiplier under Windswept', () => {
  const windswept = conditionalEntries(
    'anomaly',
    'Velina',
    null
  )('windswept', 1)

  it.each([
    ['Velina', 'Anby', '1.100', '10%'], // Wind
    ['Anby', 'Velina', '1.000', '0%'], // Electric
  ] as const)(
    'shows %s’s direct hit, next to %s, at %s',
    (key, teammate, multiplier, bonus) => {
      const { rows } = tooltip(key, 'standardDmgInst', {
        squad: [teammate],
        team: [windswept],
      })
      expect(rowNamed(rows, 'Direct DMG Multiplier')).toBe(
        `Direct DMG Multiplier ${multiplier} := 1 + Direct DMG Bonus ${bonus}`
      )
    }
  )
})

describe('Disorder and Vortex', () => {
  it('shows Wind Disorder’s 100% without a time term', () => {
    const { rows, value } = tooltip('Velina', 'disorderDmgInst_wind')
    expect(rowNamed(rows, 'Base DMG')).toBe(
      'Base DMG 872.57 := DMG Multiplier 100% × Final ATK 872.57'
    )
    expect(rows.some((row) => row.includes('Remaining Time'))).toBe(false)
    expect(value).toBeCloseTo(1308.7111590154555, 9)
  })

  it.each([
    [
      'Anby',
      'disorderDmgInst_electric',
      0,
      '1700% := Base 450% + Remaining Time 10s × DMG per Second 125%',
      9469.924985666858,
    ],
    [
      'Anby',
      'disorderDmgInst_electric',
      10,
      '450% := Base 450% + Remaining Time 0s × DMG per Second 125%',
      2506.7448491471096,
    ],
    [
      'Anby',
      'disorderDmgInst_electric',
      12,
      '450% := Base 450% + Remaining Time 0s × DMG per Second 125%',
      2506.7448491471096,
    ],
    [
      'Anby',
      'vortexDmgInst_electric',
      3,
      '1525% := Base 650% + DMG per Second 125% × Remaining Time 7s',
      8495.079766554094,
    ],
    [
      'Anby',
      'vortexDmgInst_electric',
      10,
      '650% := Base 650% + DMG per Second 125% × Remaining Time 0s',
      3620.8536709902696,
    ],
    [
      'Anby',
      'vortexDmgInst_electric',
      11,
      '650% := Base 650% + DMG per Second 125% × Remaining Time 0s',
      3620.8536709902696,
    ],
    [
      'Miyabi',
      'vortexDmgInst_frost',
      12,
      '600% := Base 0% + DMG per Second 75% × Remaining Time 8s',
      11431.716084789925,
    ],
    [
      'Miyabi',
      'vortexDmgInst_frost',
      20,
      '0% := Base 0% + DMG per Second 75% × Remaining Time 0s',
      0,
    ],
    [
      'Alice',
      'disorderDmgInst_physical',
      3,
      '628.5% := Base 450% + Additional Disorder Multiplier 126% + Remaining Time 7s × DMG per Second 7.5%',
      5937.0473389094905,
    ],
    [
      'Miyabi',
      'disorderDmgInst_frost',
      12,
      '1200% := Base 600% + Remaining Time 8s × DMG per Second 75%',
      22863.43216957985,
    ],
    [
      'Burnice',
      'disorderDmgInst_fire',
      9,
      '550% := Base 450% + Remaining Time 1s × DMG per Second 100%',
      5180.123701339439,
    ],
  ] as const)(
    'shows the multiplier for %s %s after %is',
    (key, name, time, formula, expected) => {
      const { rows, value } = tooltip(key, name, {
        team: [
          conditionalEntries('anomaly', key, null)('anomTimePassed', time),
        ],
      })
      expect(rowNamed(rows, 'DMG Multiplier')).toBe(`DMG Multiplier ${formula}`)
      expect(value).toBeCloseTo(expected, 9)
    }
  )

  it('keeps Kafka’s share outside the original Disorder multiplier', () => {
    const { rows, value } = tooltip('Kafka', 'core_lightningSurge_dmg', {
      team: [conditionalEntries('anomaly', 'Kafka', null)('anomTimePassed', 4)],
    })
    expect(rowNamed(rows, 'Base DMG')).toBe(
      'Base DMG 314.13 := 0.030 × DMG Multiplier 1200% × Final ATK 872.57'
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 1200% := Base 450% + Remaining Time 6s × DMG per Second 125%'
    )
    expect(value).toBeCloseTo(4751.935460530372, 9)
  })

  it.each([
    ['fire', 1, '1050% := Base 450% + Remaining Time 6s × DMG per Second 100%'],
    [
      'frost',
      6,
      '1800% := Base 600% + Remaining Time 16s × DMG per Second 75%',
    ],
    ['wind', 7, '100%'],
    ['genesis flare', 8, '450%'],
  ] as const)(
    'shows the %s Disorder multiplier for Kafka’s hits',
    (_, enemyAnomaly, multiplier) => {
      const attribute = { 1: 'Fire', 6: 'Ice', 7: 'Wind', 8: 'Fire' }[
        enemyAnomaly
      ]
      for (const name of [
        'core_lightningSurge_dmg',
        'ult_polarityDisorder_dmg',
      ]) {
        const { rows } = tooltip('Kafka', name, {
          team: [
            conditionalEntries('anomaly', 'Kafka', null)('anomTimePassed', 4),
            conditionalEntries(
              'anomaly',
              'Kafka',
              null
            )('enemyAnomaly', enemyAnomaly),
          ],
        })
        expect(rowNamed(rows, 'Base DMG')).toContain(
          `DMG Multiplier ${multiplier.split(' ')[0]} × Final ATK 872.57`
        )
        if (multiplier.includes(':='))
          expect(rowNamed(rows, 'DMG Multiplier')).toBe(
            `DMG Multiplier ${multiplier}`
          )
        expect(rowNamed(rows, 'DMG Bonus Multiplier')).toContain(
          `${attribute} Disorder DMG Bonus`
        )
        expect(rows.join()).not.toContain('Electric')
      }
    }
  )

  it('shows Nangong Yu’s share of the Disorder of whoever built the Anomaly', () => {
    const baseDmg = (setup: Setup = {}) => {
      const { rows } = tooltip('NangongYu', 'polarityDisorder_dmg', {
        squad: ['Aria'],
        team: [
          conditionalEntries('anomaly', 'NangongYu', null)('enemyAnomaly', 3),
        ],
        ...setup,
      })
      return rowNamed(rows, 'Base DMG')
    }
    const atk = [ownBuff.combat.atk.add(5000)]
    // Aria's Additional Ability makes Corruption last 3s longer
    expect(baseDmg()).toMatch(/DMG Multiplier 2075% × Final ATK \d{3}\.\d+$/)
    expect(baseDmg({ squadMember: { Aria: atk } })).toMatch(
      /DMG Multiplier 2075% × Final ATK 5\d{3}\.\d+$/
    )
    expect(baseDmg({ member: atk })).toBe(baseDmg())

    // As on Phoenix's own Burn, which their Mindscape 2 lengthens
    const burn = (key: CharacterKey, name: string) =>
      rowNamed(
        tooltip(key, name, {
          squad: key === 'Phoenix' ? ['NangongYu'] : ['Phoenix'],
          mindscape: 2,
          squadMindscape: { Phoenix: 2 },
          team: [conditionalEntries('anomaly', key, null)('enemyAnomaly', 1)],
        }).rows,
        'DMG Multiplier'
      )
    expect(burn('NangongYu', 'polarityDisorder_dmg')).toBe(
      burn('Phoenix', 'disorderDmgInst_fire')
    )
  })
})
