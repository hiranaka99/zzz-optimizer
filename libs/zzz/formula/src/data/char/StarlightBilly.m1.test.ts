import { squad } from './testSquad'

const billy = 'StarlightBilly' as const
// She deals Physical DMG too, so a squad-wide ignore would raise her hits
const teammate = 'Nekomata' as const

const build = (mindscape: number, exSpecialHit: number) =>
  squad(
    [{ key: billy, mindscape, conds: { exSpecialHit } }, { key: teammate }],
    [],
    'nonCrit'
  )

const billyDmg = (s: ReturnType<typeof build>) =>
  s.formula(billy, 'sheerDmgInst')

// What the setting covers is in directIgnore/ownAgents.test.ts.
// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
describe("Starlight - Billy M1's Physical RES ignore", () => {
  it('does nothing below M1, even with a saved setting', () => {
    expect(billyDmg(build(0, 1))).toBeCloseTo(billyDmg(build(0, 0)), 8)
  })

  it('does nothing while the setting is off', () => {
    expect(billyDmg(build(1, 0))).toBeCloseTo(billyDmg(build(0, 0)), 8)
  })

  it("leaves a Physical teammate's hits and Assault unchanged", () => {
    const [off, on] = [build(1, 0), build(1, 1)]
    expect(billyDmg(on) / billyDmg(off)).toBeCloseTo(1.18, 8)
    for (const name of ['standardDmgInst', 'anomalyDmgInst'] as const) {
      expect(off.formula(teammate, name)).toBeGreaterThan(0)
      expect(on.formula(teammate, name)).toBeCloseTo(
        off.formula(teammate, name),
        8
      )
    }
  })
})
