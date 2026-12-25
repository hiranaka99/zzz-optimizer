import { conditionalEntries, own } from '../..'
import { bangbooSquad } from './testSquad'

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54015.json#L215
it.each([
  [1, 0.028],
  [10, 0.1],
])(
  'raises the DMG of only the Agent with the Superstar status, at Active Skill Lv. %i',
  (activeSkill, bonus) => {
    const { calc } = bangbooSquad(
      { key: 'Snap', activeSkill },
      [{ key: 'Anby' }, { key: 'Ben' }],
      [conditionalEntries('Snap', 'Anby', null)('superstar', 1)]
    )
    const bonusOf = (src: 'Anby' | 'Ben') =>
      calc.withTag({ src, dst: src }).compute(own.final.common_dmg_).val
    expect(bonusOf('Anby')).toBeCloseTo(bonus)
    expect(bonusOf('Ben')).toBe(0)
  }
)
