import { conditionalEntries } from '../util'
import { squad } from './testSquad'

const key = 'Norma'
const highExplosive = 'EXSpecialAttackEnNahBarrage_2:standardDmg'

describe('Norma — placeholder settings', () => {
  it('ignores obsolete placeholder settings for Norma and her teammate', () => {
    const savedBuild = (conds?: Record<string, number>) =>
      squad(
        [{ key, mindscape: 6, conds }, { key: 'Ellen' }],
        [
          conditionalEntries('enemy', key, null)('isStunned', 1),
          conditionalEntries('enemy', 'Ellen', null)('isStunned', 1),
        ]
      )
    const plain = savedBuild()
    const old = savedBuild({
      boolConditional: 1,
      listConditional: 1,
      numConditional: 2,
    })
    expect(old.final(key, 'common_dmg_')).toBeCloseTo(
      plain.final(key, 'common_dmg_')
    )
    expect(old.final('Ellen', 'common_dmg_')).toBeCloseTo(
      plain.final('Ellen', 'common_dmg_')
    )
    expect(old.formula(key, highExplosive)).toBeCloseTo(
      plain.formula(key, highExplosive)
    )
    expect(old.formula('Ellen', 'standardDmgInst')).toBeCloseTo(
      plain.formula('Ellen', 'standardDmgInst')
    )
  })
})
