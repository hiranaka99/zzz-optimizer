import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'AstraYao' as const

/** Astra Yao with a teammate. In combat she has 500 ATK more than initially */
const build = (
  mindscape: number,
  teammate: CharacterKey,
  idyllic_cadenza = 1
) =>
  squad(
    [
      {
        key,
        mindscape,
        conds: { idyllic_cadenza },
        stats: [ownBuff.combat.atk.add(500)],
      },
      { key: teammate },
    ],
    [],
    'nonCrit'
  )

/** The formulas of `member` that Mindscape 4 changes, and their M4 / M3 ratio */
function changes(
  member: CharacterKey,
  teammate: CharacterKey = member,
  idyllic_cadenza = 1
): Record<string, number> {
  const [m3, m4] = [3, 4].map((mindscape) =>
    build(mindscape, teammate, idyllic_cadenza)
  )
  const names = Object.keys(
    formulas[member]
  ) as (keyof (typeof formulas)[typeof member] & string)[]
  expect(names.some((name: string) => name.startsWith('QuickAssist'))).toBe(
    true
  )
  return Object.fromEntries(
    names.flatMap((name) => {
      const [before, after] = [
        m3.formula(member, name),
        m4.formula(member, name),
      ]
      return Math.abs(after - before) > 1e-9 ? [[name, after / before]] : []
    })
  )
}

// Mindscape 4 text:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1311.json#L1801
// The game checks the specialty of whoever the Quick Assist brings in, and reads
// Astra Yao's in-combat ATK (`Atk_Battle`):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AstraAbility/Astra_Talent_03.json#L88-L186
describe("Astra Yao M4's Quick Assist buffs", () => {
  // DMG Multipliers at skill level 11. Corin's Quick Assist is a single row that
  // adds up two skills:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1321.json#L1370-L1372
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1264-L1285
  it.each([
    ['Evelyn', 'QuickAssistFierceBlade_0', 1.481],
    ['Corin', 'QuickAssistEmergencyMeasures_0', 4.11],
  ] as const)(
    "give %s, an Attack agent, 3 × Astra Yao's in-combat ATK of Base DMG once per hit",
    (teammate, hit, mult) => {
      const m4 = build(4, teammate)
      const astraAtk = m4.final(key, 'atk')
      expect(astraAtk).toBeGreaterThan(m4.initial(key, 'atk') + 499)
      const base = mult * m4.final(teammate, 'atk')

      const changed = changes(teammate)
      expect(Object.keys(changed)).toEqual([`${hit}:standardDmg`])
      expect(changed[`${hit}:standardDmg`]).toBeCloseTo(
        (base + 3 * astraAtk) / base,
        6
      )
    }
  )

  it('add 50% Anomaly Buildup to Miyabi, an Anomaly agent', () => {
    const changed = changes('Miyabi')
    expect(Object.keys(changed)).toEqual([
      'QuickAssistDancingPetals_0:anomBuildup',
    ])
    expect(Object.values(changed)[0]).toBeCloseTo(1.5, 6)
  })

  it('add 50% Daze to Trigger, a Stun agent', () => {
    const changed = changes('Trigger')
    expect(Object.keys(changed)).toEqual([
      'QuickAssistColdBoreCoverFire_0:dazeBuildup',
    ])
    expect(Object.values(changed)[0]).toBeCloseTo(1.5, 6)
  })

  // Support, Defense, Rupture and Armorer
  it.each(['Rina', 'Caesar', 'Yixuan', 'Sunbringer'] as const)(
    'change nothing for %s, whose specialty gets no buff',
    (teammate) => {
      expect(changes(teammate)).toEqual({})
    }
  )

  it.each(['Evelyn', 'Miyabi', 'Trigger'] as const)(
    'change nothing for Astra Yao herself next to %s',
    (teammate) => {
      expect(changes(key, teammate)).toEqual({})
    }
  )

  it.each(['Evelyn', 'Corin', 'Miyabi', 'Trigger'] as const)(
    'change nothing for %s outside Idyllic Cadenza',
    (teammate) => {
      expect(changes(teammate, teammate, 0)).toEqual({})
    }
  )
})
