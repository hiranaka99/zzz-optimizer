import { formulas } from '../testFormulas'
import { squad } from './testSquad'

const key = 'Lycaon'
type Hit = keyof (typeof formulas)[typeof key] & string

/** How much Mindscape 1 multiplies the Daze of a hit. */
function gain(hit: Hit, special = 12) {
  const [m0, m1] = [0, 1].map((mindscape) =>
    squad([{ key, mindscape, skills: { special } }]).formula(key, hit)
  )
  return m1 / m0
}

// ZZZ 3.4 HakushinData c89ce79, character/1141.json: Daze 211.5% (1141015), then
// 238.9% (1141016) or 452.9% charged (1141017), growing by 9.7%, 10.9% and 20.6%.
// Mindscape 1 raises the Daze of all three by 12%, and that of the charged
// follow-up by 10% more. The opening never gets the 10%:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LycaonAbility/Lycaon_Talent_01.json#L80-L123
it.each([
  { special: 1, opening: 2.115, charged: 4.529 },
  { special: 12, opening: 3.182, charged: 6.795 },
])(
  'raises each part of the EX Special Attack by its own Daze bonus at Lv. $special',
  ({ special, opening, charged }) => {
    expect(
      gain('EXSpecialAttackThrillOfTheHunt_0:dazeBuildup', special)
    ).toBeCloseTo(1.12)
    expect(
      gain('EXSpecialAttackThrillOfTheHunt_1:dazeBuildup', special)
    ).toBeCloseTo((1.12 * opening + 1.22 * charged) / (opening + charged), 5)
  }
)

it('leaves every other attack alone', () => {
  const others = (Object.keys(formulas[key]) as Hit[]).filter(
    (hit) => hit.endsWith(':dazeBuildup') && !hit.startsWith('EXSpecialAttack')
  )
  expect(others).toContain('SpecialAttackTimeToHunt_1:dazeBuildup')
  expect(others.length).toBeGreaterThan(20)
  for (const hit of others) expect(gain(hit), hit).toBeCloseTo(1, 8)
})
