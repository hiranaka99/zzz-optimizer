import { Calculator } from '@genshin-optimizer/game-opt/engine'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  conditionalEntries,
  discTagMapNodeEntries,
  loadFormulaSheets,
  own,
  ownBuff,
  wengineTagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { addSourceNames, openPanel } from './formulaTestUtils'
import { loadTeamSheets } from './teamSheets'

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
      'Dialyn',
    ],
    ['SteamOven', 'IridescentStarsong', 'HailstormShrine']
  )
})
afterEach(() => {
  vi.restoreAllMocks()
})

const basicHit = 'BasicAttackTurboVolt_0:standardDmg'

// Steam Oven, 4 Fanged Metal (10% Physical DMG for 2) and disc stats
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

const starsong = wengineTagMapNodeEntries({
  key: 'IridescentStarsong',
  level: 60,
  modification: 5,
  phase: 5,
})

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

  it.each([
    ['Anby', basicHit],
    ['Anby', 'UltimateOverdriveEngine_0:standardDmg'],
    ['Anby', 'anomalyDmgInst'],
    ['Miyabi', 'ChainAttackSpringsCall_0:standardDmg'],
    ['Yixuan', 'BasicAttackCirrusStrike_0:sheerDmg'],
    ['Sunbringer', 'BasicAttackThornbreak_0:sharpDmg'],
  ] as const)(
    'lists named sources that add up to every stat of %s %s',
    (key, hit) => {
      const { statRows, sources } = openPanel(key, hit, {
        member: anbyGear,
        mindscape: 6,
        squad: ['Lucy', 'Caesar'],
        squadMindscape: { Lucy: 4 },
        squadMember: { Caesar: starsong },
        team: [
          conditionalEntries('Lucy', 'Lucy', null)('cheerOn', 1),
          conditionalEntries(
            'IridescentStarsong',
            'Caesar',
            null
          )('aftershock', 2),
          conditionalEntries('enemy', key, null)('isStunned', 1),
        ],
      })
      const rows = statRows(/\d/)
      expect(rows.length).toBeGreaterThan(5)
      const number = (line: string) =>
        Number(line.match(/(-?[\d.,]+)%?$/)![1].replace(',', ''))
      rows.forEach((row, i) => {
        const lines = sources(/\d/, i)
        expect(lines.join()).not.toMatch(/agg|dyn|_|undefined/)
        if (lines[0] === 'No sources') lines[0] += ' 0'
        const sum = lines.map(number).reduce((a, b) => a + b, 0)
        expect(
          Math.abs(sum - number(row.textContent!)),
          `row ${i}`
        ).toBeLessThan(0.05 * (lines.length + 1))
      })
    }
  )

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
    // Lucy's M4 gives the squad 10% CRIT DMG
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
    // Only two of Yixuan's Basic Attacks get this bonus
    const { sources } = openPanel('Yixuan', 'BasicAttackAuricArray_0:sheerDmg')
    expect(sources(/^DMG Bonus/)).toEqual([
      'Yixuan · Core Passive: Grandmaster of Mysticism Basic Attack: Auric Array, Basic Attack: Qingming Eruption DMG 60%',
    ])
  })

  it('tells the buffs of one sheet to the same stat apart', () => {
    // Anby's M2 applies to this hit only, and M6 to every Basic Attack
    const { sources } = openPanel('Anby', 'BasicAttackThunderbolt_0', {
      mindscape: 6,
      conds: { m6ChargeConsumed: 1 },
      team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)],
    })
    expect(sources(/ DMG Bonus \d/)).toEqual([
      'Anby · Mindscape 6 Basic DMG Bonus · Stack of Charge consumed 45%',
      'Anby · Mindscape 2 Basic DMG Bonus 30%',
    ])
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
    // Dialyn's Additional Ability, with a Rupture Agent before her
    const { sources } = openPanel('Dialyn', 'EXSpecialAttackRock_0', {
      squad: ['Yixuan'],
      conds: { prevMember: 2, atk_sheerForce: 3000 },
    })
    expect(sources(/Flat DMG/)).toEqual([
      'Dialyn · Additional Ability: External Line EX Special Flat DMG Bonus · Rupture 12000',
    ])
  })

  it('loads the sheet of a buff if only its formulas are loaded', async () => {
    await loadFormulaSheets(['Ellen'], [])
    const { sources } = openPanel('Ellen', 'BasicAttackFlashFreezeTrimming_0', {
      mindscape: 6,
      conds: { exSpecial_chain_quickCharge: 1 },
    })
    await waitFor(() =>
      expect(sources(/^PEN Ratio/)).toEqual([
        'Ellen · Mindscape 6 When Ellen uses an EX Special Attack, Chain Attack, or gains Quick Charge 20%',
      ])
    )
  })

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
      name: 'Formula details',
      hidden: true,
    })
    fireEvent.pointerEnter(icon, { pointerType: 'mouse' })
    fireEvent.mouseEnter(icon)
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.textContent).toContain('CRIT Rate 29.0%')
    expect(tooltip.querySelector('button')).toBeNull()
  })
})
