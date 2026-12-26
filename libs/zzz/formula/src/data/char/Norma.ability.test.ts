import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries, enemy } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Norma'
const ellenHit = 'BasicAttackSawTeethTrimming_0:standardDmg'

/** Norma with Tech Divide stacks and En-Nah Barrage set, plus teammates */
function build(
  teammates: CharacterKey[],
  conds: Record<string, number>,
  norma: Omit<SquadMember, 'key' | 'conds'> = {}
) {
  const members: CharacterKey[] = [key, ...teammates]
  return squad(
    [{ key, conds, ...norma }, ...teammates.map((key) => ({ key }))],
    members.map((member) =>
      conditionalEntries('enemy', member, null)('isStunned', 1)
    )
  )
}
const enemyStun = (s: ReturnType<typeof squad>) =>
  s.calc.compute(enemy.common.stun_).val

// 3.4 char_Norma_gen.json ability (Additional Ability) and mindscapes.2 (M2);
// stats/Data/Characters/Norma.json (abilityParams: 3% Stun DMG Multiplier
// per Tech Divide stack up to 10, ATK 44 + 14 per level up to 870, 20% squad
// DMG) and :262 (M2: 6% per stack). From HakushinData c89ce79 character/1571.json.
describe('Norma — Advantage in Numbers', () => {
  const on = { techDivide: 10, enNahBarrage: 1 }

  // Anby (Stun) and Nicole (Support) are neither Attack/Rupture nor from
  // Norma's Faction, so they don't meet the squad condition.
  it.each([[[]], [['Anby']], [['Anby', 'Nicole']]] as CharacterKey[][][])(
    'changes nothing without a qualifying teammate (%j)',
    (teammates) => {
      const off = build(teammates, {})
      const set = build(teammates, on)
      expect(enemyStun(set)).toBeCloseTo(enemyStun(off))
      expect(set.final(key, 'atk')).toBeCloseTo(off.final(key, 'atk'))
      expect(set.final(key, 'common_dmg_')).toBeCloseTo(
        off.final(key, 'common_dmg_')
      )
      for (const mate of teammates)
        expect(set.final(mate, 'common_dmg_')).toBeCloseTo(
          off.final(mate, 'common_dmg_')
        )
    }
  )

  // Ellen is Attack, Yixuan Rupture, Roxy a Stun Agent from Norma's Faction.
  it.each(['Ellen', 'Yixuan', 'Roxy'] as CharacterKey[])(
    'applies with %s in the squad',
    (mate) => {
      const off = build([mate, 'Anby'], {})
      const set = build([mate, 'Anby'], on)
      expect(enemyStun(set)).toBeCloseTo(enemyStun(off) + 0.3)
      expect(set.final(key, 'atk')).toBeCloseTo(off.final(key, 'atk') + 870)
      expect(set.final('Anby', 'common_dmg_')).toBeCloseTo(
        off.final('Anby', 'common_dmg_') + 0.2
      )
    }
  )

  it.each([
    [0, 1.8],
    [1, 1.8],
    [2, 2.1],
    [6, 2.1],
    // 1.5 + 10 × 3%, or 1.5 + 10 × 6% from M2
  ])(
    '10 Tech Divide stacks at M%i raise the Stun DMG Multiplier to %d',
    (mindscape, multiplier) => {
      const off = build(['Ellen'], {}, { mindscape })
      const set = build(['Ellen'], { techDivide: 10 }, { mindscape })
      // Squad helper default enemy Stun DMG Multiplier is 1.5
      expect(enemyStun(off)).toBeCloseTo(1.5)
      expect(enemyStun(set)).toBeCloseTo(multiplier)
      expect(
        set.formula('Ellen', ellenHit) / off.formula('Ellen', ellenHit)
      ).toBeCloseTo(multiplier / 1.5)
    }
  )

  it('scales Tech Divide with the stack count', () => {
    const off = build(['Ellen'], {})
    const set = build(['Ellen'], { techDivide: 4 })
    // 4 × 3%
    expect(enemyStun(set)).toBeCloseTo(enemyStun(off) + 0.12)
  })

  it.each([
    [60, 870],
    [40, 604],
    [1, 58],
    // min(870, 44 + 14 × level)
  ])('En-Nah Barrage raises Norma ATK at Lv%i by %i', (level, atk) => {
    const off = build(['Ellen'], {}, { level, promotion: 0 })
    const set = build(['Ellen'], { enNahBarrage: 1 }, { level, promotion: 0 })
    expect(set.final(key, 'atk')).toBeCloseTo(off.final(key, 'atk') + atk)
  })

  it('En-Nah Barrage raises every squad member’s DMG by 20%', () => {
    const off = build(['Ellen', 'Anby'], {})
    const set = build(['Ellen', 'Anby'], { enNahBarrage: 1 })
    for (const member of [key, 'Ellen', 'Anby'] as const)
      expect(set.final(member, 'common_dmg_')).toBeCloseTo(
        off.final(member, 'common_dmg_') + 0.2
      )
    // Doesn't touch the enemy
    expect(enemyStun(set)).toBeCloseTo(enemyStun(off))
  })
})
