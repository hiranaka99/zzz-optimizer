import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from '../Database'
import {
  countedHits,
  getTeamEnemy,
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
    const change = (update: (ref: TargetHit['ref']) => TargetHit['ref']) =>
      teams.setTargetHits(
        'Anby',
        ([hit]) => !!hit && [{ ...hit, ref: update(hit.ref) }]
      )
    expect(change(update)).toBe(false)
    expect(update).not.toHaveBeenCalled()
    teams.setTargetHit('Anby', turboVolt)
    change((ref) => ({ ...ref, name: chain.name }))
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
    teams.setEnemyStat('Anby', { q: 'resRed_' }, 30, 0)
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
      // Only the first hit follows Enemy is Stunned. This one keeps its state.
      { ...entries[1], stunned: true },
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

describe('whether the enemy is Stunned for each hit', () => {
  const three = [
    { ref: turboVolt, multiplier: 4, ...shared },
    { ref: chain, multiplier: 1, ...other },
    { ref: anomaly, multiplier: 2, ...other },
  ]
  type Squad = ReturnType<typeof squad>
  const names = new Map<string, string>([
    [turboVolt.name, 'basic'],
    [chain.name, 'chain'],
    [anomaly.name, 'anomaly'],
  ])
  const enemyIsStunned = ({ target }: Squad) =>
    target().settings.conditionals.some(
      ({ condKey, condValue }) => condKey === 'isStunned' && !!condValue
    )
  /** The hits in order. Those with a Stunned enemy have a star. */
  const states = (squad: Squad) => {
    const all = enemyIsStunned(squad)
    return squad
      .target()
      .hits.map(
        ({ ref, stunned = all }) =>
          `${names.get(ref.name)}${stunned ? '*' : ''}`
      )
      .join(' ')
  }
  const setStunned = ({ teams }: Squad, index: number, stunned: boolean) =>
    teams.setTargetHits('Anby', (hits) =>
      hits.map((hit, i) => (i === index ? { ...hit, stunned } : hit))
    )
  const switchEnemy = ({ teams }: Squad, on: boolean) =>
    teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, +on)
  const move = ({ teams }: Squad, from: number, to: number) =>
    teams.setTargetHits('Anby', (hits) => {
      const rest = hits.filter((_, i) => i !== from)
      return [...rest.slice(0, to), hits[from], ...rest.slice(to)]
    })
  const remove = ({ teams }: Squad, index: number) =>
    teams.setTargetHits('Anby', (hits) => hits.filter((_, i) => i !== index))

  it('stays when the player names the target or chooses another first hit', () => {
    const saved = squad(...three)
    setStunned(saved, 1, false)
    saved.teams.setTargetName('Anby', 'Stun window')
    expect(states(saved)).toBe('basic* chain anomaly*')
    move(saved, 1, 0)
    expect(states(saved)).toBe('chain basic* anomaly*')
    saved.teams.setTargetHit('Anby', turboVolt)
    expect(states(saved)).toBe('basic basic* anomaly*')
    expect(enemyIsStunned(saved)).toBe(false)
    expect(saved.target().name).toBe('Stun window')
  })

  it('is the shared state for a list from before hits had their own', () => {
    const saved = squad(...three)
    expect(states(saved)).toBe('basic* chain* anomaly*')
    for (const hit of saved.target().hits)
      expect(hit).not.toHaveProperty('stunned')
    // The same format as before, also after an edit
    remove(saved, 2)
    expect(saved.saved()).toEqual(three.slice(0, 2))
  })

  it('is on every hit as soon as they differ, and saved only where it differs', () => {
    const test = squad(...three)
    setStunned(test, 1, false)
    expect(test.target()).toEqual({
      hits: [
        { ref: turboVolt, count: 4, stunned: true },
        { ref: chain, count: 1, stunned: false },
        { ref: anomaly, count: 2, stunned: true },
      ],
      settings: shared,
    })
    expect(test.saved()).toEqual([
      three[0],
      { ...three[1], stunned: false },
      three[2],
    ])
    setStunned(test, 1, true)
    expect(test.saved()).toEqual(three)
  })

  it('starts with the state of the first hit', () => {
    const test = squad(...three.slice(0, 2))
    setStunned(test, 1, false)
    test.teams.setTargetHits('Anby', (hits) => [
      ...hits,
      { ref: anomaly, count: 1 },
    ])
    expect(states(test)).toBe('basic* chain anomaly*')
    switchEnemy(test, false)
    test.teams.setTargetHits('Anby', (hits) => [
      ...hits,
      { ref: chain, count: 1 },
    ])
    expect(states(test)).toBe('basic chain anomaly* chain')
  })

  it('changes only for the first hit with Enemy is Stunned, and the other way round', () => {
    const test = squad(...three)
    switchEnemy(test, false)
    expect(states(test)).toBe('basic chain* anomaly*')
    switchEnemy(test, true)
    expect(states(test)).toBe('basic* chain* anomaly*')
    setStunned(test, 0, false)
    expect(states(test)).toBe('basic chain* anomaly*')
    expect(enemyIsStunned(test)).toBe(false)
    setStunned(test, 0, true)
    expect(test.target().settings).toEqual(shared)
  })

  it('stays with each hit through moves, removals, switches and other settings', () => {
    const test = squad(...three)
    const { teams } = test
    const steps: [() => unknown, string][] = [
      [() => setStunned(test, 1, false), 'basic* chain anomaly*'],
      [() => move(test, 1, 0), 'chain basic* anomaly*'],
      [() => switchEnemy(test, true), 'chain* basic* anomaly*'],
      [() => switchEnemy(test, false), 'chain basic* anomaly*'],
      [() => move(test, 0, 2), 'basic* anomaly* chain'],
      [() => setStunned(test, 1, false), 'basic* anomaly chain'],
      [() => remove(test, 0), 'anomaly chain'],
      [() => switchEnemy(test, true), 'anomaly* chain'],
      [() => teams.setTargetHit('Anby', turboVolt), 'basic* chain'],
      [
        () => teams.setTargetSettings('Anby', { conditionals: [] }),
        'basic chain',
      ],
      [
        () =>
          teams.setTargetSettings('Anby', { conditionals: [stunned] as never }),
        'basic* chain',
      ],
      [() => remove(test, 0), 'chain'],
      // The enemy settings decide for a single hit.
      [() => switchEnemy(test, true), 'chain*'],
      [() => teams.setTargetHits('Anby', []), ''],
    ]
    for (const [step, expected] of steps) {
      step()
      expect(states(test)).toBe(expected)
      // The page never has a choice between two sources for the first hit.
      const [first] = test.target().hits
      expect(first?.stunned ?? enemyIsStunned(test)).toBe(enemyIsStunned(test))
      expect(test.saved()[0]).not.toHaveProperty('stunned')
    }
    expect(enemyIsStunned(test)).toBe(true)
  })

  it('doesn’t change with the enemy, its undo or another conditional', () => {
    const test = squad(...three)
    setStunned(test, 1, false)
    const { teams } = test
    const before = 'basic* chain anomaly*'
    const enemy = getTeamEnemy(teams.get('Anby')!)
    teams.setEnemy('Anby', { ...enemy, enemyDef: 700, enemyStats: [] })
    expect(states(test)).toBe(before)
    teams.setEnemy('Anby', enemy)
    expect(states(test)).toBe(before)
    teams.setConditional(
      'Anby',
      'WoodpeckerElectro',
      'crit_basic_dodge_ex',
      'Anby',
      null,
      3
    )
    expect(test.target().settings.conditionals).toHaveLength(2)
    expect(states(test)).toBe(before)
    // Another hit comes first, and only its state replaces the shared one.
    move(test, 1, 0)
    expect(test.target().settings.conditionals).toMatchObject([
      { condKey: 'crit_basic_dodge_ex' },
    ])
  })

  it('ignores a leftover state of a single hit and of the first one', () => {
    const [first, second] = three
    const alone = squad({ ...first, stunned: false })
    expect(states(alone)).toBe('basic*')
    expect(alone.target().hits).toEqual([{ ref: turboVolt, count: 4 }])
    expect(
      states(squad({ ...first, stunned: false }, { ...second, stunned: false }))
    ).toBe('basic* chain')
    expect(states(squad(first, { ...second, stunned: 'yes' }))).toBe(
      'basic* chain*'
    )
  })

  it('stays with the hit that comes first because the one before no longer exists', () => {
    const gone = { ...turboVolt, name: 'NotARealFormula_0' }
    const test = squad(
      { ...three[0], ref: gone },
      { ...three[1], stunned: false },
      three[2]
    )
    expect(states(test)).toBe('chain anomaly*')
    expect(enemyIsStunned(test)).toBe(false)
    switchEnemy(test, true)
    expect(states(test)).toBe('chain* anomaly*')
    switchEnemy(test, false)
    expect(states(test)).toBe('chain anomaly*')
    test.teams.setTargetHits('Anby', (hits) => [...hits])
    expect(states(test)).toBe('chain anomaly*')
    expect(test.saved()).toHaveLength(2)
  })

  it('is that of the first hit that counts, after an entry that can’t be added up', () => {
    const daze = { ref: { ...turboVolt, dim: 'dazeBuildup' }, ...other }
    const test = squad(daze, { ...three[1], stunned: true }, three[2])
    // As if the player had moved the hits, the first one brings its state.
    expect(states(test)).toBe('chain* anomaly')
    expect(enemyIsStunned(test)).toBe(true)
    switchEnemy(test, false)
    expect(states(test)).toBe('chain anomaly')
    expect(enemyIsStunned(test)).toBe(false)
    switchEnemy(test, true)
    expect(states(test)).toBe('chain* anomaly')
    expect(enemyIsStunned(test)).toBe(true)
    test.teams.setTargetHits('Anby', (hits) => [...hits])
    expect(states(test)).toBe('chain* anomaly')
  })

  it('is part of what a total adds up', () => {
    const twice = [
      { ref: chain, count: 1, stunned: true },
      { ref: chain, count: 1, stunned: false },
    ]
    const counted = countedHits(twice)
    expect(countedHits([...twice].reverse())).toEqual(counted)
    expect(countedHits([twice[0], twice[0]])).not.toEqual(counted)
  })
})
