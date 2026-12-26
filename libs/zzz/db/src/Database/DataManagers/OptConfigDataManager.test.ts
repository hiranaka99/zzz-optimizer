import {
  createTestDBStorage,
  createTestSandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  allAttributeKeys,
  allCharacterKeys,
  allDiscSetKeys,
  type DiscSetKey,
  disc2pEffect,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { getRecommendedDiscs } from '@genshin-optimizer/zzz/stats/recommended-discs'
import { ZzzDatabase } from '../Database'
import { defaultOptConfig } from '../defaultOptConfig'
import {
  anyDiscRules,
  filterFields,
  statFilterStatKeys,
} from './OptConfigDataManager'

describe('OptConfigDataManager', () => {
  let database: ZzzDatabase
  let optConfigs: ZzzDatabase['optConfigs']

  beforeEach(() => {
    const dbStorage = createTestDBStorage('zzz')
    database = new ZzzDatabase(1, dbStorage)
    optConfigs = database.optConfigs
  })

  it('should remove attribute if q is not dmg_', () => {
    const invalid = {
      statFilters: [
        {
          tag: { q: 'hp', qt: 'final', attribute: allAttributeKeys[0] },
          value: 100,
          isMax: false,
          disabled: false,
        },
      ],
      maxBuildsToShow: 5,
    }
    const result = optConfigs['validate'](invalid)
    expect(result?.statFilters[0]?.tag.attribute).toBeUndefined()
  })

  // Only stats to look at (#773, #775)
  it.each(['enerGenRate_', 'indep_dmg_'])(
    'doesn’t offer or load %s as a stat limit',
    (stat) => {
      expect(statFilterStatKeys).toContain('enerRegen')
      expect(statFilterStatKeys).not.toContain(stat)
      const result = optConfigs['validate']({
        statFilters: [{ tag: { q: stat, qt: 'final' }, value: 0.1 }],
      })
      expect(result?.statFilters.map(({ tag }) => tag.q)).not.toContain(stat)
    }
  )

  it('loses only the stat filters and the result ID that it can’t read', () => {
    const storage = createTestSandboxStorage()
    const filter = {
      tag: { q: 'atk', qt: 'final' },
      value: 3000,
      isMax: false,
      disabled: false,
    }
    const id = 'zzz_optConfig_0'
    storage.set(id, {
      statFilters: [{ value: 1 }, filter, null],
      maxBuildsToShow: 10,
      generatedBuildListId: 5,
    })
    for (let load = 0; load < 2; load++)
      expect(new ZzzDatabase(1, storage).optConfigs.get(id)).toMatchObject({
        statFilters: [filter],
        maxBuildsToShow: 10,
        generatedBuildListId: undefined,
      })
  })

  it('should remove invalid generatedBuildListId', () => {
    const invalid = {
      statFilters: [],
      maxBuildsToShow: 5,
      generatedBuildListId: 'INVALID_ID',
    }
    const result = optConfigs['validate'](invalid)
    expect(result?.generatedBuildListId).toBeUndefined()
  })

  it('should keep valid generatedBuildListId', () => {
    const buildListId = database.generatedBuildList.new({
      builds: [],
      buildDate: 12345,
    })
    const valid = {
      statFilters: [],
      maxBuildsToShow: 5,
      generatedBuildListId: buildListId,
    }
    const result = optConfigs['validate'](valid)
    expect(result?.generatedBuildListId).toBe(buildListId)
  })

  it('starts an Agent on max level gear of their own specialty and the discs the game recommends', () => {
    const sets = [
      'KingOfTheSummit',
      'ShockstarDisco',
      'SwingJazz',
      'ThunderMetal',
    ]
    const defaults = {
      statFilters: [],
      maxBuildsToShow: 5,
      levelLow: 15,
      levelHigh: 15,
      slot4: ['crit_', 'atk_', 'crit_dmg_'],
      slot5: ['electric_dmg_', 'atk_'],
      slot6: ['impact_'],
      // Same Energy Regen as Swing Jazz
      setFilter2: [...sets, 'BloodwingNocturne', 'MoonlightLullaby'],
      setFilter4: sets,
      allowRainbow: false,
      useEquipped: false,
      optWengine: false,
      wlevelLow: 60,
      wlevelHigh: 60,
      wEngineTypes: ['stun'],
      useEquippedWengine: false,
    }
    expect(defaultOptConfig('Anby')).toEqual(defaults)
    expect(defaultOptConfig('Billy').wEngineTypes).toEqual(['attack'])
    expect(
      optConfigs.get(optConfigs.new(defaultOptConfig('Anby')))
    ).toMatchObject(defaults)
  })

  it('starts Ellen with Notes From the Chained as a 2-piece only, like Polar Metal', () => {
    const { setFilter2, setFilter4 } = defaultOptConfig('Ellen')
    const recommended = [
      'DawnsBloom',
      'WoodpeckerElectro',
      'PufferElectro',
      'PolarMetal',
      'BranchBladeSong',
    ]
    // Dawn's Bloom has no 2-piece stats to compare, so it adds nothing.
    expect(setFilter2).toEqual([...recommended, 'NotesFromTheChained'])
    expect(setFilter4).toEqual(recommended)
  })

  it.each(allCharacterKeys)(
    'allows %s every set that shares a recommended 2-piece effect, and no other',
    (key) => {
      const { sets } = getRecommendedDiscs(key)
      const { setFilter2, setFilter4 } = defaultOptConfig(key)
      expect(setFilter4).toEqual(sets)
      expect(new Set(setFilter2).size).toBe(setFilter2.length)
      expect(setFilter2).toEqual(expect.arrayContaining(sets))

      const effects = (keys: readonly DiscSetKey[]) =>
        keys
          .map((set) => disc2pEffect[set])
          .filter((effect) => Object.keys(effect).length)
      const left = allDiscSetKeys.filter((set) => !setFilter2.includes(set))
      for (const effect of effects(left))
        expect(effects(setFilter2)).not.toContainEqual(effect)
      const added = setFilter2.filter((set) => !sets.includes(set))
      expect(added).not.toContain('DawnsBloom')
      for (const effect of effects(added))
        expect(effects(sets)).toContainEqual(effect)
    }
  )

  it('keeps the saved disc sets of an Agent who started with fewer', () => {
    const { sets } = getRecommendedDiscs('Ellen')
    const saved = new ZzzDatabase(1, createTestSandboxStorage())
    const id = saved.optConfigs.new({
      ...defaultOptConfig('Ellen'),
      setFilter2: [...sets],
    })
    const reopened = new ZzzDatabase(1, saved.storage)
    expect(reopened.optConfigs.get(id)?.setFilter2).toEqual(sets)
  })

  it('keeps saved disc rules and can widen them to any set and main stat', () => {
    const id = optConfigs.new({ setFilter4: ['AstralVoice'], slot4: ['hp_'] })
    expect(optConfigs.get(id)).toMatchObject({
      setFilter2: [],
      setFilter4: ['AstralVoice'],
      slot4: ['hp_'],
      slot5: discSlotToMainStatKeys['5'],
    })
    optConfigs.set(id, anyDiscRules())
    expect(optConfigs.get(id)).toMatchObject({
      setFilter2: [],
      setFilter4: [],
      slot4: discSlotToMainStatKeys['4'],
      slot5: discSlotToMainStatKeys['5'],
      slot6: discSlotToMainStatKeys['6'],
    })
  })

  it('groups every filter field once', () => {
    expect(filterFields('disc')).toEqual([
      'levelLow',
      'levelHigh',
      'slot4',
      'slot5',
      'slot6',
      'setFilter2',
      'setFilter4',
      'allowRainbow',
      'useEquipped',
    ])
    expect(filterFields('wengine')).toEqual([
      'optWengine',
      'wlevelLow',
      'wlevelHigh',
      'wEngineTypes',
      'useEquippedWengine',
    ])
    expect(filterFields('statLimit')).toEqual(['statFilters'])
    expect(filterFields('buildLimit')).toEqual(['maxBuildsToShow'])
  })
})
