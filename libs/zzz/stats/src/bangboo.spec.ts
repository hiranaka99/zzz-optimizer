import { getBangbooStat } from './bangboo'
import snap from './mappedStats/bangboo/maps/Snap'

it('gives Snap its DMG increase at each level of the Active Skill', () => {
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54015.json#L215
  expect(snap.activeSkill.common_dmg_).toEqual([
    -1, 0.028, 0.036, 0.044, 0.052, 0.06, 0.068, 0.076, 0.084, 0.092, 0.1,
  ])
  expect(getBangbooStat('Snap').rarity).toBe('S')
})
