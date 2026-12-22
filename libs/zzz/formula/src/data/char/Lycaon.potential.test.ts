import dm from '@genshin-optimizer/zzz/stats/char/Lycaon'
import { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Lycaon'
type Hit = keyof (typeof formulas)[typeof key] & string

/** Level 60, Core F */
const lycaon = (
  potential: number,
  conds: Record<string, number> = {},
  impact_ = 0
) =>
  squad([
    { key, potential, conds, stats: [ownBuff.combat.impact_.add(impact_)] },
  ])

// ZZZ 3.4 HakushinData c89ce79, character/1141.json:2257-2297. The game adds it
// to the Impact factor of hits tagged Basic Attack, Dash Attack or Dodge Counter:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lycaon_Upgrade02.json#L36-L73
describe('Lycaon’s Potential Awakening: Glacial Rush', () => {
  const impact_ = [0, 0, 0.05, 0.075, 0.1, 0.125, 0.15]
  const raised = /^(BasicAttack|DashAttack|DodgeCounter)/

  it('has a value for each Potential level', () => {
    expect(dm.potential.impact_).toEqual(impact_)
  })

  it.each(impact_.map((bonus, potential) => ({ potential, bonus })))(
    'at Potential Lv. $potential adds $bonus to the Impact% of its hits only',
    ({ potential, bonus }) => {
      // 20% other combat Impact% shows that the two add up
      const [off, on] = [0, 1].map((glacialRush) =>
        lycaon(potential, { glacialRush }, 0.2)
      )
      const dazeHits = Object.keys(formulas[key]).filter((name) =>
        name.endsWith(':dazeBuildup')
      ) as Hit[]
      expect(dazeHits.filter((hit) => raised.test(hit))).toHaveLength(13)
      expect(dazeHits.length).toBeGreaterThan(20)
      for (const hit of dazeHits)
        expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
          raised.test(hit) ? (1.2 + bonus) / 1.2 : 1,
          8
        )
    }
  )

  it('changes no DMG or Anomaly Buildup', () => {
    const [off, on] = [0, 1].map((glacialRush) => lycaon(6, { glacialRush }))
    for (const name of Object.keys(formulas[key]) as Hit[])
      if (/Dmg$|anomBuildup$/.test(name))
        expect(on.formula(key, name), name).toBeCloseTo(
          off.formula(key, name),
          8
        )
  })
})
