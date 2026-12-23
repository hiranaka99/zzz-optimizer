import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'AstraYao'
const mate = 'Evelyn'

/** What Astra Yao's settings add to `member`'s in-combat stats */
function gains(
  member: CharacterKey,
  conds: Record<string, number>,
  astra: Omit<SquadMember, 'key' | 'conds'> = {}
) {
  const stats = (conds: Record<string, number>) => {
    const { final } = squad([{ ...astra, key, conds }, { key: mate }])
    return {
      atk: final(member, 'atk'),
      dmg_: final(member, 'common_dmg_'),
      crit_dmg_: final(member, 'crit_dmg_'),
    }
  }
  const off = stats({})
  const on = stats(conds)
  return {
    atk: on.atk - off.atk,
    dmg_: on.dmg_ - off.dmg_,
    crit_dmg_: on.crit_dmg_ - off.crit_dmg_,
  }
}

/** Astra Yao with `atk` initial ATK */
function withInitialAtk(atk: number) {
  const base = squad([{ key }]).initial(key, 'atk')
  return { stats: [ownBuff.initial.atk.add(atk - base)] }
}

// Basic Attack: Finale exits Idyllic Cadenza and grants the Core Passive ATK:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1311.json#L283
// At Lv. 11, Idyllic Cadenza gives 8% + 11 × 1% DMG and 7% + 11 × 1.5% CRIT DMG:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1311.json#L1056
it.each([key, mate] as const)(
  'gives %s the Core Passive ATK and the Idyllic Cadenza buffs separately',
  (member) => {
    const astra = withInitialAtk(2000)
    const andante = gains(member, { graceful_andante: 1 }, astra)
    expect(andante.atk).toBeCloseTo(700, 4)
    expect(andante.dmg_).toBeCloseTo(0, 8)
    expect(andante.crit_dmg_).toBeCloseTo(0, 8)

    const cadenza = gains(member, { idyllic_cadenza: 1 }, astra)
    expect(cadenza.atk).toBeCloseTo(0, 4)
    expect(cadenza.dmg_).toBeCloseTo(0.19, 8)
    expect(cadenza.crit_dmg_).toBeCloseTo(0.235, 8)
  }
)

// 35% of initial ATK at Core F, up to 1,200:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1311.json#L1763
// Mindscape 2 adds 19% and raises the maximum by 400:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1311.json#L1789
it.each([
  { mindscape: 0, initialAtk: 2115.77, atk: 740.5195 },
  { mindscape: 1, initialAtk: 2115.77, atk: 740.5195 },
  { mindscape: 2, initialAtk: 2115.77, atk: 1142.5158 },
  { mindscape: 2, initialAtk: 2900, atk: 1566 },
  // 54% of 2,963 is 1,600.02
  { mindscape: 2, initialAtk: 2963, atk: 1600 },
  { mindscape: 2, initialAtk: 4000, atk: 1600 },
  { mindscape: 1, initialAtk: 4000, atk: 1200 },
])(
  'gives $atk Core Passive ATK at M$mindscape and $initialAtk initial ATK',
  ({ mindscape, initialAtk, atk }) => {
    const astra = { mindscape, ...withInitialAtk(initialAtk) }
    for (const member of [key, mate] as const)
      expect(
        gains(member, { graceful_andante: 1 }, astra).atk,
        member
      ).toBeCloseTo(atk, 3)
  }
)
