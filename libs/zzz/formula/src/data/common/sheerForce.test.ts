import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { squad } from '../char/testSquad'
import { own, ownBuff } from '../util'

// Every Rupture agent's Core Passive converts 30% of ATK and 10% of HP into
// Sheer Force: the 3.4 dump's AvatarSkillLevelTemplateTb rows 1051501,
// 1371501, 1441501, 1471049 and 1531501 map properties 121 (ATK) and 111 (HP)
// to 12308 (Sheer Force) at 3000 and 1000 basis points. The Core Passives'
// UniqueSkill configs convert in-combat gains the same way, as
// (Atk_Battle - Attack) and (MaxHP - HpMax_Base) times a conversion rate.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AvatarSkillLevelTemplateTb.json#L47997-L48019
const rupture: CharacterKey[] = [
  'Yidhari',
  'Yixuan',
  'Manato',
  'Banyue',
  'StarlightBilly',
]

function sheerForce(key: CharacterKey) {
  const s = squad([
    {
      key,
      stats: [
        ownBuff.initial.hp.add(1000),
        ownBuff.initial.atk.add(100),
        ownBuff.combat.hp.add(2000),
        ownBuff.combat.atk.add(500),
        ownBuff.combat.atk_.add(0.25),
        ownBuff.combat.hp_.add(0.125),
      ],
    },
  ])
  const view = s.calc.withTag({ src: key, dst: key })
  return {
    initial: s.initial(key, 'sheerForce'),
    combat: view.compute(own.combat.sheerForce).val,
    final: s.final(key, 'sheerForce'),
    initialAtk: s.initial(key, 'atk'),
    initialHp: s.initial(key, 'hp'),
    finalAtk: s.final(key, 'atk'),
    finalHp: s.final(key, 'hp'),
  }
}

describe('Rupture Sheer Force', () => {
  it.each(rupture)('%s: initial ATK and HP feed initial Sheer Force', (key) => {
    const s = sheerForce(key)
    expect(s.initial).toBeCloseTo(0.3 * s.initialAtk + 0.1 * s.initialHp)
  })

  it.each(rupture)(
    '%s: in-combat ATK and HP feed combat Sheer Force',
    (key) => {
      const s = sheerForce(key)
      expect(s.combat).toBeCloseTo(
        0.3 * (s.finalAtk - s.initialAtk) + 0.1 * (s.finalHp - s.initialHp),
        10
      )
    }
  )

  it.each(rupture)('%s: final Sheer Force is 30% ATK + 10% HP', (key) => {
    const s = sheerForce(key)
    expect(s.final).toBeCloseTo(0.3 * s.finalAtk + 0.1 * s.finalHp, 10)
  })

  it('gives other specialties no Sheer Force', () => {
    const s = sheerForce('Jane')
    expect(s.initial).toBe(0)
    expect(s.final).toBe(0)
  })
})
