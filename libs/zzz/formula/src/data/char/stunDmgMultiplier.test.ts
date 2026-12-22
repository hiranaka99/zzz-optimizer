import { conditionalEntries } from '../util'
import { type SquadMember, squad } from './testSquad'

// `unstun_` is shared by every Agent, so Trigger's non-Stunned debuff (#511)
// must leave squads without Trigger alone. The DMG of Evelyn's ATK (100%) and
// of Yanagi's Anomaly, Disorder and Vortex on a non-Stunned enemy was recorded
// before Trigger's debuff was added. The factors are worked out by hand from
// the squad helper's enemy: 100% while not Stunned, 150% while Stunned.
const recorded = {
  standard: 625.8038024865369,
  anomaly: 1130.250546422439,
  disorder: 15371.407431345167,
  vortex: 17179.80830562107,
}
type Factors = Record<keyof typeof recorded, number>
const all = (factor: number): Factors => ({
  standard: factor,
  anomaly: factor,
  disorder: factor,
  vortex: factor,
})

it.each<[string, number, SquadMember, Factors]>([
  ['Anby, who has no Stun DMG debuff', 0, { key: 'Anby' }, all(1)],
  ['Anby, who has no Stun DMG debuff', 1, { key: 'Anby' }, all(1.5)],
  // Lighter's M2 adds 25% while Stunned (char_Lighter_gen.json:246)
  [
    'Lighter M2, who adds only to the Stunned one',
    0,
    { key: 'Lighter', mindscape: 2, conds: { collapse: 1 } },
    all(1),
  ],
  [
    'Lighter M2, who adds only to the Stunned one',
    1,
    { key: 'Lighter', mindscape: 2, conds: { collapse: 1 } },
    all(1.75),
  ],
  // Kafka's Core Passive adds 35% to Disorder on a non-Stunned enemy, and is a
  // floor of 135% on a Stunned one (char_Kafka_gen.json:232–233)
  [
    'Kafka, who has a special one',
    0,
    { key: 'Kafka' },
    { ...all(1), disorder: 1.35 },
  ],
  ['Kafka, who has a special one', 1, { key: 'Kafka' }, all(1.5)],
])(
  'keeps the Stun DMG Multiplier of a squad with %s (Stunned: %i)',
  (_name, stunned, third, factors) => {
    const members: SquadMember[] = [{ key: 'Evelyn' }, { key: 'Yanagi' }, third]
    const { formula } = squad(
      members,
      members.map(({ key }) =>
        conditionalEntries('enemy', key, null)('isStunned', stunned)
      )
    )
    const dmg = {
      standard: formula('Evelyn', 'standardDmgInst'),
      anomaly: formula('Yanagi', 'anomalyDmgInst'),
      disorder: formula('Yanagi', 'disorderDmgInst_electric'),
      vortex: formula('Yanagi', 'vortexDmgInst_electric'),
    }
    for (const kind of Object.keys(recorded) as (keyof typeof recorded)[])
      expect(dmg[kind], kind).toBeCloseTo(recorded[kind] * factors[kind], 6)
  }
)
