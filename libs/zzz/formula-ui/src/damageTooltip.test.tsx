import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import { constant, read, sum, tag } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  enemyDebuff,
  formulaCatalog,
  loadFormulaSheets,
  own,
  ownBuff,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeAll, describe, expect, it } from 'vitest'
import { formulaText } from './formulaText'

beforeAll(async () => {
  await loadFormulaSheets(
    ['Anby', 'Yixuan', 'Miyabi', 'Sunbringer'],
    ['SteamOven']
  )
})

type Setup = {
  /** Extra entries for the character, e.g. buffs or a W-Engine */
  member?: TagMapNodeEntries
  /** Extra entries for the team or the enemy */
  team?: TagMapNodeEntries
  /** The character's own conditionals */
  conds?: Record<string, number>
  /** The level of every skill but the Core Skill, 12 by default */
  skillLevel?: number
}

// A Lv60 character, skills 12, against a Lv60 enemy with 953 DEF that is not
// Stunned, does not resist, and takes no more or less DMG than usual
function calc(
  key: CharacterKey,
  { member = [], team = [], conds = {}, skillLevel = 12 }: Setup
) {
  const data: TagMapNodeEntries = [
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        key,
        level: 60,
        promotion: 5,
        mindscape: 0,
        potential: 0,
        basic: skillLevel,
        dodge: skillLevel,
        special: skillLevel,
        assist: skillLevel,
        chain: skillLevel,
        core: 6,
      }),
      ...member
    ),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
    ...team,
  ]
  return zzzCalculatorWithEntries(data).withTag({ src: key, dst: key })
}

/** Rendered text, with the spacing left by (empty in jsdom) stat icons collapsed. */
function text(node: ReactNode) {
  const content = render(<>{node}</>).container.textContent ?? ''
  return content.replace(/\s+/g, ' ').replace(/\( /g, '(').trim()
}

/** The tooltip of a hit, as the tooltip shows it: a headline, then one row per factor. */
function tooltip(key: CharacterKey, name: string, setup: Setup = {}) {
  const [hit, dim] = name.split(':')
  const dims = formulaCatalog[key]?.[hit]?.dims
  const tag = dims?.[dim ?? Object.keys(dims)[0]]
  if (!tag) throw new Error(`no hit ${key} ${name}`)
  const result = calc(key, setup).compute(read(tag, undefined))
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

describe('damage tooltip of a Basic Attack hit', () => {
  it('shows every factor, including those equal to 1, each with its row', () => {
    const { headline, rows } = tooltip('Anby', basicHit, { member: anbyBuild })
    expect(headline).toBe(
      'Base DMG 791.12 × CRIT Multiplier 1.109 × DMG Bonus Multiplier 1.300 × Buff Multiplier 1.000 × RES Multiplier 1.000 × DMG Taken Multiplier 1.000 × Stun DMG Multiplier 1.000 × Direct DMG Multiplier 1.000 × DEF Multiplier 0.462'
    )
    expect(rows).toEqual([
      'Base DMG 791.12 := Final ATK 1253.8 × DMG Multiplier 63.1%',
      'DMG Multiplier 63.1% := Base 31.2% + Growth 2.9% × (Basic Attack Level 12 − 1)',
      'CRIT Multiplier 1.109 := 1 + CRIT Rate 21.8% × CRIT DMG 50%',
      'DMG Bonus Multiplier 1.300 := 1 + Physical Basic DMG Bonus 30%',
      'Buff Multiplier 1.000 := 1 + Buff Bonus 0%',
      'RES Multiplier 1.000 := 1 − Enemy RES 0% + Enemy RES Reduction 0% + RES Ignore 0%',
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
      'Base DMG 1567.2 × Anomaly Base DMG Multiplier 1.000 × Anomaly CRIT Multiplier 1.000 × DMG Bonus Multiplier 1.000 × Buff Multiplier 1.000 × RES Multiplier 1.000 × DMG Taken Multiplier 1.000 × Stun DMG Multiplier 1.000 × Direct DMG Multiplier 1.000 × DEF Multiplier 0.462 × AP Multiplier 0.930 × Anomaly Level Multiplier 2.000'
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

describe('damage tooltip of a merged hit', () => {
  it('names its DMG Multiplier the same way, Base and Growth summed in its row', () => {
    const { rows } = tooltip('Miyabi', 'ChainAttackSpringsCall_0:standardDmg')
    expect(rows.slice(0, 2)).toEqual([
      'Base DMG 11082 := Final ATK 880.70 × DMG Multiplier 1258.3%',
      'DMG Multiplier 1258.3% := Base 628.0% + Growth 57.3% × (Chain Attack Level 12 − 1)',
    ])
    // Base and Growth are no factors: they get no rows of their own
    expect(rows.filter((row) => /^(Base|Growth) [\d.]+% :=/.test(row))).toEqual(
      []
    )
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
  // The values before the damage tooltip showed every multiplier (#93)
  it.each([
    ['Anby', basicHit, { member: anbyBuild }, 526.5137095915329],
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
      690.2594732744997,
    ],
    ['Anby', 'anomalyDmgInst', { member: anbyBuild }, 1345.6384359593023],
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
