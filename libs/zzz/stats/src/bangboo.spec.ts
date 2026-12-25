import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import { getBangbooStat } from './bangboo'
import biggestFan from './mappedStats/bangboo/maps/BiggestFan'
import knightboo from './mappedStats/bangboo/maps/Knightboo'
import pomPom from './mappedStats/bangboo/maps/PomPom'
import sleepwalkerboo from './mappedStats/bangboo/maps/Sleepwalkerboo'
import snap from './mappedStats/bangboo/maps/Snap'

// https://github.com/genshin-optimizer/zzz-hakushin-data/tree/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo
it('gives Snap its DMG increase at each level of the Active Skill', () => {
  // 54015.json#L215
  expect(snap.activeSkill.common_dmg_).toEqual([
    -1, 0.028, 0.036, 0.044, 0.052, 0.06, 0.068, 0.076, 0.084, 0.092, 0.1,
  ])
})

it('gives the others their values at each level of the Additional Ability', () => {
  // 53017.json#L249
  expect(knightboo.additionalAbility).toEqual({
    atk: [-1, 20, 25, 30, 35, 40],
    atkPerLevel: [-1, 1.2, 1.4, 1.6, 1.8, 2],
  })
  // 54010.json#L265
  expect(biggestFan.additionalAbility).toEqual({
    angelsOfDelusion: [-1, 2, 2, 1, 1, 1],
    atk: [-1, 50, 62, 75, 87, 100],
  })
  // 54024.json#L249
  expect(sleepwalkerboo.additionalAbility).toEqual({
    indep_dmg_: [-1, 0.025, 0.03, 0.035, 0.04, 0.05],
  })
  // 54025.json#L261
  expect(pomPom.additionalAbility).toEqual({
    indep_dmg_: [-1, 0.01, 0.012, 0.014, 0.016, 0.02],
  })
})

it.each<[BangbooKey, string]>([
  ['Snap', 'S'],
  ['Knightboo', 'A'],
  ['BiggestFan', 'S'],
  ['Sleepwalkerboo', 'S'],
  ['PomPom', 'A'],
])('gives %s rank %s', (key, rarity) => {
  expect(getBangbooStat(key).rarity).toBe(rarity)
})
