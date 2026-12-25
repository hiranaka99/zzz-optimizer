import { SandboxStorage } from '@genshin-optimizer/common/database'
import { setDebugMode } from '@genshin-optimizer/pando/engine'
import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type FormulaRef,
  initialTeam,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  enemyAnomalyBuilderKey,
  loadFormulaSheets,
  own,
  ownBuff,
  squadWindsweptDuration,
  teamBuff,
} from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { agentCalculator, agentTag, readAgentSetup } from './agentCalculator'

// Only debug mode, as on the dev server, throws when a value is missing. The
// production build goes on without it, which can end in NaN.
beforeAll(async () => {
  await loadFormulaSheets(allCharacterKeys, [])
  setDebugMode(true)
})
afterAll(() => setDebugMode(false))

type Mates = {
  inRoster?: readonly CharacterKey[]
  outside?: readonly CharacterKey[]
}

/**
 * An Agent's calculator, in a squad where `outside` have no stats
 * @param edit Changes the squad before it is read
 */
function squad(
  main: CharacterKey,
  {
    inRoster = [],
    outside = [],
    edit,
  }: Mates & { edit?: (teams: ZzzDatabase['teams']) => void }
) {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  const { chars, teams } = database
  for (const key of [main, ...inRoster]) chars.getOrCreate(key)
  teams.getOrCreate(main)
  for (const [i, key] of [...inRoster, ...outside].entries())
    teams.setTeammate(main, key, i as 0 | 1)
  edit?.(teams)
  const setup = readAgentSetup(database, main)!
  expect(setup.squad.members).toEqual([main, ...inRoster, ...outside])
  expect(setup.teammates).toHaveLength(inRoster.length)
  const calc = agentCalculator(setup).withTag(agentTag(main))
  return {
    calc,
    /** The value of a hit, or undefined while the build doesn't list it */
    hit: (name: string) => {
      const read = calc
        .listFormulas(own.listing.formulas)
        .find(({ tag }) => tag.name === name)
      return read && calc.compute(read).val
    },
    /** The value of an own or team buff, or undefined if not listed */
    buff: (name: string) => {
      const read = [
        ...calc.listFormulas(ownBuff.listing.buffs),
        ...calc.listFormulas(teamBuff.listing.buffs),
      ].find(({ tag }) => tag.name === name)
      return read && calc.compute(read).val
    },
  }
}

/** What an Agent can't calculate with a teammate outside the roster */
function brokenFormulas(main: CharacterKey, teammate: CharacterKey) {
  const team = initialTeam(main)
  const character = {
    key: main,
    level: 60,
    promotion: 5 as const,
    mindscape: 6,
    potential: 0,
    basic: 12,
    dodge: 12,
    special: 12,
    chain: 12,
    assist: 12,
    core: 6,
  }
  const calc = agentCalculator({
    agent: { character, discs: [] },
    teammates: [],
    squad: {
      members: [main, teammate],
      enemyDef: team.enemyDef,
      enemyStunMultiplier: team.enemyStunMultiplier,
      settings: {
        critMode: 'avg',
        conditionals: [],
        bonusStats: [],
        enemyStats: [],
      },
    },
  }).withTag(agentTag(main))
  const problems: string[] = []
  const check = (what: string | null | undefined, read: () => unknown) => {
    try {
      const value = read()
      if (typeof value === 'number' && !Number.isFinite(value))
        problems.push(`${main} with ${teammate}, ${what}: ${value}`)
    } catch (error) {
      problems.push(`${main} with ${teammate}, ${what}: ${error}`)
    }
  }
  for (const listing of [
    own.listing.formulas,
    ownBuff.listing.buffs,
    teamBuff.listing.buffs,
  ])
    check('listing', () => {
      for (const read of calc.listFormulas(listing))
        check(read.tag.name, () => calc.compute(read).val)
    })
  check('Windswept', () => calc.compute(squadWindsweptDuration).val)
  return problems
}

describe('a teammate who isn’t in the roster', () => {
  // The Optimize page shows the duration for every squad (#834).
  it('doesn’t change how long Windswept lasts', () => {
    const { calc } = squad('Sunbringer', { outside: ['Lucy'] })
    expect(calc.compute(squadWindsweptDuration).val).toBe(30)
    const roxy = (where: Mates) =>
      squad('Billy', where).calc.compute(squadWindsweptDuration).val
    expect(roxy({ inRoster: ['Roxy'] })).toBeGreaterThan(30)
    expect(roxy({ outside: ['Roxy'] })).toBe(30)
  })

  // Every pair of Agents passes too, but takes a minute. These read the most
  // from other members, and Anby stands for the rest.
  it.each<CharacterKey>(['Anby', 'Aria', 'Remielle', 'Velina'])(
    'lets %s calculate every formula, whoever it is',
    (main) => {
      const teammates = allCharacterKeys.filter((key) => key !== main)
      expect(teammates.flatMap((key) => brokenFormulas(main, key))).toEqual([])
    }
  )

  it('lets every Agent calculate every formula', () => {
    for (const teammate of ['Lucy', 'Billy'] as const) {
      const mains = allCharacterKeys.filter((key) => key !== teammate)
      expect(mains.flatMap((key) => brokenFormulas(key, teammate))).toEqual([])
    }
  })

  describe('builds no Anomaly', () => {
    const burn = 'vortexDmgInst_fire'

    it.each<CharacterKey>(['Velina', 'Roxy', 'Severian'])(
      'for a Vortex of %s',
      (main) => {
        expect(squad(main, { outside: ['Lucy'] }).hit(burn)).toBeUndefined()
        // Lucy and Ben both build Burn, but only Ben has stats for the Vortex.
        const ben = squad(main, { inRoster: ['Ben'] }).hit(burn)
        expect(ben).toBeGreaterThan(0)
        expect(
          squad(main, { inRoster: ['Ben'], outside: ['Lucy'] }).hit(burn)
        ).toBe(ben)
      }
    )

    it('for a Vortex with two Wind Agents', () => {
      const vortex = (
        where: Mates,
        edit?: (teams: ZzzDatabase['teams']) => void
      ) => squad('Lucy', { ...where, edit }).hit(burn)
      const velina = vortex({ inRoster: ['Velina'] })
      expect(velina).toBeGreaterThan(0)
      // Roxy outside the roster isn't an owner, so Velina stays inferred, while
      // Roxy's Wind attribute still unlocks Velina's Tea Party (+10% Vortex DMG).
      const velinaId = Number(getCharacterMeta('Velina').id)
      const velinaWithRoxy = vortex({ inRoster: ['Velina', 'Roxy'] }, (teams) =>
        teams.setConditional(
          'Lucy',
          'Velina',
          'vortexOwner',
          'Velina',
          null,
          velinaId
        )
      )
      expect(velinaWithRoxy).toBeGreaterThan(velina!)
      expect(vortex({ inRoster: ['Velina'], outside: ['Roxy'] })).toBe(
        velinaWithRoxy
      )
      // Lucy's stats are enough for a Vortex. It just lacks the owner's bonuses.
      const alone = vortex({ outside: ['Velina'] })
      expect(alone).toBeGreaterThan(0)
      expect(vortex({ outside: ['Roxy'] })).toBe(alone)
      expect(vortex({ outside: ['Velina', 'Roxy'] })).toBe(alone)
    })

    // Burnice unlocks it. Only Anby builds Shock, the default Anomaly on the enemy.
    it('for the Polarity Disorder of Nangong Yu', () => {
      const name = 'polarityDisorder_dmg'
      const inRoster = ['Burnice'] as const
      const { calc, hit } = squad('NangongYu', { inRoster, outside: ['Anby'] })
      expect(calc.compute(enemyAnomalyBuilderKey).val).toBe('NangongYu')
      expect(hit(name)).toBeGreaterThan(0)
      expect(hit(name)).toBe(squad('NangongYu', { inRoster }).hit(name))
    })

    it('for the Abloom of Aria, who then uses her own', () => {
      const name = 'perfectPitchAbloomDmg'
      const alone = squad('Aria', {}).hit(name)
      expect(alone).toBeGreaterThan(0)
      expect(squad('Aria', { outside: ['Lucy'] }).hit(name)).toBe(alone)
    })
  })

  // Their settings stay saved when they leave the roster.
  describe('gives nothing from a saved setting', () => {
    const on =
      (main: CharacterKey, ...toggles: [CharacterKey, string][]) =>
      (teams: ZzzDatabase['teams']) => {
        for (const [key, name] of toggles)
          teams.setConditional(main, key, name, key, null, 1)
      }

    it('for a Vortex, if they are Velina', () => {
      const vortex = (mates: Mates, ...toggles: [CharacterKey, string][]) =>
        squad('Lucy', { ...mates, edit: on('Lucy', ...toggles) }).hit(
          'vortexDmgInst_fire'
        )!
      const windbite = ['Velina', 'spendWindbite'] as const
      const outside = { outside: ['Velina'] } as const
      const inRoster = { inRoster: ['Velina'] } as const
      expect(vortex(outside, [...windbite])).toBe(vortex(outside))
      expect(vortex(inRoster, [...windbite])).toBeGreaterThan(vortex(inRoster))
    })

    // Aria would be the one who gives the ATK of the Veil they share.
    it('for the Ether Veil that Sunna has on', () => {
      const atk = (...toggles: [CharacterKey, string][]) =>
        squad('Sunna', {
          outside: ['Aria'],
          edit: on('Sunna', ...toggles),
        }).calc.compute(own.final.atk).val
      const veil = atk(['Sunna', 'etherVeil'])
      expect(veil).toBeGreaterThan(atk())
      expect(atk(['Sunna', 'etherVeil'], ['Aria', 'etherVeil'])).toBe(veil)
      expect(atk(['Aria', 'etherVeil'])).toBe(atk())
    })
  })

  it('gives Remielle’s hits their attribute', () => {
    const ref: FormulaRef = {
      sheet: 'Remielle',
      name: 'BasicAttackLeap_0',
      dim: 'standardDmg',
    }
    const dmg = (where: Mates, res: number) =>
      squad('Remielle', {
        ...where,
        edit: (teams) =>
          teams.setTargetSettings('Remielle', {
            enemyStats: [
              {
                tag: { q: 'res_', attribute: 'ether' },
                value: res,
              },
            ],
          }),
      }).hit(ref.name)!
    const outside: Mates = { outside: ['ZhuYuan'] }
    expect(dmg(outside, -20) / dmg(outside, 0)).toBeCloseTo(1.2)
    expect(dmg(outside, -20)).toBe(dmg({ inRoster: ['ZhuYuan'] }, -20))
  })

  it('gives Dialyn nothing of their ATK', () => {
    const bonus = (where: Mates) =>
      squad('Dialyn', where).buff('ability_prevMember_dmg')!
    // Billy unlocks her Additional Ability. The last member is her previous one.
    expect(bonus({ inRoster: ['Lucy', 'Billy'] })).toBeGreaterThan(0)
    expect(bonus({ inRoster: ['Billy'], outside: ['Evelyn'] })).toBe(0)
    expect(bonus({ outside: ['Billy'] })).toBe(0)
  })

  it('gives nobody Cat’s Gaze if they are Sunna', () => {
    expect(squad('Billy', { inRoster: ['Sunna'] }).hit('catsGaze')).toBeTruthy()
    expect(squad('Billy', { outside: ['Sunna'] }).hit('catsGaze')).toBe(
      undefined
    )
  })

  describe('counts for Additional Abilities and squad counts (#842)', () => {
    it('activates Billy’s Additional Ability with Nekomata outside the roster', () => {
      const ultDmg = (where: Mates) =>
        squad('Billy', {
          ...where,
          edit: (teams) =>
            teams.setConditional(
              'Billy',
              'Billy',
              'ult_dmg_stacks',
              'Billy',
              null,
              2
            ),
        }).buff('ability_ult_dmg_')
      expect(ultDmg({})).toBe(0)
      expect(ultDmg({ inRoster: ['Nekomata'] })).toBe(1)
      expect(ultDmg({ outside: ['Nekomata'] })).toBe(1)
    })

    it('activates Dialyn’s Additional Ability with Billy outside the roster', () => {
      const dmg = (where: Mates) =>
        squad('Dialyn', {
          ...where,
          edit: (teams) =>
            teams.setConditional(
              'Dialyn',
              'Dialyn',
              'overwhelmingly_positive',
              'Dialyn',
              null,
              1
            ),
        }).buff('ability_common_dmg_')
      expect(dmg({})).toBe(0)
      expect(dmg({ inRoster: ['Billy'] })).toBeCloseTo(0.4)
      expect(dmg({ outside: ['Billy'] })).toBeCloseTo(0.4)
    })

    it('activates Roxy’s Additional Ability with an Attack teammate outside the roster', () => {
      const duration = (where: Mates) =>
        squad('Roxy', where).calc.compute(squadWindsweptDuration).val
      expect(duration({})).toBe(30)
      expect(duration({ inRoster: ['Billy'] })).toBe(50)
      expect(duration({ outside: ['Billy'] })).toBe(50)
    })

    it('counts two outside-roster Stun teammates for Hugo’s Core Passive', () => {
      const atk = (where: Mates) => squad('Hugo', where).buff('core_atk')!
      const one = atk({ outside: ['Anby'] })
      const two = atk({ outside: ['Anby', 'Lycaon'] })
      expect(one).toBeGreaterThan(0)
      expect(two).toBeGreaterThan(one)
      expect(two).toBe(atk({ inRoster: ['Anby', 'Lycaon'] }))
    })

    it('activates Anton’s Additional Ability without reading an outside-roster Shock source', () => {
      const graceId = Number(getCharacterMeta('Grace').id)
      const shock = (where: Mates, shockSource?: number) =>
        squad('Anton', {
          ...where,
          edit: (teams) => {
            teams.setConditional(
              'Anton',
              'Anton',
              'burst_mode',
              'Anton',
              null,
              1
            )
            if (shockSource !== undefined)
              teams.setConditional(
                'Anton',
                'Anton',
                'shockSource',
                'Anton',
                null,
                shockSource
              )
          },
        }).hit('ability_shock_dmg')
      expect(shock({})).toBeUndefined()
      const ownShock = shock({ inRoster: ['Grace'] })
      expect(ownShock).toBeGreaterThan(0)
      expect(shock({ outside: ['Grace'] })).toBe(ownShock)
      expect(shock({ outside: ['Grace'] }, graceId)).toBeUndefined()
    })

    it('activates Velina’s Tea Party without reading an outside-roster Wind Abloom source', () => {
      const roxyId = Number(getCharacterMeta('Roxy').id)
      const teaParty = (where: Mates) =>
        squad('Velina', where).buff('ability_windswept_buff_')
      expect(teaParty({})).toBe(0)
      expect(teaParty({ outside: ['Roxy'] })).toBe(
        teaParty({ inRoster: ['Roxy'] })
      )
      expect(teaParty({ outside: ['Roxy'] })).toBeGreaterThan(0)

      const abloom = (where: Mates, windContributor?: number) =>
        squad('Velina', {
          ...where,
          edit: (teams) => {
            teams.setConditional(
              'Velina',
              'anomaly',
              'windswept',
              'Velina',
              null,
              1
            )
            teams.setConditional(
              'Velina',
              'Velina',
              'windAbloom',
              'Velina',
              null,
              3
            )
            if (windContributor !== undefined)
              teams.setConditional(
                'Velina',
                'Velina',
                'windContributor',
                'Velina',
                null,
                windContributor
              )
          },
        }).hit('windAbloomDmg')
      expect(abloom({ outside: ['Roxy'] })).toBeGreaterThan(0)
      // Two in-roster Wind agents leave inferredOwner unset so the saved choice is read.
      expect(
        abloom({ inRoster: ['Severian'], outside: ['Roxy'] }, roxyId)
      ).toBeUndefined()
    })
  })
})
