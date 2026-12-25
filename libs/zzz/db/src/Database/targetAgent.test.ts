import * as validation from '@genshin-optimizer/zzz/formula/validation'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { getTeamTarget } from './DataManagers/TeamDataManager'
import { targetAgentIssue } from './targetAgent'
import { content, importFile, newDatabase } from './uploadTestUtils'

const own = { sheet: 'stat', name: 'atk', dim: 'final' } as const
const ellensHit = {
  sheet: 'Ellen',
  name: 'BasicAttackFlashFreezeTrimming_2',
  dim: 'standardDmg',
} as const

const reload = (db: ZzzDatabase) => new ZzzDatabase(1, db.storage, validation)
const target = (db: ZzzDatabase) => getTeamTarget(db.teams.get('AstraYao')!)
const stored = (db: ZzzDatabase) => db.storage.get('zzz_team_AstraYao')

/** Astra Yao has a target of her own and uses Ellen's. */
function setup() {
  const db = newDatabase()
  db.teams.getOrCreate('AstraYao')
  db.teams.setTeammate('AstraYao', 'Ellen', 0)
  db.teams.setTargetHit('AstraYao', own)
  const before = JSON.stringify(stored(db))
  db.teams.setTargetAgent('AstraYao', 'Ellen')
  return { db, before }
}

describe('a squad that uses another Agent’s target', () => {
  it('keeps its own target, which is back after switching back', () => {
    const { db, before } = setup()
    for (const current of [db, reload(db)]) {
      expect(target(current).agent).toBe('Ellen')
      expect(target(current).hits).toEqual([{ ref: own, count: 1 }])
    }
    db.teams.setTargetAgent('AstraYao', undefined)
    expect(target(db)).not.toHaveProperty('agent')
    // Nothing of the choice is left in the saved squad.
    expect(JSON.stringify(stored(db))).toBe(before)
  })

  it('keeps the choice while the squad and its settings change', () => {
    const { db } = setup()
    db.teams.setTeammate('AstraYao', null, 0)
    db.teams.setTargetSettings('AstraYao', { critMode: 'crit' })
    db.teams.setTargetHit('AstraYao', { ...own, name: 'hp' })
    for (const current of [db, reload(db)])
      expect(target(current).agent).toBe('Ellen')
  })

  it.each([
    ['itself', 'AstraYao'],
    ['an unknown Agent', 'Nobody'],
    ['something else', 5],
  ])('has its own target if the saved choice is %s', (_, targetAgent) => {
    const { db } = setup()
    db.storage.set('zzz_team_AstraYao', { ...stored(db), targetAgent })
    const current = reload(db)
    expect(target(current)).not.toHaveProperty('agent')
    expect(target(current).hits).toEqual([{ ref: own, count: 1 }])
  })

  it.each([false, true])('comes back from a backup (keep: %s)', (keep) => {
    const { db } = setup()
    const other = newDatabase()
    importFile(other, content(db), { keep })
    expect(target(other).agent).toBe('Ellen')
  })

  it('counts as another squad than one without the choice', () => {
    const { db } = setup()
    const other = newDatabase()
    importFile(other, content(db))
    other.teams.setTargetAgent('AstraYao', undefined)
    const kept = importFile(other, content(db), { keep: true })
    expect(kept.squads.kept).toEqual(['AstraYao'])
    expect(target(other)).not.toHaveProperty('agent')
    const replaced = importFile(other, content(db))
    expect(replaced.squads.replaced).toEqual(['AstraYao'])
    expect(target(other).agent).toBe('Ellen')
  })
})

describe('results of a search for another Agent’s target', () => {
  const search = {
    target: ellensHit,
    targetLabel: 'Flash Freeze Trimming',
    targetAgent: 'Ellen',
    buildDate: 5,
  } as const
  const gear = { discIds: {} as DiscIds }

  it('say whose hit it was after a reload and from a backup, also as a saved build', () => {
    const db = newDatabase()
    const lists = db.generatedBuildList
    const generatedBuildListId = lists.new({
      ...search,
      builds: [{ ...gear, value: 7 }],
    })
    const optConfigId = db.optConfigs.new({ generatedBuildListId })
    db.teams.set('AstraYao', {
      teammates: [{ characterKey: 'AstraYao', optConfigId }],
    })
    lists.saveBuild({ agent: 'AstraYao', name: 'Mine', gear, search })
    const other = newDatabase()
    importFile(other, content(db))
    for (const { generatedBuildList } of [db, reload(db), other]) {
      expect(generatedBuildList.results(generatedBuildListId)).toMatchObject(
        search
      )
      expect(generatedBuildList.savedBuilds('AstraYao')[0].search).toEqual(
        search
      )
    }
  })

  it('leaves out an unknown Agent, and adds nothing to other results', () => {
    const { generatedBuildList: lists } = newDatabase()
    const list = { buildDate: 5, builds: [{ ...gear, value: 7 }] }
    expect(lists.validate(list)).not.toHaveProperty('targetAgent')
    expect(
      lists.validate({ ...list, targetAgent: 'Nobody' })
    ).not.toHaveProperty('targetAgent')
  })
})

it('says why the target of another Agent can’t be used for the gear of this one', () => {
  const { db } = setup()
  const issue = () => targetAgentIssue(db, 'AstraYao', 'Ellen')
  db.chars.getOrCreate('AstraYao')
  expect(issue()).toBe('notInRoster')
  db.chars.getOrCreate('Ellen')
  // Without a squad of her own yet, and then with one that lacks Astra Yao
  expect(issue()).toBe('notInSquad')
  db.teams.getOrCreate('Ellen')
  expect(issue()).toBe('notInSquad')
  db.teams.setTeammate('Ellen', 'AstraYao', 1)
  expect(issue()).toBeUndefined()
  // What the player can only fix here comes first.
  db.teams.setTeammate('AstraYao', null, 0)
  db.teams.setTeammate('Ellen', null, 1)
  expect(issue()).toBe('leftSquad')
})
