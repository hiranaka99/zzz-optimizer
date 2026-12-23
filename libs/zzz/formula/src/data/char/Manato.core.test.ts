import { squad } from './testSquad'

const key = 'Manato'

// Core 0 and F. HakushinData c89ce79, character/1441.json:1971,2073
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
