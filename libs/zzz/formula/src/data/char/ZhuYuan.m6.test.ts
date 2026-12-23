import { enemy, ownBuff, type TagMapNodeEntries } from '../util'
import { squad } from './testSquad'

const key = 'ZhuYuan'
const { atk, dmg_ } = ownBuff.combat

/**
 * One bullet's DMG as a share of in-combat ATK, which is 200 above the initial
 * ATK. The enemy has no DEF and no Ether RES.
 */
function bullet(mindscape: number, stats: TagMapNodeEntries = []) {
  const { final, formula, initial } = squad(
    [{ key, mindscape, stats: [atk.add(200), ...stats] }],
    [enemy.common.def.add(-953)],
    'nonCrit'
  )
  expect(final(key, 'atk')).toBeCloseTo(initial(key, 'atk') + 200, 6)
  return formula(key, 'm6_ether_afterglow') / final(key, 'atk')
}

// "Each extra bullet deals DMG equal to 220% of Zhu Yuan's ATK."
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1241.json#L1812
describe('Zhu Yuan Mindscape 6 Ether Buckshot', () => {
  it('deals 220% of final ATK per bullet, from Mindscape 6', () => {
    expect(bullet(6)).toBeCloseTo(2.2, 6)
    expect(bullet(5)).toBe(0)
  })

  it('deals Ether DMG', () => {
    expect(bullet(6, [dmg_.ether.add(0.5)])).toBeCloseTo(3.3, 6)
    expect(bullet(6, [dmg_.physical.add(0.5)])).toBeCloseTo(2.2, 6)
  })
})
