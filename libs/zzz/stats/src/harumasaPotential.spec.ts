import harumasa from './mappedStats/char/maps/Harumasa'

// ZZZ 3.4, "Potential Awakening: Focus" (HakushinData c89ce79,
// character/1201.json:2119-2160). It starts at Potential Lv. 2.
it('maps Harumasa’s Potential Awakening bonuses by Potential level', () => {
  expect(harumasa.potential).toEqual({
    atk_: [0, 0, 0.04, 0.06, 0.08, 0.1, 0.12],
    electric_resIgn_: [0, 0, 0.05, 0.075, 0.1, 0.125, 0.15],
  })
})
