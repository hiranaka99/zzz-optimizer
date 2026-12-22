import { squad } from './testSquad'

const key = 'Lycaon'

/** How much Mindscape 1 multiplies the Daze of a hit. */
function gain(
  hit: `${'SpecialAttackTimeToHunt' | 'EXSpecialAttackThrillOfTheHunt'}_${0 | 1}`,
  special: number
) {
  const [m0, m1] = [0, 1].map((mindscape) =>
    squad([{ key, mindscape, skills: { special } }]).formula(
      key,
      `${hit}:dazeBuildup`
    )
  )
  return m1 / m0
}

// ZZZ 3.4 HakushinData c89ce79, character/1141.json: Daze 211.5% (1141015), then
// 238.9% (1141016) or 452.9% charged (1141017), growing by 9.7%, 10.9% and 20.6%.
// Mindscape 1 raises the EX Special Attack's Daze by 12%, and by 10% more when
// fully charged. #463 counts the 10% for the charged follow-up only. The game
// text leaves open whether it covers the opening too.
it.each([
  { special: 1, opening: 2.115, charged: 4.529 },
  { special: 12, opening: 3.182, charged: 6.795 },
])(
  'raises each part of the EX Special Attack by its own Daze bonus at Lv. $special',
  ({ special, opening, charged }) => {
    expect(gain('EXSpecialAttackThrillOfTheHunt_0', special)).toBeCloseTo(1.12)
    expect(gain('EXSpecialAttackThrillOfTheHunt_1', special)).toBeCloseTo(
      (1.12 * opening + 1.22 * charged) / (opening + charged),
      5
    )
  }
)

it('leaves Time to Hunt alone', () => {
  expect(gain('SpecialAttackTimeToHunt_0', 12)).toBeCloseTo(1)
  expect(gain('SpecialAttackTimeToHunt_1', 12)).toBeCloseTo(1)
})
