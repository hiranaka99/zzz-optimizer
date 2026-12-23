import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Manato'

/** One of Manato's heals, and his final Max HP */
function healing(
  name: 'exSpecial_heal' | 'ability_heal',
  manato: Omit<SquadMember, 'key'> = {},
  mates: CharacterKey[] = []
) {
  const { formula, final } = squad([
    { key, ...manato },
    ...mates.map((key) => ({ key })),
  ])
  return { heal: formula(key, name), hp: final(key, 'hp') }
}

/** Raises Max HP in combat, like a teammate's buff */
const hpBuff = { stats: [ownBuff.combat.hp_.add(0.2)] }

// "Upon activating the skill, restore 33% of Max HP."
// HakushinData c89ce79, character/1441.json:1176
describe('Manato — EX Special Attack: Return to Ashes - Fall heal', () => {
  it.each<[string, Omit<SquadMember, 'key'>]>([
    ['at Mindscape 0', {}],
    ['at skill Lv. 1', { skills: { special: 1 } }],
    ['at Mindscape 4', { mindscape: 4 }],
    ['with a Max HP buff', hpBuff],
  ])('%s, restores 0.33 of final Max HP', (_, manato) => {
    const { heal, hp } = healing('exSpecial_heal', manato)
    expect(hp).toBeGreaterThan(0)
    expect(heal).toBeCloseTo(hp * 0.33, 6)
  })

  // Mindscape 4: "Max HP increases by 8%". HakushinData c89ce79,
  // character/1441.json:2114
  it('grows with Mindscape 4 and with Max HP buffs', () => {
    const base = healing('exSpecial_heal').heal
    const m4 = healing('exSpecial_heal', { mindscape: 4 }).heal
    const buffed = healing('exSpecial_heal', hpBuff).heal
    expect(m4 / base).toBeCloseTo(1.08, 6)
    expect(buffed / base).toBeCloseTo(1.2, 6)
  })
})

// "When another character in your squad is a Support or Stun character [...] one
// stack of Remnant Flame is consumed to restore 2% of his Max HP."
// HakushinData c89ce79, character/1441.json:1972
describe('Manato — Additional Ability: Rekindled Heart heal', () => {
  it.each<[string, CharacterKey[]]>([
    ['alone', []],
    ['with an Attack and another Rupture character', ['Billy', 'Yixuan']],
  ])('%s, restores nothing', (_, mates) => {
    expect(healing('ability_heal', {}, mates).heal).toBe(0)
  })

  it.each<[string, CharacterKey[], Omit<SquadMember, 'key'>?]>([
    ['with a Support character', ['Lucia']],
    ['with a Stun character', ['JuFufu']],
    ['once with one of each', ['Lucia', 'JuFufu']],
    ['at Mindscape 4', ['Lucia'], { mindscape: 4 }],
    ['with a Max HP buff', ['JuFufu'], hpBuff],
  ])('%s, restores 0.02 of final Max HP per stack', (_, mates, manato) => {
    const { heal, hp } = healing('ability_heal', manato, mates)
    expect(hp).toBeGreaterThan(0)
    expect(heal).toBeCloseTo(hp * 0.02, 6)
  })
})
