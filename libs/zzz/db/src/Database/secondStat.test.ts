import * as validation from '@genshin-optimizer/zzz/formula/validation'
import type { DiscIds } from '../Interfaces'
import { ZzzDatabase } from './Database'
import {
  getSecondStat,
  type OptConfig,
} from './DataManagers/OptConfigDataManager'
import { defaultOptConfig } from './defaultOptConfig'
import { content, importFile, newDatabase } from './uploadTestUtils'

const reload = (db: ZzzDatabase) => new ZzzDatabase(1, db.storage, validation)
const enerRegen = { q: 'enerRegen', qt: 'final' } as const
const iceDmg = { q: 'dmg_', qt: 'combat', attribute: 'ice' } as const

describe('the second stat of an Agent’s searches', () => {
  const chosen = (db: ZzzDatabase, id: string) =>
    getSecondStat(db.optConfigs.get(id)!)

  it('is Energy Regen until the player chooses another one, also for old settings', () => {
    const db = newDatabase()
    const id = db.optConfigs.new(defaultOptConfig('AstraYao'))
    // Settings that nobody changed don't grow a field.
    expect(db.optConfigs.get(id)).not.toHaveProperty('secondStat')
    expect(chosen(db, id)).toEqual(enerRegen)
    expect(chosen(reload(db), id)).toEqual(enerRegen)
  })

  it.each<[string, OptConfig['secondStat'], unknown]>([
    ['another stat', iceDmg, iceDmg],
    ['none', null, undefined],
  ])(
    'keeps the choice of %s after a reload and from a backup',
    (_, secondStat, expected) => {
      const db = newDatabase()
      const optConfigId = db.optConfigs.new()
      db.teams.set('AstraYao', {
        teammates: [{ characterKey: 'AstraYao', optConfigId }],
      })
      db.optConfigs.set(optConfigId, { secondStat })
      // Another change must not lose it.
      db.optConfigs.set(optConfigId, { levelLow: 9 })
      const other = newDatabase()
      importFile(other, content(db))
      for (const current of [db, reload(db), other, reload(other)])
        expect(
          chosen(
            current,
            current.teams.get('AstraYao')!.teammates[0].optConfigId!
          )
        ).toEqual(expected)
      // Exported settings bring it along too.
      const copy = db.optConfigs.import(db.optConfigs.export(optConfigId))
      expect(chosen(db, copy)).toEqual(expected)
      expect(chosen(db, db.optConfigs.duplicate(optConfigId))).toEqual(expected)
    }
  )

  it('goes back to the default without a trace', () => {
    const db = newDatabase()
    const id = db.optConfigs.new()
    const before = JSON.stringify(db.storage.get(id))
    db.optConfigs.set(id, { secondStat: null })
    expect(JSON.stringify(db.storage.get(id))).not.toBe(before)
    db.optConfigs.set(id, { secondStat: enerRegen })
    expect(JSON.stringify(db.storage.get(id))).toBe(before)
  })

  it.each([
    ['an unknown stat', { q: 'luck', qt: 'final' }],
    ['something else', 5],
  ])('is the default if the saved one is %s', (_, secondStat) => {
    const db = newDatabase()
    const id = db.optConfigs.new({ levelLow: 9 })
    db.storage.set(id, { ...(db.storage.get(id) as object), secondStat })
    const current = reload(db)
    expect(current.optConfigs.get(id)?.levelLow).toBe(9)
    expect(chosen(current, id)).toEqual(enerRegen)
  })

  it('has an attribute only for a DMG bonus', () => {
    const { optConfigs } = newDatabase()
    const id = optConfigs.new({
      secondStat: { q: 'def', qt: 'final', attribute: 'ice' },
    })
    expect(getSecondStat(optConfigs.get(id)!)).toEqual({
      q: 'def',
      qt: 'final',
    })
  })
})

describe('the second stat of results', () => {
  const gear = { discIds: {} as DiscIds }
  const builds = [
    { ...gear, value: 7, secondValue: 2.8 },
    { ...gear, value: 7, secondValue: 1.2 },
  ]

  it('stays with each build after a reload and from a backup', () => {
    const db = newDatabase()
    const optConfigId = db.optConfigs.new()
    db.teams.set('AstraYao', {
      teammates: [{ characterKey: 'AstraYao', optConfigId }],
    })
    db.optConfigs.newOrSetGeneratedBuildList(optConfigId, {
      buildDate: 5,
      secondStat: iceDmg,
      builds,
    })
    // What the player chooses next says nothing about these results.
    db.optConfigs.set(optConfigId, { secondStat: null })
    const other = newDatabase()
    importFile(other, content(db))
    for (const current of [db, reload(db), other]) {
      const [list] = current.generatedBuildList.values
      expect(list.secondStat).toEqual(iceDmg)
      expect(list.builds.map(({ secondValue }) => secondValue)).toEqual([
        2.8, 1.2,
      ])
    }
  })

  it('is missing in old lists, which load as they were', () => {
    const { generatedBuildList: lists } = newDatabase()
    const old = { buildDate: 5, builds: [{ ...gear, value: 7 }] }
    const list = lists.validate(old)
    expect(list).not.toHaveProperty('secondStat')
    expect(list!.builds[0]).not.toHaveProperty('secondValue')
  })

  it.each([
    ['without a stat', undefined],
    ['for an unknown stat', { q: 'luck' }],
  ])('leaves out values %s', (_, secondStat) => {
    const { generatedBuildList: lists } = newDatabase()
    const list = lists.validate({ buildDate: 5, secondStat, builds })
    expect(list!.secondStat).toBeUndefined()
    expect(list!.builds.map(({ value }) => value)).toEqual([7, 7])
    expect(list!.builds[0]).not.toHaveProperty('secondValue')
  })

  it('leaves out a broken value and keeps the build', () => {
    const { generatedBuildList: lists } = newDatabase()
    const list = lists.validate({
      buildDate: 5,
      secondStat: iceDmg,
      builds: [{ ...gear, value: 7, secondValue: 'much' }],
    })
    expect(list!.builds[0].value).toBe(7)
    expect(list!.builds[0]).not.toHaveProperty('secondValue')
  })
})
