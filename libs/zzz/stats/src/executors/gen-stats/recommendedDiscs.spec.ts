import {
  allCharacterKeys,
  allDiscSetKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import { getRecommendedDiscs } from '../../recommendedDiscs'
import { extractRecommendedDiscs } from './src/recommendedDiscs'

describe('Recommended discs', () => {
  // ZZZ 3.4, HakushinData c89ce79 character/1191.json, the same as the game's
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/EquipmentAutoTemplateTb.json#L617-L650
  it('merges the sets of the main picks and alternative builds', () => {
    expect(getRecommendedDiscs('Ellen')).toEqual({
      sets: [
        'DawnsBloom',
        'WoodpeckerElectro',
        'PufferElectro',
        'PolarMetal',
        'BranchBladeSong',
      ],
      slot4: ['crit_dmg_', 'crit_'],
      slot5: ['ice_dmg_', 'atk_'],
      slot6: ['atk_'],
    })
  })

  it('has usable sets and main stats for every Agent', () => {
    for (const key of allCharacterKeys) {
      const { sets, ...slots } = getRecommendedDiscs(key)
      expect(sets.length, key).toBeGreaterThan(1)
      expect(new Set(sets).size, key).toBe(sets.length)
      expect(allDiscSetKeys, key).toEqual(expect.arrayContaining(sets))
      for (const slot of ['4', '5', '6'] as const) {
        const stats = slots[`slot${slot}`]
        expect(stats.length, `${key} ${slot}`).toBeGreaterThan(0)
        expect(discSlotToMainStatKeys[slot], `${key} ${slot}`).toEqual(
          expect.arrayContaining(stats)
        )
      }
    }
  })

  it('recommends nothing for an Agent without game data', () => {
    expect(extractRecommendedDiscs('Anby', {})).toEqual({
      sets: [],
      slot4: [],
      slot5: [],
      slot6: [],
    })
  })

  it('rejects unknown sets and main stats that a slot cannot have', () => {
    expect(() => extractRecommendedDiscs('Anby', { Slot4: 99900 })).toThrow(
      'Anby: unknown recommended disc set 99900'
    )
    const crit = { SuitList: [], PartSubList: [20103] }
    expect(() =>
      extractRecommendedDiscs('Anby', { AltBuild: [crit, crit] })
    ).toThrow("Anby: slot 5 can't have main stat 20103")
  })
})
