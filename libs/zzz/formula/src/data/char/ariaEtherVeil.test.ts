import { conditionalEntries } from '../..'
import { squad as buildSquad } from './testSquad'

const members = ['Anby', 'Aria', 'Piper'] as const

function squad(...active: string[]) {
  const { initial, final } = buildSquad(
    members.map((key) => ({ key, mindscape: 2 })),
    active.map((name) => conditionalEntries('Aria', 'Aria', null)(name, 1))
  )
  return members.map((key) => ({
    initial: initial(key, 'atk'),
    final: final(key, 'atk'),
  }))
}

// ZZZ 3.4 char_Aria_gen.json chain.Ultimate100Energy and ZenlessData e3945772
// AbilityConfigTemplateTb.json, entry 15011301. Recasting replaces the existing Veil.
it('adds one flat combat bonus to everyone independently of Moment of Delusion', () => {
  const off = squad()
  const on = off.map(({ initial, final }) => ({ initial, final: final + 50 }))
  expect(squad('etherVeil')).toEqual(on)
  expect(squad('etherVeil', 'momentOfDelusion')).toEqual(on)
  expect(squad('momentOfDelusion')).toEqual(off)
})
