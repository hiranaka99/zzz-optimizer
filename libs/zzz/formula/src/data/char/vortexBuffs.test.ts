import { discTagMapNodeEntries, wengineTagMapNodeEntries } from '../..'
import { conditionalEntries } from '../util'
import { squad } from './testSquad'

function expectUnchangedVortex(before: number, after: number) {
  expect(before).toBeGreaterThan(0)
  expect(after).toBe(before)
}

// 3.4 HakushinData c89ce79: character/1261.json:2049–2053 (18%),
// weapon/14156.json:96–99 (7%) and char_Velina_gen.json ability (10%).
// Catalysis cannot trigger M4, but an earlier Assault or Disorder can.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_Talent_03.json#L40-L101
it('adds an active Jane M4 once alongside Tea Party and Joyau Dore on both Vortex targets', () => {
  const damage = (triggered: number, stacks: number) => {
    const { formula } = squad(
      [
        {
          key: 'Velina',
          stats: wengineTagMapNodeEntries({
            key: 'JoyauDore',
            level: 1,
            modification: 0,
            phase: 1,
          }),
        },
        {
          key: 'Jane',
          mindscape: 4,
          conds: { assault_or_disorder_triggered: triggered },
        },
      ],
      [
        conditionalEntries(
          'JoyauDore',
          'Velina',
          null
        )('windExSpecialUsed', stacks),
      ]
    )
    const hit = 'vortexDmgInst_physical'
    expect(formula('Jane', hit)).toBe(formula('Velina', hit))
    return formula('Velina', hit)
  }
  const base = damage(0, 0)
  expect(base).toBeGreaterThan(0)
  expect(damage(1, 0) / base).toBeCloseTo(1.28 / 1.1, 8)
  expect(damage(1, 1) / base).toBeCloseTo(1.35 / 1.1, 8)
})

// 3.4 stats/Data/Characters/Roxy.json and Jane M4 above. No Tea Party.
it('applies Jane M4 to Roxy’s Vortex without Velina in the squad', () => {
  const attack = (triggered: number) =>
    squad([
      { key: 'Roxy' },
      {
        key: 'Jane',
        mindscape: 4,
        conds: { assault_or_disorder_triggered: triggered },
      },
      { key: 'Anby' },
    ]).formula
  const off = attack(0)
  const on = attack(1)
  const hit = 'vortexDmgInst_physical'
  expect(on('Jane', hit) / off('Jane', hit)).toBeCloseTo(1.18, 8)
  expect(on('Roxy', hit)).toBe(on('Jane', hit))
  const shock = 'vortexDmgInst_electric'
  expect(on('Anby', shock) / off('Anby', shock)).toBeCloseTo(1.18, 8)
  expect(on('Roxy', shock)).toBe(on('Anby', shock))
})

// 3.4 char_Alice_gen.json mindscapes.2. M2 specifies Assault and Disorder.
it('keeps Alice’s M2 Assault bonus off Physical Vortex', () => {
  const attack = (mindscape: number) =>
    squad([{ key: 'Velina' }, { key: 'Alice', mindscape }]).formula
  const off = attack(1)
  const on = attack(2)
  expect(on('Alice', 'anomalyDmgInst')).toBeCloseTo(
    off('Alice', 'anomalyDmgInst') * 1.15,
    8
  )
  const hit = 'vortexDmgInst_physical'
  expectUnchangedVortex(off('Velina', hit), on('Velina', hit))
})

// 3.4 char_Vivian_gen.json ability, mindscapes.1. Prophecy gives 16% to Anomaly
// DMG. The 12% for Corruption does not enter the Vortex multiplier.
it('applies Vivian’s M1 but excludes her Corruption bonus from Ether Vortex', () => {
  const damage = (prophecy: number) =>
    squad([
      { key: 'Velina' },
      { key: 'Vivian', mindscape: 1, conds: { prophecy } },
    ]).formula('Velina', 'vortexDmgInst_ether')
  expect(damage(1) / damage(0)).toBeCloseTo(1.26 / 1.1, 8)
})

// 3.4 HakushinData equipment.json:577–582. The Freeze bonus belongs to
// the wearer, even when their Ice Anomaly supplies Vortex's buildup stats.
it('keeps Notes From the Chained on the Ice contributor', () => {
  const attack = (freeze: number) =>
    squad([
      { key: 'Velina' },
      {
        key: 'Ellen',
        stats: [
          ...discTagMapNodeEntries({}, { NotesFromTheChained: 4 }),
          conditionalEntries(
            'NotesFromTheChained',
            'Ellen',
            null
          )('triggersFreeze', freeze),
        ],
      },
    ]).formula
  const off = attack(0)
  const on = attack(1)
  expect(
    on('Ellen', 'anomalyDmgInst') / off('Ellen', 'anomalyDmgInst')
  ).toBeCloseTo(1.16, 8)
  const hit = 'vortexDmgInst_ice'
  expectUnchangedVortex(off('Velina', hit), on('Velina', hit))
  expect(on('Ellen', hit)).toBe(off('Velina', hit))
})

// 3.4 char_Kafka_gen.json mindscapes.1. M1 gives the squad 25% Disorder DMG.
it('excludes a squad Disorder bonus even when it reaches the Wind owner', () => {
  const attack = (mindscape: number) =>
    squad([{ key: 'Velina' }, { key: 'Kafka', mindscape }]).formula
  const off = attack(0)
  const on = attack(1)
  const disorder = 'disorderDmgInst_electric'
  expect(on('Kafka', disorder) / off('Kafka', disorder)).toBeCloseTo(1.25, 8)
  const hit = 'vortexDmgInst_electric'
  expectUnchangedVortex(off('Velina', hit), on('Velina', hit))
})
