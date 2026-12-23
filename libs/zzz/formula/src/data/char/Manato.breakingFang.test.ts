import { squad } from './testSquad'

const key = 'Manato'

function hits(assist: number, consumingHp: 0 | 1 = 0) {
  const { final, formula } = squad(
    [
      {
        key,
        skills: { assist },
        conds: { consumingHp_consecutiveStrikes: consumingHp },
      },
    ],
    [],
    'crit'
  )
  const read = (index: 0 | 1) => {
    const name = `AssistFollowUpLoneShadowBreakingFang_${index}` as const
    return {
      dmg: formula(key, `${name}:sheerDmg`),
      daze: formula(key, `${name}:dazeBuildup`) / final(key, 'impact'),
      buildup:
        (formula(key, `${name}:anomBuildup`) / final(key, 'anomMas')) * 100,
    }
  }
  return { base: read(0), combo: read(1) }
}

// ZZZ 3.4 HakushinData c89ce79, character/1441.json: the first slashes (1441024) deal
// 166.7% DMG and 270.9% Daze, growing by 15.2% and 12.4%. The consecutive
// slashes (1441025) add 403.4% and 210%, growing by 36.7% and 9.6%.
it.each([
  { assist: 1, dmg: [1.667, 4.034], daze: [2.709, 2.1] },
  { assist: 12, dmg: [3.339, 8.071], daze: [4.073, 3.156] },
])('adds both parts up for Combo Maximum at Lv. $assist', (expected) => {
  const { dmg, daze } = expected
  const { base, combo } = hits(expected.assist)
  expect(combo.dmg / base.dmg).toBeCloseTo((dmg[0] + dmg[1]) / dmg[0], 5)
  expect(base.daze).toBeCloseTo(daze[0], 4)
  expect(combo.daze).toBeCloseTo(daze[0] + daze[1], 4)
  expect(base.buildup).toBeCloseTo(2.0833, 4)
  expect(combo.buildup).toBeCloseTo(4.1833, 4)
})

// "When consuming HP [...] during the consecutive slashes from an Assist
// Follow-Up, that attack's CRIT DMG increases by 50%", from a base of 50%.
it.each([
  { assist: 1, dmg: [1.667, 4.034] },
  { assist: 12, dmg: [3.339, 8.071] },
])(
  'raises CRIT DMG of the consecutive slashes only at Lv. $assist',
  ({ assist, dmg }) => {
    const off = hits(assist)
    const on = hits(assist, 1)
    expect(on.base.dmg / off.base.dmg).toBeCloseTo(1, 5)
    expect(on.combo.dmg / off.combo.dmg).toBeCloseTo(
      (1.5 * dmg[0] + 2 * dmg[1]) / (1.5 * (dmg[0] + dmg[1])),
      5
    )
  }
)

// Core Lv. A and F. HakushinData c89ce79, character/1441.json:1971,2073
it.each([
  { core: 0, crit_dmg_: 0.25 },
  { core: 6, crit_dmg_: 0.5 },
])(
  'raises CRIT DMG of every Blazing Wind - Misty Slash hit by $crit_dmg_ at Core $core',
  ({ core, crit_dmg_ }) => {
    const damage = (consumingHp_consecutiveStrikes: 0 | 1) => {
      const { final, formula } = squad(
        [{ key, core, conds: { consumingHp_consecutiveStrikes } }],
        [],
        'crit'
      )
      const critDmg = final(key, 'crit_dmg_')
      return ([0, 1, 2, 3] as const).map((index) => ({
        critDmg,
        dmg: formula(key, `BasicAttackBlazingWindMistySlash_${index}:sheerDmg`),
      }))
    }
    const on = damage(1)
    damage(0).forEach(({ critDmg, dmg }, index) => {
      expect(on[index].dmg / dmg).toBeCloseTo(
        (1 + critDmg + crit_dmg_) / (1 + critDmg),
        6
      )
    })
  }
)
