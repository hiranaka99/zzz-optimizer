import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { ZzzDatabase } from '../Database'
import { getTeamTarget, type TargetHit } from './TeamDataManager'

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
