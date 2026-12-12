import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  own,
  ownBuff,
  Pyrois,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const key = 'Pyrois'

function squad({
  teammates = [],
  mindscape = 0,
  shielded = false,
  extraHp = 0,
}: {
  teammates?: CharacterKey[]
  mindscape?: number
  shielded?: boolean
  extraHp?: number
} = {}) {
  const members = [key, ...teammates] as const
  return zzzCalculatorWithEntries([
    ...teamData(members),
    ...withMember(key, ownBuff.combat.hp.add(extraHp)),
    conditionalEntries(key, key, null)('sunsHaloShield', Number(shielded)),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          key: member,
          level: 60,
          promotion: 5,
          mindscape: member === key ? mindscape : 0,
          potential: 0,
          core: 6,
          basic: 11,
          dodge: 11,
          special: 11,
          assist: 11,
          chain: 11,
        })
      )
    ),
  ]).withTag({ src: key, dst: key })
}

describe('Pyrois', () => {
  it('gains Glorious Legion CRIT DMG once with a Stun or Support teammate', () => {
    const critDmg = (...members: CharacterKey[]) =>
      squad({ teammates: members }).compute(own.final.crit_dmg_).val
    expect(critDmg('Billy')).toBeCloseTo(0.5)
    expect(critDmg('Anby')).toBeCloseTo(0.9)
    expect(critDmg('Nicole')).toBeCloseTo(0.9)
    expect(critDmg('Anby', 'Nicole')).toBeCloseTo(0.9)
  })

  it('gains 8% CRIT Rate from M1 onward', () => {
    // At Core F Pyrois has 5% base CRIT Rate plus 14.4% from her Core.
    const crit = (mindscape: number) =>
      squad({ mindscape }).compute(own.final.crit_).val
    expect(crit(0)).toBeCloseTo(0.194)
    expect(crit(1)).toBeCloseTo(0.274)
    expect(crit(6)).toBeCloseTo(0.274)
  })

  it('shows the Sun’s Halo Perfect Block shield at 8% of Max HP from M4', () => {
    const shield = read(Pyrois.formulas.m4_shield.tag, undefined)
    expect(squad({ mindscape: 3, shielded: true }).compute(shield).val).toBe(0)
    for (const mindscape of [4, 6]) {
      const base = squad({ mindscape })
      const boosted = squad({ mindscape, extraHp: 1000 })
      const amount = base.compute(shield).val
      expect(amount / base.compute(own.final.hp).val).toBeCloseTo(0.08)
      expect(boosted.compute(shield).val - amount).toBeCloseTo(80)
    }
  })

  it('deals 10% more Daze only while shielded at M4 or higher', () => {
    const hit = read(
      Pyrois.formulas['BasicAttackEmberglow_0:dazeBuildup'].tag,
      undefined
    )
    for (const mindscape of [3, 4, 5, 6]) {
      const off = squad({ mindscape })
      const on = squad({ mindscape, shielded: true })
      expect(off.compute(own.final.dazeInc_).val).toBe(0)
      expect(on.compute(hit).val / off.compute(hit).val).toBeCloseTo(
        mindscape === 3 ? 1 : 1.1
      )
    }
  })
})
