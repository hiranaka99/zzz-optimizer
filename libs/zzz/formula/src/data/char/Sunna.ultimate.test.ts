import { ownBuff } from '../util'
import { squad } from './testSquad'

// Restores -50 + 250 × Chain/Ultimate level HP to the squad. HakushinData
// c89ce79, character/1491.json:1089,1206-1207, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Summer_ExQTE_RecoverHP.json#L30-L44
describe('Sunna — Ultimate heal', () => {
  const heal = (
    key: 'Sunna' | 'AstraYao',
    chain: number,
    mindscape = 0,
    combatAtk = 0
  ) =>
    squad([
      {
        key,
        mindscape,
        skills: { chain },
        stats: [
          ownBuff.combat.atk.add(combatAtk),
          ownBuff.combat.hp.add(combatAtk),
        ],
      },
    ]).formula(key, 'ultimate_heal')

  // Mindscapes 3 and 5 each add 2 levels, so 12 becomes Lv. 16 at Mindscape 5
  it.each([
    [1, 0, 200],
    [12, 0, 2950],
    [12, 5, 3950],
  ])(
    'at Lv. %i and Mindscape %i, restores %i HP, like Astra Yao’s',
    (chain, mindscape, hp) => {
      expect(heal('Sunna', chain, mindscape)).toBeCloseTo(hp, 6)
      expect(heal('AstraYao', chain, mindscape)).toBeCloseTo(hp, 6)
    }
  )

  it('does not scale with ATK or Max HP', () => {
    expect(heal('Sunna', 12, 0, 1000)).toBeCloseTo(2950, 6)
  })
})
