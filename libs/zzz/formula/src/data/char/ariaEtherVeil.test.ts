import {
  charTagMapNodeEntries,
  conditionalEntries,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const members = ['Anby', 'Aria', 'Piper'] as const
beforeAll(async () => {
  await loadFormulaSheets([...members], [])
})

function squad(...active: string[]) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: 60,
          promotion: 5,
          mindscape: 2,
          potential: 0,
          basic: 1,
          dodge: 1,
          special: 1,
          assist: 1,
          chain: 1,
          core: 6,
        })
      )
    ),
    ...active.map((name) => conditionalEntries('Aria', 'Aria', null)(name, 1)),
  ])
  return members.map((key) => {
    const member = calc.withTag({ src: key, dst: key })
    return {
      initial: member.compute(own.initial.atk).val,
      final: member.compute(own.final.atk).val,
    }
  })
}

// ZZZ 3.4 char_Aria_gen.json:138–141 and ZenlessData e3945772
// AbilityConfigTemplateTb.json, entry 15011301. Recasting replaces the existing Veil.
it('adds one flat combat bonus to everyone independently of Moment of Delusion', () => {
  const off = squad()
  const on = off.map(({ initial, final }) => ({ initial, final: final + 50 }))
  expect(squad('etherVeil')).toEqual(on)
  expect(squad('etherVeil', 'momentOfDelusion')).toEqual(on)
  expect(squad('momentOfDelusion')).toEqual(off)
  expect(squad('etherVeil', 'etherVeil')).toEqual(on)
  expect(squad()).toEqual(off)
})
