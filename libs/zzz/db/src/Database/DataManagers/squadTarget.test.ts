import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from '../Database'
import {
  countedHits,
  getTeamTarget,
  maxTargetHits,
  maxTargetNameLength,
  missingTargetHits,
  type TargetHit,
} from './TeamDataManager'

const turboVolt = {
  sheet: 'Anby',
  name: 'BasicAttackTurboVolt_0',
  dim: 'standardDmg',
} as const
const chain = {
  sheet: 'Anby',
  name: 'ChainAttackElectroEngine_0',
  dim: 'standardDmg',
} as const
const anomaly = {
  sheet: 'Anby',
  name: 'anomalyDmgInst',
  dim: 'anomalyDmg',
} as const

const stunned = {
  sheet: 'enemy',
  condKey: 'isStunned',
  src: 'Anby',
  dst: null,
  condValue: 1,
}
const shared = {
  critMode: 'crit',
  conditionals: [stunned],
  bonusStats: [
    { tag: { q: 'atk', qt: 'combat' }, value: 250, disabled: false },
  ],
  enemyStats: [{ tag: { q: 'resRed_' }, value: 15 }],
}
const other = {
  critMode: 'nonCrit',
  conditionals: [],
  bonusStats: [],
  enemyStats: [{ tag: { q: 'resRed_' }, value: 60 }],
}

function squad(...frames: object[]) {
  const storage = createTestSandboxStorage()
  storage.set('zzz_team_Anby', {
    teammates: [{ characterKey: 'Anby' }],
    frames,
  })
  const { teams } = new ZzzDatabase(1, storage, validation)
  return {
    teams,
    target: () => getTeamTarget(teams.get('Anby')!),
    /** What is saved, as a reload finds it */
    saved: () => storage.get('zzz_team_Anby').frames,
  }
}

describe('reading the target of a squad', () => {
  it('has no hits until the player chooses a target', () => {
    const defaults = {
      critMode: 'avg',
      conditionals: [],
      bonusStats: [],
      enemyStats: [],
    }
    expect(squad().target()).toEqual({ hits: [], settings: defaults })
    expect(squad({}).target()).toEqual({ hits: [], settings: defaults })
    expect(squad(shared).target()).toEqual({ hits: [], settings: shared })
  })

  it('has one hit with its count, and the settings saved with it', () => {
    expect(
      squad({ ref: turboVolt, multiplier: 2.5, ...shared }).target()
    ).toEqual({ hits: [{ ref: turboVolt, count: 2.5 }], settings: shared })
  })

  it('takes the settings of several hits from the first entry', () => {
    const { target } = squad(
      { ref: turboVolt, multiplier: 4, ...shared },
      { ref: chain, ...other },
      { ref: anomaly, multiplier: 2, ...other }
    )
    expect(target()).toEqual({
      hits: [
        { ref: turboVolt, count: 4 },
        { ref: chain, count: 1 },
        { ref: anomaly, count: 2 },
      ],
      settings: shared,
    })
  })

  it('leaves out hits that no longer exist, but keeps the first entry’s settings', () => {
    const gone = { ...turboVolt, name: 'NotARealFormula_0' }
    expect(
      squad({ ref: gone, ...shared }, { ref: chain, ...other }).target()
    ).toEqual({ hits: [{ ref: chain, count: 1 }], settings: shared })
  })
})

describe('writing the target of a squad', () => {
  const entries = [
    { ref: turboVolt, multiplier: 4, ...shared },
    { ref: chain, multiplier: 1, ...other },
  ]

  it('chooses the first hit without changing its count, the settings or other hits', () => {
    const { teams, saved } = squad(...entries)
    teams.setTargetHit('Anby', anomaly)
    expect(saved()).toEqual([{ ...entries[0], ref: anomaly }, entries[1]])
  })

  it('changes a chosen hit only', () => {
    const { teams, target } = squad(shared)
    const update = vi.fn((ref: TargetHit['ref']) => ref)
    expect(teams.setTargetHit('Anby', update)).toBe(false)
    expect(update).not.toHaveBeenCalled()
    teams.setTargetHit('Anby', turboVolt)
    teams.setTargetHit('Anby', (ref) => ({ ...ref, name: chain.name }))
    expect(target()).toEqual({
      hits: [{ ref: chain, count: 1 }],
      settings: shared,
    })
  })

  it('keeps the shared settings when hits are moved or removed', () => {
    const { teams, target } = squad(...entries)
    teams.setTargetHits('Anby', ([first, second]) => [second, first])
    expect(target()).toEqual({
      hits: [
        { ref: chain, count: 1 },
        { ref: turboVolt, count: 4 },
      ],
      settings: shared,
    })
    teams.setTargetHits('Anby', ([, second]) => [second])
    expect(target()).toEqual({
      hits: [{ ref: turboVolt, count: 4 }],
      settings: shared,
    })
    teams.setTargetHits('Anby', [])
    expect(target()).toEqual({ hits: [], settings: shared })
  })

  it('rejects a hit that doesn’t exist', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { teams, saved } = squad(...entries)
    const gone = { ...chain, name: 'NotARealFormula_0' }
    expect(teams.setTargetHit('Anby', gone)).toBe(false)
    expect(
      teams.setTargetHits('Anby', (hits) => [...hits, { ref: gone, count: 1 }])
    ).toBe(false)
    expect(saved()).toEqual(entries)
    expect(error).toHaveBeenCalledTimes(2)
    error.mockRestore()
  })

  it('writes the shared settings to the first entry only', () => {
    const { teams, saved } = squad(...entries)
    teams.setTargetSettings('Anby', { critMode: 'avg' })
    teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 0)
    teams.setBonusStat('Anby', { q: 'atk', qt: 'combat' }, 100, true, 0)
    teams.setEnemyStat('Anby', { q: 'resRed_' }, 30)
    expect(saved()).toEqual([
      {
        ref: turboVolt,
        multiplier: 4,
        critMode: 'avg',
        conditionals: [],
        bonusStats: [
          { tag: { q: 'atk', qt: 'combat' }, value: 100, disabled: true },
        ],
        enemyStats: [{ tag: { q: 'resRed_' }, value: 30 }],
      },
      entries[1],
    ])
  })
})

describe('a target of several hits', () => {
  const daze = { ...turboVolt, dim: 'dazeBuildup' }
  const atk = { sheet: 'stat', name: 'atk', dim: 'final' } as const
  const hits = [
    { ref: turboVolt, count: 12 },
    { ref: chain, count: 1.5 },
    { ref: anomaly, count: 3 },
  ]

  it('saves hits with their counts, after the settings of the first entry', () => {
    const { teams, target, saved } = squad(shared)
    teams.setTargetHits('Anby', hits)
    expect(target()).toEqual({ hits, settings: shared })
    expect(saved()[0]).toEqual({ ref: turboVolt, multiplier: 12, ...shared })
  })

  it('can have ten hits, but not one more', () => {
    const { teams, target } = squad(shared)
    const add = () =>
      teams.setTargetHits('Anby', (old) => [...old, { ref: chain, count: 1 }])
    for (let i = 0; i < maxTargetHits; i++) expect(add()).toBe(true)
    expect(target().hits).toHaveLength(10)
    expect(add()).toBe(false)
    expect(target().hits).toHaveLength(10)
  })

  it.each([
    ['Daze', daze],
    ['a stat', atk],
  ])('only combines DMG, so %s stays alone', (_, ref) => {
    const { teams, target } = squad(shared)
    expect(teams.setTargetHits('Anby', [{ ref, count: 2 }])).toBe(true)
    expect(
      teams.setTargetHits('Anby', (old) => [...old, { ref: chain, count: 1 }])
    ).toBe(false)
    expect(
      teams.setTargetHits('Anby', [
        { ref: chain, count: 1 },
        { ref, count: 1 },
      ])
    ).toBe(false)
    expect(target()).toEqual({ hits: [{ ref, count: 2 }], settings: shared })
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects %s as a count',
    (count) => {
      const { teams, target } = squad(shared)
      teams.setTargetHits('Anby', hits)
      expect(
        teams.setTargetHits('Anby', ([first]) => [{ ...first, count }])
      ).toBe(false)
      expect(target().hits).toEqual(hits)
    }
  )

  it('reads what it can of a list that the app would not write', () => {
    const list = (...refs: object[]) =>
      squad(...refs.map((ref) => ({ ref }))).target().hits
    expect(list(turboVolt, daze, chain)).toEqual([
      { ref: turboVolt, count: 1 },
      { ref: chain, count: 1 },
    ])
    expect(list(atk, chain)).toEqual([{ ref: chain, count: 1 }])
    expect(list(atk, daze)).toEqual([{ ref: atk, count: 1 }])
    expect(list(...Array(12).fill(chain))).toHaveLength(10)
  })

  it('tells how many saved hits it had to leave out, until the list is saved again', () => {
    const gone = { ...chain, name: 'NotARealFormula_0' }
    const missing = ({ teams }: ReturnType<typeof squad>) =>
      missingTargetHits(teams.get('Anby')!)
    expect(missing(squad(shared))).toBe(0)
    expect(missing(squad({ ref: gone }))).toBe(0)
    expect(missing(squad({ ref: chain }, { ref: turboVolt }))).toBe(0)
    const { teams, target } = squad(
      { ref: gone, ...shared },
      { ref: chain, multiplier: 2 },
      { ref: gone }
    )
    expect(missingTargetHits(teams.get('Anby')!)).toBe(2)
    teams.setTargetHits('Anby', (old) => [...old])
    expect(missingTargetHits(teams.get('Anby')!)).toBe(0)
    expect(target()).toEqual({
      hits: [{ ref: chain, count: 2 }],
      settings: shared,
    })
  })
})

describe('the name of a target', () => {
  const basic = { ref: turboVolt, count: 12 }
  const chains = { ref: chain, count: 1.5 }
  const anomalies = { ref: anomaly, count: 3 }
  function named(...hits: TargetHit[]) {
    const test = squad(shared)
    test.teams.setTargetHits('Anby', hits)
    expect(test.teams.setTargetName('Anby', '  Stun window ')).toBe(true)
    return { ...test, name: () => test.target().name }
  }

  it('is trimmed, can be removed, and has a limited length', () => {
    const { teams, target, name } = named(basic, chains)
    expect(target()).toEqual({
      name: 'Stun window',
      hits: [basic, chains],
      settings: shared,
    })
    teams.setTargetName('Anby', '   ')
    expect(target()).not.toHaveProperty('name')
    teams.setTargetName('Anby', 'x'.repeat(500))
    expect(name()).toHaveLength(maxTargetNameLength)
  })

  it('belongs to the target, so it stays when hits are moved, removed or added', () => {
    const { teams, name } = named(basic, chains)
    const edits: ((hits: readonly TargetHit[]) => TargetHit[])[] = [
      ([first, second]) => [second, first],
      (hits) => [...hits, anomalies],
      ([, ...others]) => others,
      ([first]) => [{ ...first, count: 5 }],
      ([first]) => [first, chains],
    ]
    for (const edit of edits) {
      teams.setTargetHits('Anby', edit)
      expect(name()).toBe('Stun window')
    }
    teams.setTargetSettings('Anby', { critMode: 'avg' })
    teams.setTargetHit('Anby', chain)
    expect(name()).toBe('Stun window')
  })

  it('goes once another hit is the whole target, which shows no name', () => {
    const { teams, name } = named(basic, chains)
    teams.setTargetHits('Anby', [basic])
    // Another way to deal the same hit
    teams.setTargetHit('Anby', { ...turboVolt, dim: 'dazeBuildup' })
    expect(name()).toBe('Stun window')
    teams.setTargetHit('Anby', chain)
    expect(name()).toBeUndefined()
  })

  it.each([
    ['  Mine ', 'Mine'],
    ['', undefined],
    [5, undefined],
    ['y'.repeat(500), 'y'.repeat(maxTargetNameLength)],
  ])('loads %j as %j, and keeps the hits', (description, name) => {
    const { target } = squad(
      { ref: turboVolt, multiplier: 12, description, ...shared },
      { ref: chain, multiplier: 1.5, description: 'Not of the target' }
    )
    expect(target()).toEqual({
      ...(name && { name }),
      hits: [basic, chains],
      settings: shared,
    })
  })
})

describe('the counts that a total uses', () => {
  const basic = { ref: turboVolt, count: 12 }
  const chains = { ref: chain, count: 1.5 }

  it('is once for a single hit, whatever its count', () => {
    expect(countedHits([])).toEqual([])
    expect(countedHits([basic])).toEqual([{ ref: turboVolt, count: 1 }])
  })

  it('has every count of several hits, in an order of its own', () => {
    const counted = countedHits([basic, chains])
    expect(counted).toHaveLength(2)
    expect(counted).toEqual(expect.arrayContaining([basic, chains]))
    expect(countedHits([chains, basic])).toEqual(counted)
  })
})
